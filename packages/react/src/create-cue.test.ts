import { createElement, useState, type ComponentType } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { createEnvironment as fromCore } from "@vlkoss/cue-core";
import { createEnvironment as fromCue } from "@vlkoss/cue/core";
import { createCue, type CueBackdropProps } from "./index.js";

afterEach(() => {
  cleanup();
});

it("allows a hot-reloaded definition to register again and invalidates its old handle", async () => {
  const cue = createCue();
  let dispose!: () => void;
  const original = cue.modal<{ id: string }>("editor", ({ id }) => id, {
    hot: {
      dispose(callback) {
        dispose = callback;
      },
    },
  });
  const pending = original.open({ id: "old" });
  act(() => dispose());
  await expect(pending.outcome).resolves.toEqual({ value: undefined, reason: "reset" });
  const replacement = cue.modal<{ count: number }>("editor", ({ count }) => String(count));
  act(() => dispose());
  expect(() => original.open({ id: "stale" })).toThrow();
  render(createElement(cue.Provider));
  act(() => {
    replacement.open({ count: 2 });
  });
  expect(screen.getByText("2")).toBeTruthy();
});

it("dismisses a dialog when its custom backdrop requests a close", async () => {
  const cue = createCue();
  const lower = cue.modal("lower", () => "Lower");
  const backdrop: ComponentType<CueBackdropProps> = ({ close }) =>
    createElement("button", { onClick: () => close() }, "Dim");
  const upper = cue.dialog("upper", () => "Upper", { backdrop });
  render(createElement(cue.Provider));
  let pending!: ReturnType<typeof upper.open>;
  act(() => {
    lower.open();
    pending = upper.open();
  });
  fireEvent.click(screen.getByText("Dim"));
  await expect(pending.outcome).resolves.toEqual({ value: undefined, reason: "backdrop" });
  expect(cue.catalog()[0]?.instances[0]?.open).toBe(true);
});

it("does not dismiss the next modal when the card handles Escape", () => {
  const cue = createCue();
  const back = cue.modal("back", () => createElement("button", null, "Back"));
  const front = cue.modal("front", (_, ctx) =>
    createElement(
      "button",
      {
        onKeyDown: (event: React.KeyboardEvent) => {
          if (event.key === "Escape") ctx.close();
        },
      },
      "Front",
    ),
  );
  render(createElement(cue.Provider));
  act(() => {
    back.open();
    front.open();
  });
  fireEvent.keyDown(screen.getByText("Front"), { key: "Escape" });
  expect(cue.catalog()[0]?.instances[0]?.open).toBe(true);
  expect(cue.catalog()[1]?.instances[0]?.open).toBe(false);
});

it("sends Escape only to the environment opened most recently", () => {
  const first = createCue();
  const second = createCue();
  const a = first.modal("a", () => "First");
  const b = second.modal("b", () => "Second");
  render(createElement(first.Provider, null, createElement(second.Provider)));
  act(() => {
    b.open();
    a.open();
  });
  fireEvent.keyDown(document, { key: "Escape" });
  expect(first.catalog()[0]?.instances[0]?.open).toBe(false);
  expect(second.catalog()[0]?.instances[0]?.open).toBe(true);
});

it("preserves opening order when instances open before their providers mount", () => {
  const first = createCue();
  const second = createCue();
  const a = first.modal("a", () => "First");
  const b = second.modal("b", () => "Second");
  a.open();
  b.open();
  render(createElement(first.Provider, null, createElement(second.Provider)));
  fireEvent.keyDown(document, { key: "Escape" });
  expect(first.catalog()[0]?.instances[0]?.open).toBe(true);
  expect(second.catalog()[0]?.instances[0]?.open).toBe(false);
});

it("scopes popover hit testing to its own environment", () => {
  const first = createCue();
  const second = createCue();
  const a = first.popover("a", () => createElement("button", null, "First menu"));
  const b = second.popover("b", () => createElement("button", null, "Second menu"));
  render(createElement(first.Provider, null, createElement(second.Provider)));
  act(() => {
    a.open();
    b.open();
  });
  fireEvent.pointerDown(screen.getByText("Second menu"));
  expect(first.catalog()[0]?.instances[0]?.open).toBe(true);
  expect(second.catalog()[0]?.instances[0]?.open).toBe(true);
});

