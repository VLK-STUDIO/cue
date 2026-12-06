import { describe, expect, it } from "vitest";
import { createEnvironment } from "./index.js";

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
  it("puts the front modal at depth 0 and the one behind it at depth 1", () => {
    const environment = createEnvironment();
    const settings = environment.define({ name: "settings", kind: "modal", backdrop: true });
    const confirm = environment.define({ name: "confirm-delete", kind: "modal", backdrop: true });

    settings.open();
    confirm.open();

    const state = environment.getState();

    expect(state.instances.find((item) => item.name === "confirm-delete")).toMatchObject({
      depth: 0,
      top: true,
    });
    expect(state.instances.find((item) => item.name === "settings")).toMatchObject({
      depth: 1,
      top: false,
    });
  });

  it("gives the modal behind depth 0 once the front one starts closing", () => {
    const environment = createEnvironment();
    const settings = environment.define({ name: "settings", kind: "modal", backdrop: true });
    const confirm = environment.define({ name: "confirm-delete", kind: "modal", backdrop: true });

    settings.open();
    confirm.open();
    environment.escape();

    const state = environment.getState();

    expect(state.instances.find((item) => item.name === "confirm-delete")?.open).toBe(false);
    expect(state.instances.find((item) => item.name === "confirm-delete")?.depth).toBeUndefined();
    expect(state.instances.find((item) => item.name === "settings")).toMatchObject({
      depth: 0,
      top: true,
      open: true,
    });
  });

  it("leaves a popover out of the modal depths", () => {
    const environment = createEnvironment();
    const settings = environment.define({ name: "settings", kind: "modal", backdrop: true });
    const menu = environment.define({ name: "menu", kind: "popover", backdrop: false });

    settings.open();
    menu.open();

    const state = environment.getState();

    expect(state.instances.find((item) => item.name === "menu")?.depth).toBeUndefined();
    expect(state.instances.find((item) => item.name === "menu")?.top).toBe(true);
    expect(state.instances.find((item) => item.name === "settings")).toMatchObject({
      depth: 0,
      top: false,
    });
  });
});

describe("backdrop and dismiss", () => {
  it("opens the shared backdrop for a modal and keeps it shut for a dialog alone", () => {
    const modals = createEnvironment();
    const dialogs = createEnvironment();

    modals.define({ name: "settings", kind: "modal", backdrop: true }).open();
    dialogs.define({ name: "note", kind: "dialog", backdrop: false }).open();

    const modal = modals.getState();

    expect(modal.backdrop).toEqual({
      mounted: true,
      open: true,
      sourceId: modal.instances[0]?.id,
    });
    expect(dialogs.getState().backdrop).toEqual({ mounted: false, open: false });
  });

  it("keeps the dim when a popover opens over a modal", () => {
    const environment = createEnvironment();
    environment.define({ name: "settings", kind: "modal", backdrop: true }).open();
    environment.define({ name: "menu", kind: "popover", backdrop: false }).open();

    expect(environment.getState().backdrop.open).toBe(true);
    expect(environment.getState().backdrop.sourceId).toBe(
      environment.getState().instances.find((item) => item.name === "settings")?.id,
    );
  });

  it("keeps a lower modal's dim when the front modal opts out", () => {
    const environment = createEnvironment();
    environment.define({ name: "settings", kind: "modal", backdrop: true }).open();
    environment.define({ name: "picker", kind: "modal", backdrop: false }).open();

    const state = environment.getState();

    expect(state.backdrop).toEqual({
      mounted: true,
      open: true,
      sourceId: state.instances.find((item) => item.name === "settings")?.id,
    });
  });

  it("keeps the dim mounted and closed while the last modal exits", () => {
    const environment = createEnvironment({ exitMs: 10_000 });
    const settings = environment.define({ name: "settings", kind: "modal", backdrop: true });
    settings.open();
    const id = environment.getState().instances[0]?.id ?? "";

    environment.close(id);

    expect(environment.getState().backdrop).toEqual({
      mounted: true,
      open: false,
      sourceId: id,
    });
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
    const confirmId = environment
      .getState()
      .instances.find((item) => item.name === "confirm-delete")?.id;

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
        actions: ["open", "closeAll"],
        instances: [{ id: "1", open: true }],
      },
    ]);
  });

  it("updates the handle kind when the same name is defined again", () => {
    const environment = createEnvironment();
    const first = environment.define({ name: "note", kind: "dialog", backdrop: false });
    const second = environment.define({ name: "note", kind: "modal", backdrop: true });

    expect(second).toBe(first);
    expect(second.kind).toBe("modal");
    expect(environment.catalog()).toEqual([
      {
        name: "note",
        kind: "modal",
        actions: ["open", "closeAll"],
        instances: [],
      },
    ]);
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
