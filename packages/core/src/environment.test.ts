import { describe, expect, it } from "vitest";
import { createEnvironment, scaleStack } from "./index.js";

function styleOf(environment: ReturnType<typeof createEnvironment>, name: string) {
  const instance = environment.getState().instances.find((item) => item.name === name && item.open);

  return instance?.presentation.style ?? {};
}

describe("open", () => {
  it("resolves with the value passed to close", async () => {
    const environment = createEnvironment();
    const confirm = environment.define<{ organizationName: string }, boolean>({
      name: "confirm-delete",
      kind: "modal",
      backdrop: true,
    });

    const pending = confirm.open({ organizationName: "Atlas" });
    pending.close(true);

    await expect(pending).resolves.toBe(true);
  });

  it("resolves undefined when close is called with no value", async () => {
    const environment = createEnvironment();
    const note = environment.define({ name: "note", kind: "modal", backdrop: true });

    const pending = note.open();
    pending.close();

    await expect(pending).resolves.toBeUndefined();
  });
});

describe("stack", () => {
  it("scales the front modal to 1 and the modal behind it down", () => {
    const environment = createEnvironment();
    const settings = environment.define({ name: "settings", kind: "modal", backdrop: true });
    const confirm = environment.define({ name: "confirm-delete", kind: "modal", backdrop: true });

    settings.open();
    confirm.open();

    const front = styleOf(environment, "confirm-delete");
    const behind = styleOf(environment, "settings");

    expect(front["--cue-scale"]).toBe("1");
    expect(Number(behind["--cue-scale"])).toBeLessThan(1);
    expect(behind["--cue-shift"]).not.toBe("0px");
    expect(environment.getState().instances.find((item) => item.name === "settings")?.depth).toBe(
      1,
    );
    expect(
      environment.getState().instances.find((item) => item.name === "confirm-delete")?.top,
    ).toBe(true);
  });

  it("uses the replacement scale plugin", () => {
    const environment = createEnvironment({ scale: scaleStack({ step: 0.25, shift: 20 }) });
    const settings = environment.define({ name: "settings", kind: "modal", backdrop: true });
    const confirm = environment.define({ name: "confirm-delete", kind: "modal", backdrop: true });

    settings.open();
    confirm.open();

    expect(styleOf(environment, "settings")).toMatchObject({
      "--cue-scale": "0.75",
      "--cue-shift": "-20px",
    });
  });

  it("leaves a popover out of the modal scale", () => {
    const environment = createEnvironment();
    const settings = environment.define({ name: "settings", kind: "modal", backdrop: true });
    const menu = environment.define({ name: "menu", kind: "popover", backdrop: false });

    settings.open();
    menu.open();

    expect(styleOf(environment, "menu")["--cue-scale"]).toBeUndefined();
    expect(styleOf(environment, "settings")["--cue-scale"]).toBe("1");
  });

  it("omits scale variables when the scale plugin is off", () => {
    const environment = createEnvironment({ scale: false });
    const settings = environment.define({ name: "settings", kind: "modal", backdrop: true });

    settings.open();

    expect(styleOf(environment, "settings")["--cue-scale"]).toBeUndefined();
  });
});

describe("backdrop and dismiss", () => {
  it("opens the shared backdrop for a modal and keeps it shut for a dialog alone", () => {
    const modals = createEnvironment();
    const dialogs = createEnvironment();

    modals.define({ name: "settings", kind: "modal", backdrop: true }).open();
    dialogs.define({ name: "note", kind: "dialog", backdrop: false }).open();

    expect(modals.getState().backdrop).toEqual({ mounted: true, open: true });
    expect(dialogs.getState().backdrop).toEqual({ mounted: false, open: false });
  });

  it("keeps the dim when a popover opens over a modal", () => {
    const environment = createEnvironment();
    environment.define({ name: "settings", kind: "modal", backdrop: true }).open();
    environment.define({ name: "menu", kind: "popover", backdrop: false }).open();

    expect(environment.getState().backdrop.open).toBe(true);
  });

  it("closes the top instance on escape and leaves the one behind open", () => {
    const environment = createEnvironment();
    const settings = environment.define({ name: "settings", kind: "modal", backdrop: true });
    const confirm = environment.define({ name: "confirm-delete", kind: "modal", backdrop: true });

    settings.open();
    confirm.open();
    environment.escape();

    const state = environment.getState();

    expect(state.instances.find((item) => item.name === "confirm-delete")?.open).toBe(false);
    expect(state.instances.find((item) => item.name === "settings")?.open).toBe(true);
  });

  it("closes the whole stack from the front modal and keeps that modal's result", async () => {
    const environment = createEnvironment();
    const settings = environment.define({ name: "settings", kind: "modal", backdrop: true });
    const confirm = environment.define<{ organizationName: string }, boolean>({
      name: "confirm-delete",
      kind: "modal",
      backdrop: true,
    });
    const settingsPending = settings.open();
    const confirmPending = confirm.open({ organizationName: "Atlas" });
    const confirmId = environment.getState().instances.find((item) => item.name === "confirm-delete")?.id;

    environment.closeStack(confirmId, true);

    await expect(confirmPending).resolves.toBe(true);
    await expect(settingsPending).resolves.toBeUndefined();
    expect(environment.getState().instances.every((item) => item.open === false)).toBe(true);
  });

  it("closes the top modal on a backdrop press", () => {
    const environment = createEnvironment();
    environment.define({ name: "settings", kind: "modal", backdrop: true }).open();
    environment.define({ name: "confirm-delete", kind: "modal", backdrop: true }).open();

    environment.backdropPress();

    expect(environment.getState().instances.find((item) => item.top)?.name).toBe("settings");
  });

  it("closes a popover on an outside press and leaves the modal open", () => {
    const environment = createEnvironment();
    environment.define({ name: "settings", kind: "modal", backdrop: true }).open();
    const menu = environment.define({ name: "menu", kind: "popover", backdrop: false });
    menu.open();
    const menuId = environment.getState().instances.find((item) => item.name === "menu")?.id;

    environment.outside(menuId ?? "");

    expect(environment.getState().instances.find((item) => item.name === "menu")?.open).toBe(false);
    expect(environment.getState().instances.find((item) => item.name === "settings")?.open).toBe(
      true,
    );
  });
});

describe("catalog", () => {
  it("lists a named overlay and its open instance", () => {
    const environment = createEnvironment();
    environment.define({ name: "confirm-delete", kind: "modal", backdrop: true }).open();

    expect(environment.catalog()).toEqual([
      {
        name: "confirm-delete",
        kind: "modal",
        actions: ["open", "close"],
        instances: [{ id: "1", open: true }],
      },
    ]);
  });

  it("replaces an overlay when the same name is defined again", () => {
    const environment = createEnvironment();
    const first = environment.define({ name: "note", kind: "dialog", backdrop: false });
    const second = environment.define({ name: "note", kind: "modal", backdrop: true });

    expect(second).toBe(first);
    expect(environment.catalog()).toHaveLength(1);
    expect(environment.catalog()[0]?.kind).toBe("modal");
  });

  it("keeps two environments isolated", () => {
    const first = createEnvironment();
    const second = createEnvironment();

    first.define({ name: "settings", kind: "modal", backdrop: true }).open();

    expect(second.getState().instances).toEqual([]);
  });

  it("resolves a pending open as undefined when the environment resets", async () => {
    const environment = createEnvironment();
    const pending = environment.define({ name: "note", kind: "modal", backdrop: true }).open();

    environment.reset();

    await expect(pending).resolves.toBeUndefined();
    expect(environment.getState().instances).toEqual([]);
  });
});