it("dismisses only one environment on an outside press", () => {
  const first = createCue();
  const second = createCue();
  const a = first.popover("a", () => "First menu");
  const b = second.popover("b", () => "Second menu");
  render(createElement(first.Provider, null, createElement(second.Provider)));
  act(() => {
    a.open();
    b.open();
  });
  fireEvent.pointerDown(document.body);
  expect(first.catalog()[0]?.instances[0]?.open).toBe(true);
  expect(second.catalog()[0]?.instances[0]?.open).toBe(false);
});

it("restores the most recently opened environment after another environment closes", () => {
  const first = createCue();
  const second = createCue();
  const a = first.modal("a", () => "First");
  const b = second.modal("b", () => "Second");
  render(createElement(first.Provider, null, createElement(second.Provider)));
  act(() => {
    a.open();
    b.open();
    a.open();
  });
  fireEvent.keyDown(document, { key: "Escape" });
  fireEvent.keyDown(document, { key: "Escape" });
  expect(first.catalog()[0]?.instances[0]?.open).toBe(true);
  expect(second.catalog()[0]?.instances[0]?.open).toBe(false);
});

it("does not dismiss when a card prevents Escape", () => {
  const cue = createCue();
  const overlay = cue.modal("form", () =>
    createElement(
      "button",
      {
        onKeyDown: (event: React.KeyboardEvent) => event.preventDefault(),
      },
      "Form",
    ),
  );
  render(createElement(cue.Provider));
  act(() => {
    overlay.open();
  });
  fireEvent.keyDown(screen.getByText("Form"), { key: "Escape" });
  expect(cue.catalog()[0]?.instances[0]?.open).toBe(true);
});

it("lets the card own Escape when configured", () => {
  const cue = createCue();
  const overlay = cue.modal("form", () => createElement("button", null, "Form"), {
    escape: "manual",
  });
  render(createElement(cue.Provider));
  act(() => {
    overlay.open();
  });
  fireEvent.keyDown(screen.getByText("Form"), { key: "Escape" });
  expect(cue.catalog()[0]?.instances[0]?.open).toBe(true);
});

it("applies the dismissal policy when a card reports an Escape dismissal", () => {
  const cue = createCue();
  const overlay = cue.modal(
    "form",
    (_, ctx) =>
      createElement("button", { onClick: () => ctx.close(undefined, "escape") }, "Report escape"),
    { onDismiss: () => false },
  );
  render(createElement(cue.Provider));
  act(() => {
    overlay.open();
  });
  fireEvent.click(screen.getByText("Report escape"));
  expect(cue.catalog()[0]?.instances[0]?.open).toBe(true);
});

it("asks the dismissal policy once when a card reports a refused Escape", () => {
  const cue = createCue();
  let attempts = 0;
  const overlay = cue.modal(
    "form",
    (_, ctx) =>
      createElement("button", { onKeyDown: () => ctx.close(undefined, "escape") }, "Form"),
    {
      onDismiss: () => {
        attempts++;
        return false;
      },
    },
  );
  render(createElement(cue.Provider));
  act(() => {
    overlay.open();
  });
  fireEvent.keyDown(screen.getByText("Form"), { key: "Escape" });
  expect(attempts).toBe(1);
});

it("lets a popover position itself", () => {
  const cue = createCue();
  const overlay = cue.popover("menu", () => "Menu", { position: "manual" });
  render(createElement(cue.Provider));
  const anchor = document.createElement("button");
  document.body.append(anchor);
  act(() => {
    overlay.open(undefined, { anchor });
  });
  const frame = document.querySelector<HTMLElement>("[data-kind=popover]");
  expect(frame?.dataset.position).toBe("manual");
  expect(frame?.style.top).toBe("");
  anchor.remove();
});

it("leaves outside presses to a manually positioned popover", () => {
  const cue = createCue();
  let presses = 0;
  const overlay = cue.popover("menu", () => "Menu", { position: "manual" });
  render(
    createElement(
      cue.Provider,
      null,
      createElement("button", { onPointerDown: () => presses++ }, "Outside"),
    ),
  );
  act(() => {
    overlay.open();
  });
  fireEvent.pointerDown(screen.getByText("Outside"));
  expect(presses).toBe(1);
  expect(cue.catalog()[0]?.instances[0]?.open).toBe(true);
});

