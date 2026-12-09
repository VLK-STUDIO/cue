import { describe, expect, it } from "vitest";
import { createEnvironment } from "./index.js";

describe("open", () => {
  it("aborts an instance and reports why it closed", async () => {
    const environment = createEnvironment();
    const note = environment.define({ name: "note", kind: "modal", backdrop: true });
    const controller = new AbortController();
    const pending = note.open(undefined, { signal: controller.signal });
    controller.abort();
    await expect(pending).resolves.toBeUndefined();
    await expect(pending.outcome).resolves.toEqual({ value: undefined, reason: "abort" });
    expect(environment.getState().instances[0]?.open).toBe(false);
  });

  it("does not mount an already aborted opening", async () => {
    const environment = createEnvironment();
    const note = environment.define({ name: "note", kind: "dialog", backdrop: false });
    const controller = new AbortController();
    controller.abort();
    const pending = note.open(undefined, { signal: controller.signal });
    await expect(pending.outcome).resolves.toEqual({ value: undefined, reason: "abort" });
    expect(environment.getState().instances).toHaveLength(0);
  });

  it("reports the first close reason and value", async () => {
    const environment = createEnvironment();
    const note = environment.define<{}, boolean>({ name: "note", kind: "dialog", backdrop: false });
    const controller = new AbortController();
    const pending = note.open(undefined, { signal: controller.signal });
    pending.close(true);
    controller.abort();
    await expect(pending.outcome).resolves.toEqual({ value: true, reason: "close" });
  });

  it("distinguishes Escape from a programmatic close", async () => {
    const environment = createEnvironment();
    const pending = environment.define({ name: "note", kind: "modal", backdrop: true }).open();
    environment.escape();
    await expect(pending.outcome).resolves.toEqual({ value: undefined, reason: "escape" });
  });
  it("resolves with the value passed to close", async () => {
    const environment = createEnvironment();
    const confirm = environment.define<{ organizationName: string }, boolean>({
      name: "confirm-delete",
      kind: "modal",
      backdrop: true,
    });

    const pending = confirm.open({ organizationName: "VLK Studio" });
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
  it("dismisses a dialog that supplies the backdrop without closing the modal behind it", async () => {
    const environment = createEnvironment();
    const modal = environment.define({ name: "modal", kind: "modal", backdrop: true });
    const dialog = environment.define({ name: "dialog", kind: "dialog", backdrop: true });
    modal.open();
    const pending = dialog.open();
    environment.backdropPress();
    await expect(pending.outcome).resolves.toEqual({ value: undefined, reason: "backdrop" });
    expect(environment.getState().instances[0]?.open).toBe(true);
  });

  it("dismisses an opted-out front modal using the backdrop beneath it", async () => {
    const environment = createEnvironment();
    environment.define({ name: "back", kind: "modal", backdrop: true }).open();
    const front = environment.define({ name: "front", kind: "modal", backdrop: false }).open();
    environment.backdropPress();
    await expect(front.outcome).resolves.toEqual({ value: undefined, reason: "backdrop" });
    expect(environment.getState().instances[0]?.open).toBe(true);
  });

  it("never dismisses an underlying modal when the front dialog refuses a backdrop press", () => {
    const environment = createEnvironment();
    environment.define({ name: "modal", kind: "modal", backdrop: true }).open();
    environment
      .define({ name: "dialog", kind: "dialog", backdrop: false, onDismiss: () => false })
      .open();
    environment.backdropPress();
    expect(environment.getState().instances.map((instance) => instance.open)).toEqual([true, true]);
  });
  it("lets a definition refuse user dismissal without closing the overlay underneath", () => {
    const environment = createEnvironment();
    environment.define({ name: "back", kind: "modal", backdrop: true }).open();
    environment
      .define({ name: "editor", kind: "modal", backdrop: true, onDismiss: () => false })
      .open();
    environment.escape();
    environment.backdropPress();
    expect(environment.getState().instances.map((instance) => instance.open)).toEqual([true, true]);
  });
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
    const confirmPending = confirm.open({ organizationName: "VLK Studio" });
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
  it("retires pending validation when its definition is disposed", async () => {
    const environment = createEnvironment();
    let finish!: (value: { value: {} }) => void;
    const handle = environment.define({
      name: "editor",
      kind: "dialog",
      backdrop: false,
      inputSchema: {
        "~standard": {
          version: 1,
          vendor: "test",
          validate: () =>
            new Promise((resolve) => {
              finish = resolve;
            }),
        },
      },
    });
    const pending = environment.invoke("editor", {});
    expect(environment.disposeDefinition("editor", handle)).toBe(true);
    await expect(pending.outcome).resolves.toEqual({ value: undefined, reason: "reset" });
    finish({ value: {} });
    await Promise.resolve();
    expect(environment.getState().instances).toHaveLength(0);
    expect(() => handle.open()).toThrow();
  });
  it("does not open an invocation after the environment resets during validation", async () => {
    const environment = createEnvironment();
    let finish!: (value: { value: {} }) => void;
    environment.define({
      name: "editor",
      kind: "dialog",
      backdrop: false,
      inputSchema: {
        "~standard": {
          version: 1,
          vendor: "test",
          validate: () =>
            new Promise((resolve) => {
              finish = resolve;
            }),
        },
      },
    });
    const pending = environment.invoke("editor", {});
    environment.reset();
    await expect(pending.outcome).resolves.toEqual({ value: undefined, reason: "reset" });
    finish({ value: {} });
    await Promise.resolve();
    expect(environment.getState().instances).toHaveLength(0);
  });

  it("reports the reason and value when a named invocation closes", async () => {
    const environment = createEnvironment();
    environment.define({
      name: "editor",
      kind: "dialog",
      backdrop: false,
      inputSchema: {
        "~standard": { version: 1, vendor: "test", validate: () => ({ value: {} }) },
      },
    });
    const pending = environment.invoke("editor", {});
    await Promise.resolve();
    pending.close("saved");
    await expect(pending).resolves.toBe("saved");
    await expect(pending.outcome).resolves.toEqual({ value: "saved", reason: "close" });
  });

  it("reports an abort after a validated invocation opens", async () => {
    const environment = createEnvironment();
    environment.define({
      name: "editor",
      kind: "dialog",
      backdrop: false,
      inputSchema: {
        "~standard": { version: 1, vendor: "test", validate: () => ({ value: {} }) },
      },
    });
    const controller = new AbortController();
    const pending = environment.invoke("editor", {}, { signal: controller.signal });
    await Promise.resolve();
    controller.abort();
    await expect(pending.outcome).resolves.toEqual({ value: undefined, reason: "abort" });
    expect(environment.getState().instances[0]?.open).toBe(false);
  });

  it("rejects both invocation promises when validation fails", async () => {
    const environment = createEnvironment();
    environment.define({
      name: "editor",
      kind: "dialog",
      backdrop: false,
      inputSchema: {
        "~standard": {
          version: 1,
          vendor: "test",
          validate: () => ({ issues: [{ message: "Invalid input" }] }),
        },
      },
    });
    const pending = environment.invoke("editor", {});
    await expect(pending).rejects.toThrow("Invalid input");
    await expect(pending.outcome).rejects.toThrow("Invalid input");
  });
  it("settles an aborted invocation while its schema is still validating", async () => {
    const environment = createEnvironment();
    let finish!: (value: { value: {} }) => void;
    environment.define({
      name: "editor",
      kind: "dialog",
      backdrop: false,
      inputSchema: {
        "~standard": {
          version: 1,
          vendor: "test",
          validate: () =>
            new Promise((resolve) => {
              finish = resolve;
            }),
        },
      },
    });
    const controller = new AbortController();
    const pending = environment.invoke("editor", {}, { signal: controller.signal });
    await Promise.resolve();
    controller.abort();
    const settled = await Promise.race([
      pending.then(() => true),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 10)),
    ]);
    finish({ value: {} });
    expect(settled).toBe(true);
    expect(environment.getState().instances).toHaveLength(0);
  });
  it("validates discovered inputs before opening by name", async () => {
    const environment = createEnvironment();
    environment.define({
      name: "editor",
      kind: "dialog",
      backdrop: false,
      description: "Edit a project",
      inputSchema: {
        "~standard": {
          version: 1,
          vendor: "test",
          validate: (value: unknown) =>
            typeof value === "object" &&
            value !== null &&
            "id" in value &&
            typeof value.id === "string"
              ? { value }
              : { issues: [{ message: "Expected id" }] },
        },
      },
    });
    expect(environment.catalog()[0]?.description).toBe("Edit a project");
    await expect(environment.invoke("editor", {})).rejects.toThrow("Expected id");
    const result = environment.invoke("editor", { id: "p1" });
    await Promise.resolve();
    expect(environment.getState().instances[0]?.payload).toEqual({ id: "p1" });
    environment.close(environment.getState().instances[0]!.id, true);
    await expect(result).resolves.toBe(true);
  });

  it("refuses name-based invocation without an input schema", async () => {
    const environment = createEnvironment();
    environment.define({ name: "editor", kind: "dialog", backdrop: false });
    await expect(environment.invoke("editor", {})).rejects.toThrow("no input schema");
    expect(environment.getState().instances).toHaveLength(0);
  });

  it("uses the output of an asynchronous schema during invocation", async () => {
    const environment = createEnvironment();
    environment.define({
      name: "editor",
      kind: "dialog",
      backdrop: false,
      inputSchema: {
        "~standard": {
          version: 1,
          vendor: "test",
          validate: async () => ({ value: { id: "normalized" } }),
        },
      },
    });
    const pending = environment.invoke("editor", { id: "raw" });
    await Promise.resolve();
    expect(environment.getState().instances[0]?.payload).toEqual({ id: "normalized" });
    environment.close(environment.getState().instances[0]!.id);
    await expect(pending).resolves.toBeUndefined();
  });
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

  it("rejects duplicate names without changing the original definition", () => {
    const environment = createEnvironment();
    const first = environment.define({ name: "note", kind: "dialog", backdrop: false });
    expect(() => environment.define({ name: "note", kind: "modal", backdrop: true })).toThrow();
    first.open();
    expect(environment.getState().instances[0]?.kind).toBe("dialog");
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
