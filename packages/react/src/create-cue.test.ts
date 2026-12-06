import { createElement, useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { createCue } from "./index.js";

afterEach(() => {
  cleanup();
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
      { type: "button", onClick: () => confirm.open({ organizationName: "Atlas" }) },
      "Delete Atlas",
    ),
  );
  const confirm = cue.modal<{ organizationName: string }, boolean>("confirm-delete", (_props, ctx) =>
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
    screen.getByRole("button", { name: "Delete Atlas" }).click();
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
  const confirm = cue.modal("confirm-delete", () => createElement("p", null, "Delete Atlas?"));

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
  expect(Number(behind?.style.getPropertyValue("--cue-scale"))).toBeLessThan(1);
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

it("moves focus into a modal and returns it to the opener", async () => {
  const cue = createCue({ exitMs: 0 });
  const note = cue.modal("note", (_props, ctx) =>
    createElement("button", { type: "button", onClick: () => ctx.close() }, "Done"),
  );

  const view = render(
    createElement(
      cue.Provider,
      null,
      createElement("button", { type: "button", onClick: () => note.open() }, "Open"),
    ),
  );
  const opener = view.getByRole("button", { name: "Open" });

  act(() => {
    opener.focus();
    opener.click();
  });

  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Done" }));

  act(() => {
    screen.getByRole("button", { name: "Done" }).click();
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(document.activeElement).toBe(opener);
});

it("makes the page inert while a modal is open", () => {
  const cue = createCue();
  const note = cue.modal("note", () => createElement("p", null, "Note"));

  const view = render(
    createElement(cue.Provider, null, createElement("button", { type: "button" }, "Page")),
  );

  act(() => {
    note.open();
  });

  expect(view.container.querySelector("[data-cue-app]")?.hasAttribute("inert")).toBe(true);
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
            void confirm.open({ organizationName: "Helios" }).then((result) => {
              setLabel(result ? "Deleted" : "Kept");
            });
          },
        },
        "Delete Helios",
      ),
      createElement("p", null, label),
    );
  }

  const view = render(createElement(Page));

  act(() => {
    view.getByRole("button", { name: "Delete Helios" }).click();
  });
  await act(async () => {
    screen.getByRole("button", { name: "Delete" }).click();
  });

  expect(view.getByText("Deleted")).toBeTruthy();
});