it("removes lower modal frames from keyboard access while another modal is open", () => {
  const cue = createCue();
  const overlay = cue.modal<{ title: string }>("modal", ({ title }) =>
    createElement("button", null, title),
  );
  render(createElement(cue.Provider));
  act(() => {
    overlay.open({ title: "First" });
    overlay.open({ title: "Second" });
  });
  const first = screen.getByText("First").closest("[data-cue-frame]");
  const second = screen.getByText("Second").closest("[data-cue-frame]");
  expect(first?.hasAttribute("inert")).toBe(true);
  expect(second?.hasAttribute("inert")).toBe(false);
});

it("does not activate a button beneath an outside press on a popover", () => {
  const cue = createCue();
  let presses = 0;
  const popover = cue.popover("menu", () => "Menu");
  render(
    createElement(
      cue.Provider,
      null,
      createElement("button", { onClick: () => presses++ }, "Page"),
    ),
  );
  act(() => {
    popover.open();
  });
  const button = screen.getByText("Page");
  fireEvent.pointerDown(button);
  fireEvent.pointerUp(button);
  fireEvent.click(button);
  expect(presses).toBe(0);
});

it("keeps scale positive in a deep stack", () => {
  const cue = createCue({ scale: { step: 0.6, fade: 0 } });
  const overlay = cue.modal("layer", () => "Layer");
  render(createElement(cue.Provider));
  act(() => {
    overlay.open();
    overlay.open();
    overlay.open();
  });
  const back = document.querySelector<HTMLElement>("[data-depth='2']");
  expect(Number(back?.style.getPropertyValue("--cue-scale"))).toBeGreaterThan(0);
});

it("re-exports the same environment as @vlkoss/cue-core", () => {
  expect(fromCue).toBe(fromCore);

  const environment = fromCue();
  environment.define({ name: "note", kind: "dialog", backdrop: false }).open();

  expect(environment.getState().instances).toHaveLength(1);
});

it("forwards abort signals and reports the close reason", async () => {
  const cue = createCue();
  const overlay = cue.modal("abortable", () => "Working");
  const controller = new AbortController();
  render(createElement(cue.Provider));
  let pending: ReturnType<typeof overlay.open>;
  act(() => {
    pending = overlay.open(undefined, { signal: controller.signal });
  });
  act(() => controller.abort());
  await expect(pending!.outcome).resolves.toEqual({ value: undefined, reason: "abort" });
  expect(cue.catalog()[0]?.instances[0]?.open).toBe(false);
});

it("renders a modal opened from a handler", () => {
  const cue = createCue();
  const welcome = cue.modal("welcome", () => createElement("p", null, "Hello from Cue"));

  const view = render(
    createElement(
      cue.Provider,
      null,
      createElement("button", { type: "button", onClick: () => welcome.open() }, "Open"),
    ),
  );

  act(() => {
    view.getByRole("button", { name: "Open" }).click();
  });

  expect(document.querySelector("[data-cue-frame]")?.textContent).toContain("Hello from Cue");
});

it("stacks another instance of the same modal in front", async () => {
  const cue = createCue();
  const layer = cue.modal<{ level: number }>("stack-layer", (props) =>
    createElement(
      "button",
      { type: "button", onClick: () => layer.open({ level: props.level + 1 }) },
      `Level ${props.level}`,
    ),
  );

  render(createElement(cue.Provider));
  act(() => {
    layer.open({ level: 1 });
  });
  act(() => {
    screen.getByRole("button", { name: "Level 1" }).click();
  });

  expect(document.querySelector("[data-depth='0']")?.textContent).toContain("Level 2");
  expect(document.querySelector("[data-depth='1']")?.textContent).toContain("Level 1");

  await act(async () => {
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined))),
    );
  });

  expect(document.querySelector("[data-depth='0']")?.hasAttribute("data-open")).toBe(true);
});

it("closeStack from the front modal closes every open modal", () => {
  const cue = createCue();
  const settings = cue.modal("settings", () =>
    createElement(
      "button",
      { type: "button", onClick: () => confirm.open({ organizationName: "VLK Studio" }) },
      "Delete VLK Studio",
    ),
  );
  const confirm = cue.modal<{ organizationName: string }, boolean>(
    "confirm-delete",
    (_props, ctx) =>
      createElement(
        "div",
        null,
        createElement("button", { type: "button", onClick: () => ctx.close(false) }, "Cancel"),
        createElement("button", { type: "button", onClick: () => ctx.closeStack(true) }, "Delete"),
      ),
  );

  render(createElement(cue.Provider));
  act(() => {
    settings.open();
  });
  act(() => {
    screen.getByRole("button", { name: "Delete VLK Studio" }).click();
  });
  act(() => {
    screen.getByRole("button", { name: "Delete" }).click();
  });

  expect(
    [...document.querySelectorAll("[data-cue-frame]")].every(
      (frame) => !frame.hasAttribute("data-open"),
    ),
  ).toBe(true);
});

