"use client";

import {
  createElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  createEnvironment,
  type CloseReason,
  type DismissReason,
  type InputSchema,
  type InstanceState,
  type OverlayKind,
} from "@vlkoss/cue-core";
import type { OpenArgs, OverlayHandle, Pending } from "@vlkoss/cue-core";

type ActiveProvider = {
  document: Document;
  rank: number;
  top: () => InstanceState | undefined;
  root: HTMLElement;
  environment: ReturnType<typeof createEnvironment>;
};
const activeProviders = new Set<ActiveProvider>();
let nextRank = 0;
type KeyOwner = { provider: ActiveProvider; id: string; attempted: boolean };
const keyOwners = new WeakMap<KeyboardEvent, KeyOwner>();
let currentKey: KeyOwner | undefined;
const pointerOwners = new WeakMap<PointerEvent, ActiveProvider>();

function frontProvider(doc: Document) {
  return [...activeProviders]
    .filter((provider) => provider.document === doc && provider.top())
    .sort((a, b) => b.rank - a.rank)[0];
}

function updateLayers(doc: Document) {
  [...activeProviders]
    .filter((provider) => provider.document === doc)
    .sort((a, b) => a.rank - b.rank)
    .forEach((provider, index) => provider.root.style.setProperty("--cue-order", String(index)));
}

export type CueBackdropCloseOptions = {
  /** `last` closes the front overlay. `all` closes every open instance. Default `last`. */
  strategy?: "last" | "all";
};

export type CueBackdropProps = {
  /** Whether a contributing instance is still open. Stays mounted with `false` through the exit. */
  open: boolean;
  /** Close from the shared backdrop. */
  close: (options?: CueBackdropCloseOptions) => void;
};

export type CueBackdrop = ComponentType<CueBackdropProps>;

export type ScaleOptions = {
  /** How much each modal behind the front one shrinks. Default `0.04`. */
  step?: number;
  /** How many pixels each modal behind the front one shifts up. Default `16`. */
  shift?: number;
  /** How much opacity each step back loses. Default `0.2`. `0` keeps every modal fully opaque. */
  fade?: number;
};

export type CueOptions = {
  /** Milliseconds an instance stays mounted after it starts closing. Default `260`. */
  exitMs?: number;
  /** Shrink, shift, and fade modals behind the front one. `false` leaves every modal full size and fully opaque. */
  scale?: false | ScaleOptions;
  /** Shared backdrop. A modal uses this unless its definition passes one of its own. */
  backdrop?: CueBackdrop;
};

export type OverlayContext<R = undefined> = {
  /** Whether this instance is open. It stays mounted while it exits. */
  open: boolean;
  /** Close this instance and resolve its `open` promise. */
  close: (result?: R, reason?: DismissReason) => void;
  /** Close every open instance. This instance resolves with `result`. The others resolve `undefined`. */
  closeStack: (result?: R) => void;
  /** Report a dialog's open state. `false` closes this instance. */
  onOpenChange: (isOpen: boolean) => void;
  /** 0 is the front modal. Absent for dialogs, popovers, and exiting modals. */
  depth?: number;
  /** Whether this instance is the front of the stack. */
  top: boolean;
  /** Anchor passed to open, for a self-positioned popover. */
  anchor: unknown;
};

export type OverlayRenderer<P extends object = {}, R = undefined> = (
  props: P,
  context: OverlayContext<R>,
) => ReactNode;

export type ProviderProps = {
  children?: ReactNode;
  /** Element the stack portals into. Default `document.body`. */
  container?: Element | DocumentFragment;
};

type HotModule = { dispose(callback: () => void): void };

