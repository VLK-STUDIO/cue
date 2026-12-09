import type {
  BackdropState,
  CatalogEntry,
  CloseReason,
  DefineInput,
  DismissReason,
  EnvironmentOptions,
  EnvironmentState,
  InstanceView,
  OpenArgs,
  OverlayHandle,
  OverlayKind,
  Pending,
} from "./types.js";

type InternalInstance = {
  id: string;
  name: string;
  kind: OverlayKind;
  payload: unknown;
  open: boolean;
  anchor: unknown;
  backdrop: boolean;
  settle: (result: unknown, reason: CloseReason) => void;
};

type Definition = DefineInput;

export type Environment = ReturnType<typeof createEnvironment>;

export function createEnvironment(options: EnvironmentOptions = {}) {
  const exitMs = options.exitMs ?? 260;
  let instances: InternalInstance[] = [];
  let nextId = 0;
  const definitions: Definition[] = [];
  const listeners = new Set<() => void>();
  const timeouts = new Map<string, ReturnType<typeof setTimeout>>();
  const pendingInvocations = new Map<() => void, string>();
  let owner: symbol | null = null;
  let snapshot = compute();

  function views(): InstanceView[] {
    const openModals = instances.filter((instance) => instance.open && instance.kind === "modal");
    const top = [...instances].reverse().find((instance) => instance.open);

    return instances.map((instance) => {
      const modalIndex = openModals.indexOf(instance);
      const depth =
        instance.open && instance.kind === "modal" && modalIndex >= 0
          ? openModals.length - 1 - modalIndex
          : undefined;

      return {
        id: instance.id,
        name: instance.name,
        kind: instance.kind,
        open: instance.open,
        payload: instance.payload,
        depth,
        top: top?.id === instance.id,
        backdrop: instance.backdrop,
      };
    });
  }

  function compute(): EnvironmentState {
    const list = views();

    return {
      backdrop: resolveBackdrop(list),
      instances: list.map((view) => {
        const internal = instances.find((instance) => instance.id === view.id);

        return {
          ...view,
          anchor: internal?.anchor,
        };
      }),
    };
  }

  function notify() {
    snapshot = compute();

    for (const listener of listeners) {
      listener();
    }
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  function getState() {
    return snapshot;
  }

  function remove(id: string) {
    const timeout = timeouts.get(id);

    if (timeout !== undefined) {
      clearTimeout(timeout);
      timeouts.delete(id);
    }

    if (!instances.some((instance) => instance.id === id)) {
      return;
    }

    instances = instances.filter((instance) => instance.id !== id);
    notify();
  }

  function requestClose(id: string, result?: unknown, reason: CloseReason = "close") {
    const instance = instances.find((item) => item.id === id);

    if (!instance?.open) {
      return false;
    }

    instance.open = false;
    instance.settle(result, reason);
    timeouts.set(
      id,
      setTimeout(() => remove(id), exitMs),
    );
    notify();

    return true;
  }

  const handles = new Map<string, OverlayHandle<object, unknown>>();

  function define<P extends object = {}, R = undefined>(
    definition: DefineInput<P>,
  ): OverlayHandle<P, R> {
    const existing = definitions.find((item) => item.name === definition.name);
    const stored = handles.get(definition.name);

    if (existing && stored) {
      throw new Error(`Cue: overlay "${definition.name}" is already defined in this environment.`);
    }

    definitions.push({ ...definition } as Definition);

    function liveDefinition() {
      return definitions.find((item) => item.name === definition.name) ?? definition;
    }

    function open(...args: OpenArgs<P>): Pending<R> {
      if (handles.get(definition.name) !== handle)
        throw new Error(`Cue: overlay "${definition.name}" is no longer registered.`);
      const props = args[0];
      const extras = args[1];
      const live = liveDefinition();
      const id = String(++nextId);
      let resolveResult: (result: R | undefined) => void = () => {};
      const promise = new Promise<R | undefined>((resolve) => {
        resolveResult = resolve;
      }) as Pending<R>;
      let resolveOutcome: (outcome: {
        value: R | undefined;
        reason: CloseReason;
      }) => void = () => {};
      promise.outcome = new Promise((resolve) => {
        resolveOutcome = resolve;
      });
      let settled = false;
      const signal = extras?.signal;
      const abort = () => requestClose(id, undefined, "abort");

      function settle(result: unknown, reason: CloseReason) {
        if (settled) {
          return;
        }

        settled = true;
        signal?.removeEventListener("abort", abort);
        resolveResult(result as R | undefined);
        resolveOutcome({ value: result as R | undefined, reason });
      }

      promise.close = (result) => {
        requestClose(id, result);
      };
      if (signal?.aborted) {
        settle(undefined, "abort");
        return promise;
      }

      instances = [
        ...instances,
        {
          id,
          name: definition.name,
          kind: live.kind,
          payload: props ?? {},
          open: true,
          anchor: extras?.anchor ?? null,
          backdrop: live.backdrop,
          settle,
        },
      ];
      signal?.addEventListener("abort", abort, { once: true });
      notify();

      return promise;
    }

    function closeAll(result?: R) {
      if (handles.get(definition.name) !== handle)
        throw new Error(`Cue: overlay "${definition.name}" is no longer registered.`);
      for (const instance of instances) {
        if (instance.name === definition.name) {
          requestClose(instance.id, result, "closeAll");
        }
      }
    }

    const handle: OverlayHandle<P, R> = {
      name: definition.name,
      kind: definition.kind,
      open,
      closeAll,
    };

    handles.set(definition.name, handle as OverlayHandle<object, unknown>);
    return handle;
  }

  function catalog(): CatalogEntry[] {
    return definitions.map((definition) => ({
      name: definition.name,
      kind: definition.kind,
      actions: ["open", "closeAll"],
      ...(definition.description === undefined ? {} : { description: definition.description }),
      ...(definition.inputSchema === undefined ? {} : { inputSchema: definition.inputSchema }),
      instances: instances
        .filter((instance) => instance.name === definition.name)
        .map((instance) => ({ id: instance.id, open: instance.open })),
    }));
  }

  function invoke(name: string, payload: unknown, extras?: OpenArgs<object>[1]): Pending<unknown> {
    let resolveValue!: (value: unknown) => void;
    let rejectValue!: (error: unknown) => void;
    let resolveOutcome!: (outcome: { value: unknown; reason: CloseReason }) => void;
    let rejectOutcome!: (error: unknown) => void;
    const pending = new Promise<unknown>((resolve, reject) => {
      resolveValue = resolve;
      rejectValue = reject;
    }) as Pending<unknown>;
    pending.outcome = new Promise((resolve, reject) => {
      resolveOutcome = resolve;
      rejectOutcome = reject;
    });
    // Either promise can be the one the caller awaits.
    void pending.catch(() => {});
    void pending.outcome.catch(() => {});
    let settled = false;
    let opened: Pending<unknown> | undefined;
    const signal = extras?.signal;
    const abort = () => settle(undefined, "abort");
    const resetInvocation = () => settle(undefined, "reset");
    function cleanup() {
      signal?.removeEventListener("abort", abort);
      pendingInvocations.delete(resetInvocation);
    }
    function settle(value: unknown, reason: CloseReason) {
      if (settled) return;
      settled = true;
      cleanup();
      resolveValue(value);
      resolveOutcome({ value, reason });
    }
    function fail(error: unknown) {
      if (settled) return;
      settled = true;
      cleanup();
      rejectValue(error);
      rejectOutcome(error);
    }
    pending.close = (value) => {
      if (opened) opened.close(value);
      else settle(value, "close");
    };
    if (signal?.aborted) {
      settle(undefined, "abort");
      return pending;
    }
    pendingInvocations.set(resetInvocation, name);
    signal?.addEventListener("abort", abort, { once: true });
    try {
      const definition = definitions.find((item) => item.name === name);
      const handle = handles.get(name);
      if (!definition || !handle) throw new Error(`Cue: overlay "${name}" is not defined.`);
      if (!definition.inputSchema) throw new Error(`Cue: overlay "${name}" has no input schema.`);
      const validation = definition.inputSchema["~standard"].validate(payload);
      void Promise.resolve(validation)
        .then((result) => {
          if (settled) return;
          if (result.issues)
            throw new Error(result.issues.map((issue) => issue.message).join("; "));
          cleanup();
          opened = handle.open(result.value, extras);
          void opened.outcome.then(({ value, reason }) => settle(value, reason), fail);
        })
        .catch(fail);
    } catch (error) {
      fail(error);
    }
    return pending;
  }

  function reset() {
    for (const cancel of pendingInvocations.keys()) cancel();
    for (const timeout of timeouts.values()) {
      clearTimeout(timeout);
    }

    timeouts.clear();

    for (const instance of instances) {
      instance.settle(undefined, "reset");
    }

    instances = [];
    notify();
  }

  function claim(id: symbol) {
    if (owner === null) {
      owner = id;
      notify();
    }

    return owner;
  }

  function release(id: symbol) {
    if (owner !== id) {
      return;
    }

    owner = null;
    reset();
  }

  function getOwner() {
    return owner;
  }

  function disposeDefinition(name: string, handle: unknown) {
    const stored = handles.get(name);
    if (!stored || stored !== handle) return false;
    handles.delete(name);
    const index = definitions.findIndex((definition) => definition.name === name);
    if (index >= 0) definitions.splice(index, 1);
    for (const [cancel, pendingName] of pendingInvocations) if (pendingName === name) cancel();
    for (const instance of instances) {
      if (instance.name !== name) continue;
      const timeout = timeouts.get(instance.id);
      if (timeout !== undefined) clearTimeout(timeout);
      timeouts.delete(instance.id);
      instance.settle(undefined, "reset");
    }
    instances = instances.filter((instance) => instance.name !== name);
    notify();
    return true;
  }

  function close(id: string, result?: unknown, reason: CloseReason = "close") {
    if (reason === "escape" || reason === "backdrop" || reason === "outside") {
      const instance = instances.find((item) => item.id === id && item.open);
      if (instance) dismiss(instance, reason, result);
      return;
    }
    requestClose(id, result, reason);
  }

  function closeStack(sourceId?: string, result?: unknown) {
    for (const instance of instances) {
      if (!instance.open) {
        continue;
      }

      requestClose(instance.id, instance.id === sourceId ? result : undefined, "closeStack");
    }
  }

  function topOpen() {
    return [...instances].reverse().find((instance) => instance.open);
  }

  function dismiss(instance: InternalInstance, reason: DismissReason, result?: unknown) {
    const definition = definitions.find((item) => item.name === instance.name);
    if (definition?.onDismiss?.(reason, instance.payload as object) === false) return false;
    return requestClose(instance.id, result, reason);
  }

  return {
    define,
    disposeDefinition,
    getState,
    subscribe,
    catalog,
    invoke,
    reset,
    claim,
    release,
    getOwner,
    close,
    closeStack,
    escape: () => {
      const top = topOpen();
      return top ? dismiss(top, "escape") : false;
    },
    backdropPress: () => {
      const top = topOpen();
      return snapshot.backdrop.open && top ? dismiss(top, "backdrop") : false;
    },
    outside: (instanceId: string) => {
      const instance = instances.find((item) => item.id === instanceId);

      if (!instance?.open || instance.kind !== "popover") {
        return false;
      }

      return dismiss(instance, "outside");
    },
  };
}

function resolveBackdrop(instances: readonly InstanceView[]): BackdropState {
  const open = instances.filter((instance) => instance.open);
  const pool = open.length > 0 ? open : instances;

  for (let index = pool.length - 1; index >= 0; index -= 1) {
    const instance = pool[index];

    if (!instance?.backdrop) {
      continue;
    }

    return {
      mounted: true,
      open: open.some((item) => item.backdrop),
      sourceId: instance.id,
    };
  }

  return { mounted: false, open: false };
}