it("scales the modal behind the front one", () => {
  const cue = createCue();
  const settings = cue.modal("settings", () =>
    createElement("button", { type: "button", onClick: () => confirm.open() }, "Delete"),
  );
  const confirm = cue.modal("confirm-delete", () => createElement("p", null, "Delete VLK Studio?"));

  const view = render(
    createElement(
      cue.Provider,
      null,
      createElement("button", { type: "button", onClick: () => settings.open() }, "Settings"),
    ),
  );

  act(() => {
    view.getByRole("button", { name: "Settings" }).click();
  });
  act(() => {
    screen.getByRole("button", { name: "Delete" }).click();
  });

  const frames = [...document.querySelectorAll<HTMLElement>("[data-cue-frame]")];
  const behind = frames.find((frame) => frame.dataset.depth === "1");
  const front = frames.find((frame) => frame.dataset.depth === "0");

  expect(front?.style.getPropertyValue("--cue-scale")).toBe("1");
  expect(front?.style.getPropertyValue("--cue-opacity")).toBe("1");
  expect(Number(behind?.style.getPropertyValue("--cue-scale"))).toBeLessThan(1);
  expect(behind?.style.getPropertyValue("--cue-opacity")).toBe("0.8");
});

it("hides the sixth stacked modal", () => {
  const cue = createCue();
  const layer = cue.modal<{ level: number }>("fade-layer", (props) =>
    createElement("p", null, `Level ${props.level}`),
  );

  render(createElement(cue.Provider));
  act(() => {
    for (let level = 1; level <= 6; level += 1) {
      layer.open({ level });
    }
  });

  const frames = [...document.querySelectorAll<HTMLElement>("[data-cue-frame]")];
  const opacityAt = (depth: string) =>
    frames.find((frame) => frame.dataset.depth === depth)?.style.getPropertyValue("--cue-opacity");

  expect(opacityAt("0")).toBe("1");
  expect(opacityAt("1")).toBe("0.8");
  expect(opacityAt("4")).toBe("0.2");
  expect(opacityAt("5")).toBe("0");
});

it("closes the front modal on escape", () => {
  const cue = createCue();
  const settings = cue.modal("settings", () => createElement("p", null, "Settings"));
  const confirm = cue.modal("confirm-delete", () => createElement("p", null, "Confirm"));

  render(createElement(cue.Provider));
  act(() => {
    settings.open();
    confirm.open();
  });
  act(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });

  expect(document.body.textContent).toContain("Settings");
  expect(document.querySelector("[data-depth='0']")?.textContent).toContain("Settings");
});

it("renders a frame without a dialog role and leaves the page interactive", () => {
  const cue = createCue();
  const note = cue.modal("note", () => createElement("p", null, "Note"));

  const view = render(
    createElement(cue.Provider, null, createElement("button", { type: "button" }, "Page")),
  );

  act(() => {
    note.open();
  });

  expect(document.querySelector("[data-cue-frame]")?.getAttribute("role")).toBeNull();
  expect(view.getByRole("button", { name: "Page" }).closest("[inert]")).toBeNull();
});

it("closes a modal when onOpenChange reports false", () => {
  const cue = createCue();
  const note = cue.modal("note", (_props, ctx) =>
    createElement("button", { type: "button", onClick: () => ctx.onOpenChange(false) }, "Dismiss"),
  );

  render(createElement(cue.Provider));
  act(() => {
    note.open();
  });
  act(() => {
    screen.getByRole("button", { name: "Dismiss" }).click();
  });

  expect(document.querySelector("[data-cue-frame]")?.hasAttribute("data-open")).toBe(false);
});