type DefineOptions<P extends object> = {
  /** Modal instances contribute the shared backdrop unless this is `false` or another component. */
  backdrop?: CueBackdrop | false;
  description?: string;
  inputSchema?: InputSchema<P>;
  onDismiss?: (reason: DismissReason, payload: P) => boolean | void;
  /** Let the rendered popover position itself. */
  position?: "manual";
  /** Let the rendered overlay handle Escape. */
  escape?: "manual";
  /** Dispose this definition when its module is replaced by a hot update. */
  hot?: HotModule;
  /** With hot, identify repeat evaluations of the same source by import.meta.url. */
  moduleUrl?: string;
};

export function createCue(options: CueOptions = {}) {
  const environment = createEnvironment({ exitMs: options.exitMs });
  const hotDefinitions = new Map<
    string,
    {
      source: string;
      handle: { kind: OverlayKind };
      owners: Set<HotModule>;
      dispose: () => void;
    }
  >();
  const disposals = new WeakMap<HotModule, Set<() => void>>();

  function onDispose(hot: HotModule, dispose: () => void) {
    let callbacks = disposals.get(hot);
    if (!callbacks) {
      const group = new Set<() => void>();
      disposals.set(hot, group);
      hot.dispose(() => {
        disposals.delete(hot);
        for (const callback of group) callback();
        group.clear();
      });
      callbacks = group;
    }
    callbacks.add(dispose);
  }

  const renderers = new Map<string, OverlayRenderer<never, unknown>>();
  const backdrops = new Map<string, CueBackdrop>();
  const manualPositions = new Set<string>();
  const manualEscape = new Set<string>();
  const ranks = new Map<string, number>();
  environment.subscribe(() => {
    const current = environment.getState().instances.filter((instance) => instance.open);
    for (const instance of current) if (!ranks.has(instance.id)) ranks.set(instance.id, ++nextRank);
    for (const id of ranks.keys())
      if (!current.some((instance) => instance.id === id)) ranks.delete(id);
  });
  const scale = options.scale === false ? false : (options.scale ?? {});

  function define<P extends object, R, K extends OverlayKind>(
    kind: K,
    name: string,
    render: OverlayRenderer<P, R>,
    definition?: DefineOptions<P>,
  ): OverlayHandle<P, R> & { kind: K } {
    const hot = definition?.hot;
    const source = hot && definition.moduleUrl?.split(/[?#]/, 1)[0];
    const existing = hotDefinitions.get(name);
    if (
      hot &&
      source &&
      existing?.source === source &&
      existing.handle.kind === kind &&
      !existing.owners.has(hot)
    ) {
      existing.owners.add(hot);
      onDispose(hot, existing.dispose);
      return existing.handle as OverlayHandle<P, R> & { kind: K };
    }
    const backdrop = definition?.backdrop;
    const contributes = backdrop === false ? false : backdrop != null || kind === "modal";
    const handle = environment.define<P, R>({
      name,
      kind,
      backdrop: contributes,
      description: definition?.description,
      inputSchema: definition?.inputSchema,
      onDismiss: definition?.onDismiss,
    });
    renderers.set(name, render as OverlayRenderer<never, unknown>);
    if (definition?.position === "manual") manualPositions.add(name);
    if (definition?.escape === "manual") manualEscape.add(name);

    if (backdrop != null && backdrop !== false) {
      backdrops.set(name, backdrop);
    } else {
      backdrops.delete(name);
    }

    function dispose() {
      if (!environment.disposeDefinition(name, handle)) return;
      const registration = hotDefinitions.get(name);
      if (registration) {
        for (const owner of registration.owners) disposals.get(owner)?.delete(dispose);
        hotDefinitions.delete(name);
      }
      renderers.delete(name);
      backdrops.delete(name);
      manualPositions.delete(name);
      manualEscape.delete(name);
    }

    function open(...args: OpenArgs<P>): Pending<R> {
      const props = args[0];
      const extras = args[1];
      const active = typeof document === "undefined" ? null : document.activeElement;
      const anchor = extras?.anchor ?? (kind === "popover" ? active : undefined);

      return handle.open(props as P, { ...extras, ...(anchor == null ? {} : { anchor }) });
    }

    const overlay = {
      name: handle.name,
      get kind() {
        return handle.kind as K;
      },
      open,
      closeAll: handle.closeAll,
    };
    if (hot) {
      if (source)
        hotDefinitions.set(name, { source, handle: overlay, owners: new Set([hot]), dispose });
      onDispose(hot, dispose);
    }
    return overlay;
  }

  function Provider({ children, container }: ProviderProps) {
    const [id] = useState(() => Symbol("cue"));
    const rootRef = useRef<HTMLDivElement>(null);
    const outletOwner = useSyncExternalStore(
      environment.subscribe,
      environment.getOwner,
      () => null,
    );
    const state = useSyncExternalStore(
      environment.subscribe,
      environment.getState,
      environment.getState,
    );
    const active = outletOwner === id;

    useLayoutEffect(() => {
      const won = environment.claim(id) === id;

      if (!won && isDev()) {
        console.warn(
          "Cue: Provider is already mounted for this environment. This copy will not render overlays.",
        );
      }

      return () => {
        environment.release(id);
      };
    }, [id]);

    useEffect(() => {
      if (!active) {
        return;
      }

      const root = rootRef.current;
      if (!root) return;
      const doc = root.ownerDocument;
      const top = () =>
        [...environment.getState().instances].reverse().find((instance) => instance.open);
      const provider: ActiveProvider = { document: doc, rank: 0, top, root, environment };
      activeProviders.add(provider);
      function updateRank() {
        provider.rank = Math.max(0, ...ranks.values());
        updateLayers(doc);
      }
      updateRank();
      const unsubscribe = environment.subscribe(updateRank);
      function captureKeyDown(event: KeyboardEvent) {
        if (event.key !== "Escape" || keyOwners.has(event)) return;
        const owner = frontProvider(provider.document);
        const instance = owner?.top();
        if (owner && instance) {
          const captured = { provider: owner, id: instance.id, attempted: false };
          keyOwners.set(event, captured);
          currentKey = captured;
          queueMicrotask(() => {
            if (currentKey === captured) currentKey = undefined;
          });
        }
      }
      function onKeyDown(event: KeyboardEvent) {
        const captured = keyOwners.get(event);
        if (captured?.provider === provider && manualEscape.has(top()?.name ?? "")) return;
        if (captured?.provider === provider && captured.attempted) {
          event.preventDefault();
          return;
        }
        if (
          !event.defaultPrevented &&
          captured?.provider === provider &&
          top()?.id === captured.id &&
          environment.escape()
        ) {
          event.preventDefault();
        }
      }
      let suppressClick = false;
      let clearClickTimer: ReturnType<typeof setTimeout> | undefined;
      function clearClick() {
        suppressClick = false;
      }
      function onPointerUp() {
        if (suppressClick) clearClickTimer = setTimeout(clearClick, 0);
      }
      function onClick(event: MouseEvent) {
        if (!suppressClick) return;
        suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }

      function onPointerDown(event: PointerEvent) {
        let owner = pointerOwners.get(event);
        if (!owner) {
          owner = frontProvider(provider.document);
          if (owner) pointerOwners.set(event, owner);
        }
        if (owner !== provider) return;
        suppressClick = false;
        const target = event.target;

        if (!(target instanceof Node)) {
          return;
        }

        const top = [...environment.getState().instances]
          .reverse()
          .find((instance) => instance.open);

        if (top?.kind !== "popover" || manualPositions.has(top.name)) {
          return;
        }

        const frame = rootRef.current?.querySelector(`[data-cue-id="${CSS.escape(top.id)}"]`);
        const backdrop = target instanceof Element ? target.closest("[data-cue-backdrop]") : null;
        const onBackdrop = backdrop != null && rootRef.current?.contains(backdrop);

        if (!onBackdrop && frame instanceof HTMLElement && frame.contains(target)) {
          return;
        }

        environment.outside(top.id);
        suppressClick = true;
        event.preventDefault();
        event.stopPropagation();
      }

      doc.addEventListener("keydown", captureKeyDown, true);
      doc.addEventListener("keydown", onKeyDown);
      doc.addEventListener("pointerdown", onPointerDown, true);
      doc.addEventListener("pointerup", onPointerUp, true);
      doc.addEventListener("pointercancel", clearClick, true);
      doc.addEventListener("click", onClick, true);

      return () => {
        unsubscribe();
        activeProviders.delete(provider);
        updateLayers(doc);
        doc.removeEventListener("keydown", captureKeyDown, true);
        doc.removeEventListener("keydown", onKeyDown);
        doc.removeEventListener("pointerdown", onPointerDown, true);
        doc.removeEventListener("pointerup", onPointerUp, true);
        doc.removeEventListener("pointercancel", clearClick, true);
        doc.removeEventListener("click", onClick, true);
        clearTimeout(clearClickTimer);
      };
    }, [active]);

    const target = container ?? (typeof document === "undefined" ? null : document.body);

    return (
      <>
        {children}
        {active && target
          ? createPortal(
              <div
                data-cue-root=""
                ref={rootRef}
                style={{ "--cue-exit-duration": `${options.exitMs ?? 260}ms` } as CSSProperties}
              >
                <BackdropView
                  stateBackdrop={state.backdrop}
                  source={state.instances.find(
                    (instance) => instance.id === state.backdrop.sourceId,
                  )}
                  custom={backdrops}
                  fallback={options.backdrop}
                  onClose={(strategy) => {
                    if (strategy === "all") {
                      environment.closeStack();
                      return;
                    }

                    environment.backdropPress();
                  }}
                />
                {state.instances.map((instance, index) => (
                  <Frame
                    key={instance.id}
                    instance={instance}
                    scale={scale}
                    manualPosition={manualPositions.has(instance.name)}
                    inactive={
                      !instance.open ||
                      state.instances
                        .slice(index + 1)
                        .some((item) => item.open && item.kind === "modal")
                    }
                    onClose={(result, reason) => {
                      if (
                        reason === "escape" &&
                        currentKey?.provider.environment === environment &&
                        currentKey.id === instance.id
                      )
                        currentKey.attempted = true;
                      environment.close(instance.id, result, reason);
                    }}
                    onCloseStack={(result) => environment.closeStack(instance.id, result)}
                    render={renderers.get(instance.name)}
                  />
                ))}
              </div>,
              target,
            )
          : null}
      </>
    );
  }

  return {
    modal<P extends object = {}, R = undefined>(
      name: string,
      render: OverlayRenderer<P, R>,
      definition?: DefineOptions<P>,
    ) {
      return define("modal", name, render, definition);
    },
    dialog<P extends object = {}, R = undefined>(
      name: string,
      render: OverlayRenderer<P, R>,
      definition?: DefineOptions<P>,
    ) {
      return define("dialog", name, render, definition);
    },
    popover<P extends object = {}, R = undefined>(
      name: string,
      render: OverlayRenderer<P, R>,
      definition?: DefineOptions<P>,
    ) {
      return define("popover", name, render, definition);
    },
    catalog: () => environment.catalog(),
    invoke(name: string, payload: unknown, extras?: OpenArgs<object>[1]) {
      const kind = environment.catalog().find((entry) => entry.name === name)?.kind;
      const active = typeof document === "undefined" ? null : document.activeElement;
      const anchor = extras?.anchor ?? (kind === "popover" ? active : undefined);
      return environment.invoke(name, payload, {
        ...extras,
        ...(anchor == null ? {} : { anchor }),
      });
    },
    Provider,
  };
}

function BackdropView({
  stateBackdrop,
  source,
  custom,
  fallback,
  onClose,
}: {
  stateBackdrop: { mounted: boolean; open: boolean };
  source?: InstanceState;
  custom: Map<string, CueBackdrop>;
  fallback?: CueBackdrop;
  onClose: (strategy: "last" | "all") => void;
}) {
  if (!stateBackdrop.mounted) {
    return null;
  }

  const backdrop = (source ? custom.get(source.name) : undefined) ?? fallback ?? DefaultBackdrop;

  return createElement(backdrop, {
    open: stateBackdrop.open,
    close: (closeOptions) => onClose(closeOptions?.strategy === "all" ? "all" : "last"),
  });
}

function DefaultBackdrop({ open, close }: CueBackdropProps) {
  return (
    <div
      data-cue-backdrop=""
      data-open={open ? "" : undefined}
      onPointerDown={(event) => {
        event.preventDefault();
        close({ strategy: "last" });
      }}
    />
  );
}

function Frame({
  instance,
  scale,
  manualPosition,
  inactive,
  render,
  onClose,
  onCloseStack,
}: {
  instance: InstanceState;
  scale: false | ScaleOptions;
  manualPosition: boolean;
  inactive: boolean;
  render?: OverlayRenderer<never, unknown>;
  onClose: (result?: unknown, reason?: CloseReason) => void;
  onCloseStack: (result?: unknown) => void;
}) {
  const nodeRef = useRef<HTMLDivElement>(null);
  const anchorStyle = useAnchorPosition(instance.anchor, manualPosition ? "dialog" : instance.kind);
  useLayoutEffect(() => {
    nodeRef.current?.toggleAttribute("inert", inactive);
  }, [inactive]);

  useLayoutEffect(() => {
    const node = nodeRef.current;

    if (!node) {
      return;
    }

    if (!instance.open) {
      node.removeAttribute("data-open");
      return;
    }

    // Paint the closed pose first. The same rules then run backward when data-open lands.
    node.removeAttribute("data-open");
    void node.getBoundingClientRect();

    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        node.setAttribute("data-open", "");
      });
    });

    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [instance.id, instance.open]);

  return (
    <div
      ref={nodeRef}
      data-cue-frame=""
      data-cue-id={instance.id}
      data-kind={instance.kind}
      data-position={manualPosition ? "manual" : undefined}
      data-top={instance.top ? "" : undefined}
      data-depth={instance.depth}
      style={{ ...scaleVars(instance.depth, scale), ...anchorStyle }}
    >
      {render?.(instance.payload as never, {
        open: instance.open,
        close: onClose,
        closeStack: onCloseStack,
        onOpenChange(isOpen) {
          if (!isOpen) {
            onClose();
          }
        },
        depth: instance.depth,
        top: instance.top,
        anchor: instance.anchor,
      })}
    </div>
  );
}

function useAnchorPosition(anchor: unknown, kind: OverlayKind) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (kind !== "popover" || !(anchor instanceof HTMLElement)) {
      return;
    }

    const element = anchor;

    // The anchor's box is only known after layout. Scroll and resize call the same update.
    function place() {
      const rect = element.getBoundingClientRect();
      setPosition({ top: rect.bottom + 8, left: rect.left });
    }

    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);

    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [anchor, kind]);

  return position ?? {};
}

function scaleVars(depth: number | undefined, scale: false | ScaleOptions): CSSProperties {
  if (scale === false || depth === undefined) {
    return {};
  }

  const step = scale.step ?? 0.04;
  const shift = scale.shift ?? 16;
  const fade = scale.fade ?? 0.2;

  return {
    "--cue-opacity": String(Number(Math.max(0, Math.min(1, 1 - depth * fade)).toFixed(4))),
    "--cue-scale": String(Math.max(0.05, 1 - depth * step)),
    "--cue-shift": `${-depth * shift}px`,
  } as CSSProperties;
}

function isDev() {
  const nodeProcess = (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process;
  return nodeProcess?.env?.NODE_ENV !== "production";
}
