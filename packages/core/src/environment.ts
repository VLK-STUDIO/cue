import { backdropPlugin, dismissPlugin, focusPlugin, scalePlugin, stackPlugin } from "./plugins.js";
import type {
  BackdropState,
  CatalogEntry,
  CuePlugin,
  EnvironmentOptions,
  EnvironmentState,
  InstancePatch,
  InstanceView,
  OpenArgs,
  OverlayHandle,
  OverlayKind,
  Pending,
  PluginName,
  PluginPresent,
} from "./types.js";

type InternalInstance = {
  id: string;
  name: string;
  kind: OverlayKind;
  payload: unknown;
  open: boolean;
  restore: unknown;
  anchor: unknown;
  backdrop: boolean;
  settle: (result: unknown) => void;
};

type Definition = {
  name: string;
  kind: OverlayKind;
  backdrop: boolean;
};

const pluginSlots: PluginName[] = ["stack", "backdrop", "scale", "dismiss", "focus"];

const builtin: Record<PluginName, CuePlugin> = {
  stack: stackPlugin,
  backdrop: backdropPlugin,
  scale: scalePlugin,
  dismiss: dismissPlugin,
  focus: focusPlugin,
};

export type Environment = ReturnType<typeof createEnvironment>;

export function createEnvironment(options: EnvironmentOptions = {}) {
  const exitMs = options.exitMs ?? 200;
  const plugins = resolvePlugins(options);
  let instances: InternalInstance[] = [];
  let nextId = 0;
  const definitions: Definition[] = [];
  const listeners = new Set<() => void>();
  const timeouts = new Map<string, ReturnType<typeof setTimeout>>();
  let owner: symbol | null = null;
  let snapshot = compute();

  function resolvePlugins(source: EnvironmentOptions) {
    const resolved: CuePlugin[] = [];

    for (const name of pluginSlots) {
      const override = source[name];

      if (override === false) {
        continue;
      }

      resolved.push(override ?? builtin[name]);
    }

    return resolved;
  }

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

  function present(list: readonly InstanceView[]) {
    const patches: Record<string, InstancePatch> = {};
    let backdrop: BackdropState = { mounted: false, open: false };
    let inert = false;

    for (const plugin of plugins) {
      const result = plugin.present?.(list);

      if (!result) {
        continue;
      }

      applyPresent(result, patches, (nextBackdrop, nextInert) => {
        if (nextBackdrop.mounted !== undefined) {
          backdrop = { ...backdrop, mounted: nextBackdrop.mounted };
        }

        if (nextBackdrop.open !== undefined) {
          backdrop = { ...backdrop, open: nextBackdrop.open };
        }

        if (nextInert !== undefined) {
          inert = nextInert;
        }
      });
    }

    return { patches, backdrop, inert };
  }

  function compute(): EnvironmentState {
    const list = views();
    const { patches, backdrop, inert } = present(list);

    return {
      backdrop,
      inert,
      instances: list.map((view) => {
        const internal = instances.find((instance) => instance.id === view.id);

        return {
          ...view,
          restore: internal?.restore,
          anchor: internal?.anchor,
          presentation: patches[view.id] ?? {},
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

  function requestClose(id: string, result?: unknown) {
    const instance = instances.find((item) => item.id === id);

    if (!instance?.open) {
      return false;
    }

    instance.open = false;
    instance.settle(result);
    timeouts.set(
      id,
      setTimeout(() => remove(id), exitMs),
    );
    notify();

    return true;
  }

  function askPlugins(
    read: (plugin: CuePlugin, list: readonly InstanceView[]) => string | undefined,
  ) {
    const list = views();

    for (const plugin of plugins) {
      const id = read(plugin, list);

      if (id !== undefined && requestClose(id)) {
        return true;
      }
    }

    return false;
  }

  const handles = new Map<string, OverlayHandle<object, unknown>>();

  function define<P extends object = {}, R = undefined>(definition: {
    name: string;
    kind: OverlayKind;
    backdrop: boolean;
  }): OverlayHandle<P, R> {
    const existing = definitions.find((item) => item.name === definition.name);

    if (existing) {
      existing.kind = definition.kind;
      existing.backdrop = definition.backdrop;
      return handles.get(definition.name) as OverlayHandle<P, R>;
    }

    definitions.push(definition);

    function open(...args: OpenArgs<P>): Pending<R> {
      const props = args[0];
      const extras = args[1];
      const id = String(++nextId);
      let resolveResult: (result: R | undefined) => void = () => {};
      const promise = new Promise<R | undefined>((resolve) => {
        resolveResult = resolve;
      }) as Pending<R>;
      let settled = false;

      function settle(result: unknown) {
        if (settled) {
          return;
        }

        settled = true;
        resolveResult(result as R | undefined);
      }

      promise.close = (result) => {
        requestClose(id, result);
      };

      instances = [
        ...instances,
        {
          id,
          name: definition.name,
          kind: definition.kind,
          payload: props ?? {},
          open: true,
          restore: extras?.restore ?? null,
          anchor: extras?.anchor ?? extras?.restore ?? null,
          backdrop: definition.backdrop,
          settle,
        },
      ];
      notify();

      return promise;
    }

    function closeAll(result?: R) {
      for (const instance of instances) {
        if (instance.name === definition.name) {
          requestClose(instance.id, result);
        }
      }
    }

    const handle = {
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
      actions: ["open", "close"],
      instances: instances
        .filter((instance) => instance.name === definition.name)
        .map((instance) => ({ id: instance.id, open: instance.open })),
    }));
  }

  function reset() {
    for (const timeout of timeouts.values()) {
      clearTimeout(timeout);
    }

    timeouts.clear();

    for (const instance of instances) {
      instance.settle(undefined);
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

  function close(id: string, result?: unknown) {
    requestClose(id, result);
  }

  function closeStack(sourceId?: string, result?: unknown) {
    for (const instance of [...instances]) {
      if (!instance.open) {
        continue;
      }

      requestClose(instance.id, instance.id === sourceId ? result : undefined);
    }
  }

  return {
    define,
    getState,
    subscribe,
    catalog,
    reset,
    claim,
    release,
    getOwner,
    close,
    closeStack,
    escape: () => askPlugins((plugin, list) => plugin.escape?.(list)),
    backdropPress: () => askPlugins((plugin, list) => plugin.backdropPress?.(list)),
    outside: (instanceId: string) =>
      askPlugins((plugin, list) => plugin.outsidePress?.(list, instanceId)),
  };
}

function applyPresent(
  result: PluginPresent,
  patches: Record<string, InstancePatch>,
  assign: (backdrop: { mounted?: boolean; open?: boolean }, inert: boolean | undefined) => void,
) {
  assign(result.backdrop ?? {}, result.inert);

  for (const [id, patch] of Object.entries(result.instances ?? {})) {
    const current = patches[id] ?? {};

    patches[id] = {
      style: { ...current.style, ...patch.style },
      data: { ...current.data, ...patch.data },
      trapFocus: patch.trapFocus ?? current.trapFocus,
    };
  }
}