it("renders the default dim and closes the front modal when it is pressed", () => {
  const cue = createCue();
  const settings = cue.modal("settings", () => createElement("p", null, "Settings"));
  const confirm = cue.modal("confirm-delete", () => createElement("p", null, "Confirm"));

  render(createElement(cue.Provider));
  act(() => {
    settings.open();
    confirm.open();
  });

  const dim = document.querySelector("[data-cue-backdrop]");
  expect(dim).toBeTruthy();

  act(() => {
    if (dim) fireEvent.pointerDown(dim);
  });

  expect(document.querySelector("[data-depth='0']")?.textContent).toContain("Settings");
});

it("uses a definition backdrop, and a front opt-out keeps the lower one", () => {
  const Lower: ComponentType<CueBackdropProps> = ({ open }) =>
    createElement("div", { "data-lower": open ? "open" : "closed" });
  const Upper: ComponentType<CueBackdropProps> = ({ open }) =>
    createElement("div", { "data-upper": open ? "open" : "closed" });
  const cue = createCue();
  const settings = cue.modal("settings", () => createElement("p", null, "Settings"), {
    backdrop: Lower,
  });
  const confirm = cue.modal("confirm-delete", () => createElement("p", null, "Confirm"), {
    backdrop: Upper,
  });
  const picker = cue.modal("picker", () => createElement("p", null, "Picker"), {
    backdrop: false,
  });

  render(createElement(cue.Provider));
  act(() => {
    settings.open();
    confirm.open();
  });

  expect(document.querySelector("[data-upper]")).toBeTruthy();
  expect(document.querySelector("[data-lower]")).toBeNull();

  act(() => {
    picker.open();
  });

  expect(document.querySelector("[data-upper]")).toBeTruthy();
  expect(document.querySelector("[data-lower]")).toBeNull();
});

it("closes every open instance when the backdrop asks for all", () => {
  const Dim: ComponentType<CueBackdropProps> = ({ close }) =>
    createElement("button", { type: "button", onClick: () => close({ strategy: "all" }) }, "Dim");
  const cue = createCue({ backdrop: Dim });
  const settings = cue.modal("settings", () => createElement("p", null, "Settings"));
  const confirm = cue.modal("confirm-delete", () => createElement("p", null, "Confirm"));

  render(createElement(cue.Provider));
  act(() => {
    settings.open();
    confirm.open();
  });
  act(() => {
    screen.getByRole("button", { name: "Dim" }).click();
  });

  expect(
    [...document.querySelectorAll("[data-cue-frame]")].every(
      (frame) => !frame.hasAttribute("data-open"),
    ),
  ).toBe(true);
});

it("omits scale variables when scale is off and applies a custom step", () => {
  const flat = createCue({ scale: false });
  const steep = createCue({ scale: { step: 0.25, shift: 20 } });
  const flatSettings = flat.modal("flat-settings", () =>
    createElement("button", { type: "button", onClick: () => flatConfirm.open() }, "Flat delete"),
  );
  const flatConfirm = flat.modal("flat-confirm", () => createElement("p", null, "Flat confirm"));
  const steepSettings = steep.modal("steep-settings", () =>
    createElement("button", { type: "button", onClick: () => steepConfirm.open() }, "Steep delete"),
  );
  const steepConfirm = steep.modal("steep-confirm", () =>
    createElement("p", null, "Steep confirm"),
  );

  const view = render(
    createElement(
      "div",
      null,
      createElement(
        flat.Provider,
        null,
        createElement("button", { type: "button", onClick: () => flatSettings.open() }, "Flat"),
      ),
      createElement(
        steep.Provider,
        null,
        createElement("button", { type: "button", onClick: () => steepSettings.open() }, "Steep"),
      ),
    ),
  );

  act(() => {
    view.getByRole("button", { name: "Flat" }).click();
  });
  act(() => {
    screen.getByRole("button", { name: "Flat delete" }).click();
  });
  act(() => {
    view.getByRole("button", { name: "Steep" }).click();
  });
  act(() => {
    screen.getByRole("button", { name: "Steep delete" }).click();
  });

  const frames = [...document.querySelectorAll<HTMLElement>("[data-cue-frame]")];
  const flatBehind = frames.find((frame) => frame.textContent?.includes("Flat delete"));
  const steepBehind = frames.find((frame) => frame.textContent?.includes("Steep delete"));

  expect(flatBehind?.style.getPropertyValue("--cue-scale")).toBe("");
  expect(flatBehind?.style.getPropertyValue("--cue-opacity")).toBe("");
  expect(steepBehind?.style.getPropertyValue("--cue-scale")).toBe("0.75");
  expect(steepBehind?.style.getPropertyValue("--cue-shift")).toBe("-20px");
  expect(steepBehind?.style.getPropertyValue("--cue-opacity")).toBe("0.8");
});

it("keeps stacked modals opaque when fade is 0 and fades faster with a larger fade", () => {
  const solid = createCue({ scale: { fade: 0 } });
  const quick = createCue({ scale: { fade: 0.5 } });
  const solidBack = solid.modal("solid-back", () =>
    createElement("button", { type: "button", onClick: () => solidFront.open() }, "Solid back"),
  );
  const solidFront = solid.modal("solid-front", () => createElement("p", null, "Solid front"));
  const quickBack = quick.modal("quick-back", () =>
    createElement("button", { type: "button", onClick: () => quickFront.open() }, "Quick back"),
  );
  const quickFront = quick.modal("quick-front", () => createElement("p", null, "Quick front"));

  const view = render(
    createElement(
      "div",
      null,
      createElement(
        solid.Provider,
        null,
        createElement("button", { type: "button", onClick: () => solidBack.open() }, "Solid"),
      ),
      createElement(
        quick.Provider,
        null,
        createElement("button", { type: "button", onClick: () => quickBack.open() }, "Quick"),
      ),
    ),
  );

  act(() => {
    view.getByRole("button", { name: "Solid" }).click();
  });
  act(() => {
    screen.getByRole("button", { name: "Solid back" }).click();
  });
  act(() => {
    view.getByRole("button", { name: "Quick" }).click();
  });
  act(() => {
    screen.getByRole("button", { name: "Quick back" }).click();
  });

  const frames = [...document.querySelectorAll<HTMLElement>("[data-cue-frame]")];
  const solidBehind = frames.find((frame) => frame.textContent?.includes("Solid back"));
  const quickBehind = frames.find((frame) => frame.textContent?.includes("Quick back"));

  expect(solidBehind?.style.getPropertyValue("--cue-opacity")).toBe("1");
  expect(solidBehind?.style.getPropertyValue("--cue-scale")).toBe("0.96");
  expect(quickBehind?.style.getPropertyValue("--cue-opacity")).toBe("0.5");
});

it("leaves a dialog without a dim", () => {
  const cue = createCue();
  const note = cue.dialog("note", () => createElement("p", null, "Note"));

  render(createElement(cue.Provider));
  act(() => {
    note.open();
  });

  expect(document.querySelector("[data-cue-backdrop]")).toBeNull();
  expect(document.body.textContent).toContain("Note");
});

it("moves a popover when its anchor scrolls", () => {
  const cue = createCue();
  const menu = cue.popover("menu", () => createElement("p", null, "Menu"));
  const view = render(
    createElement(cue.Provider, null, createElement("button", { type: "button" }, "Page")),
  );
  const button = view.getByRole("button", { name: "Page" });

  function rect(bottom: number, left: number): DOMRect {
    return {
      bottom,
      left,
      top: bottom - 10,
      right: left + 10,
      width: 10,
      height: 10,
      x: left,
      y: bottom - 10,
      toJSON() {
        return {};
      },
    };
  }

  button.getBoundingClientRect = () => rect(40, 12);

  act(() => {
    menu.open(undefined, { anchor: button });
  });

  const frame = () => document.querySelector<HTMLElement>("[data-kind='popover']");

  expect(frame()?.style.top).toBe("48px");
  expect(frame()?.style.left).toBe("12px");

  button.getBoundingClientRect = () => rect(90, 30);
  act(() => {
    window.dispatchEvent(new Event("scroll"));
  });

  expect(frame()?.style.top).toBe("98px");
  expect(frame()?.style.left).toBe("30px");
});

it("closes a popover when the dim is pressed and leaves the modal open", async () => {
  const cue = createCue();
  const settings = cue.modal("settings", () => createElement("p", null, "Settings"));
  const menu = cue.popover("menu", () => createElement("p", null, "Menu"));

  render(createElement(cue.Provider));
  act(() => {
    settings.open();
    menu.open();
  });
  await act(async () => {
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined))),
    );
  });

  const dim = document.querySelector("[data-cue-backdrop]");

  act(() => {
    if (dim) fireEvent.pointerDown(dim);
  });

  expect(document.querySelector("[data-kind='popover']")?.hasAttribute("data-open")).toBe(false);
  expect(document.querySelector("[data-kind='modal']")?.hasAttribute("data-open")).toBe(true);
  expect(document.body.textContent).toContain("Settings");
});

it("closes a popover on an outside press without activating the modal under it", () => {
  const cue = createCue();
  let presses = 0;
  const settings = cue.modal("settings", () =>
    createElement(
      "button",
      {
        type: "button",
        onPointerDown: () => {
          presses += 1;
        },
      },
      "Under",
    ),
  );
  const menu = cue.popover("menu", () => createElement("p", null, "Menu"));

  render(createElement(cue.Provider));
  act(() => {
    settings.open();
    menu.open();
  });

  act(() => {
    fireEvent.pointerDown(screen.getByRole("button", { name: "Under" }));
  });

  expect(presses).toBe(0);
  expect(document.querySelector("[data-kind='popover']")?.getAttribute("data-open")).toBeNull();
});

it("closes a popover on an outside press", () => {
  const cue = createCue();
  const menu = cue.popover("menu", () => createElement("p", null, "Menu"));

  const view = render(
    createElement(cue.Provider, null, createElement("button", { type: "button" }, "Page")),
  );

  act(() => {
    menu.open(undefined, { anchor: view.getByRole("button", { name: "Page" }) });
  });
  expect(document.body.textContent).toContain("Menu");

  act(() => {
    fireEvent.pointerDown(view.getByRole("button", { name: "Page" }));
  });

  expect(document.querySelector("[data-cue-frame]")?.getAttribute("data-open")).toBeNull();
});

it("resolves open from the buttons inside the modal", async () => {
  const cue = createCue();
  const confirm = cue.modal<{ organizationName: string }, boolean>("confirm-delete", (props, ctx) =>
    createElement(
      "div",
      null,
      createElement("p", null, props.organizationName),
      createElement("button", { type: "button", onClick: () => ctx.close(true) }, "Delete"),
    ),
  );

  function Page() {
    const [label, setLabel] = useState("Idle");

    return createElement(
      cue.Provider,
      null,
      createElement(
        "button",
        {
          type: "button",
          onClick: () => {
            void confirm.open({ organizationName: "VLK Studio" }).then((result) => {
              setLabel(result ? "Deleted" : "Kept");
            });
          },
        },
        "Delete VLK Studio",
      ),
      createElement("p", null, label),
    );
  }

  const view = render(createElement(Page));

  act(() => {
    view.getByRole("button", { name: "Delete VLK Studio" }).click();
  });
  await act(async () => {
    screen.getByRole("button", { name: "Delete" }).click();
  });

  expect(view.getByText("Deleted")).toBeTruthy();
});

function hotModule(moduleUrl: string) {
  let dispose!: () => void;
  return {
    options: {
      moduleUrl,
      hot: {
        dispose(callback: () => void) {
          dispose = callback;
        },
      },
    },
    replace: () => dispose(),
  };
}

it("shares a handle across evaluations of one hot module until replacement", async () => {
  const cue = createCue();
  const first = hotModule("https://app.test/editor.tsx");
  const second = hotModule("https://app.test/editor.tsx?t=2");
  const original = cue.modal("editor", () => "Editor", first.options);
  const pending = original.open();
  expect(cue.modal("editor", () => "Editor", second.options)).toBe(original);
  expect(() => cue.modal("editor", () => null, first.options)).toThrow(/already defined/);
  expect(() => cue.dialog("editor", () => null, second.options)).toThrow(/already defined/);
  expect(() =>
    cue.modal("editor", () => null, hotModule("https://other.test/editor.tsx").options),
  ).toThrow(/already defined/);
  expect(() => cue.modal("editor", () => null)).toThrow(/already defined/);
  second.replace();
  await expect(pending.outcome).resolves.toEqual({ value: undefined, reason: "reset" });
  const replacement = cue.modal(
    "editor",
    () => "New editor",
    hotModule(first.options.moduleUrl).options,
  );
  first.replace();
  expect(() => original.open()).toThrow();
  expect(() => replacement.open()).not.toThrow();
});

it("disposes all definitions when a module has one disposal callback slot", () => {
  const cue = createCue();
  const source = hotModule("file:///overlays.ts");
  const dialog = cue.dialog("editor", () => null, source.options);
  const popover = cue.popover("menu", () => null, source.options);
  source.replace();
  expect(() => dialog.open()).toThrow();
  expect(() => popover.open()).toThrow();
});
