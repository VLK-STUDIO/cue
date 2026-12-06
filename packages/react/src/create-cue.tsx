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
import { createEnvironment, type InstanceState, type OverlayKind } from "@vlkoss/cue-core";
import type { OpenArgs, OverlayHandle, Pending } from "@vlkoss/cue-core";

export type CueBackdropCloseOptions = {
  /** `last` closes the front modal. `all` closes every open instance. Default `last`. */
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
  /** Milliseconds an instance stays mounted after it starts closing. Default `200`. */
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
  close: (result?: R) => void;
  /** Close every open instance. This instance resolves with `result`. The others resolve `undefined`. */
  closeStack: (result?: R) => void;
  /** Report a dialog's open state. `false` closes this instance. */
  onOpenChange: (isOpen: boolean) => void;
  /** 0 is the front modal. Absent for dialogs, popovers, and exiting modals. */
  depth?: number;
  /** Whether this instance is the front of the stack. */
  top: boolean;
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

type DefineOptions = {
  /** Modal instances contribute the shared backdrop unless this is `false` or another component. */
  backdrop?: CueBackdrop | false;
};

export function createCue(options: CueOptions = {}) {
  const environment = createEnvironment({ exitMs: options.exitMs });
  const renderers = new Map<string, OverlayRenderer<never, unknown>>();
  const backdrops = new Map<string, CueBackdrop>();
  const scale = options.scale === false ? false : (options.scale ?? {});

  function define<P extends object, R, K extends OverlayKind>(
    kind: K,
    name: string,
    render: OverlayRenderer<P, R>,
    definition?: DefineOptions,
  ): OverlayHandle<P, R> & { kind: K } {
    const backdrop = definition?.backdrop;
    const contributes = backdrop === false ? false : backdrop != null || kind === "modal";
    const handle = environment.define<P, R>({ name, kind, backdrop: contributes });
    renderers.set(name, render as OverlayRenderer<never, unknown>);

    if (backdrop != null && backdrop !== false) {
      backdrops.set(name, backdrop);
    } else {
      backdrops.delete(name);
    }

    function open(...args: OpenArgs<P>): Pending<R> {
      const props = args[0];
      const extras = args[1];
      const active = typeof document === "undefined" ? null : document.activeElement;
      const anchor = extras?.anchor ?? (kind === "popover" ? active : undefined);

      return handle.open(props as P, anchor == null ? undefined : { anchor });
    }

    return {
      name: handle.name,
      get kind() {
        return handle.kind as K;
      },
      open,
      closeAll: handle.closeAll,
    };
  }

  function Provider({ children, container }: ProviderProps) {
    const [id] = useState(() => Symbol("cue"));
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

      function onKeyDown(event: KeyboardEvent) {
        if (event.key === "Escape" && environment.escape()) {
          event.preventDefault();
        }
      }

      function onPointerDown(event: PointerEvent) {
        const target = event.target;

        if (!(target instanceof Node)) {
          return;
        }

        const top = [...environment.getState().instances]
          .reverse()
          .find((instance) => instance.open);

        if (top?.kind !== "popover") {
          return;
        }

        const frame = document.querySelector(`[data-cue-id="${CSS.escape(top.id)}"]`);
        const onBackdrop =
          target instanceof Element && target.closest("[data-cue-backdrop]") != null;

        if (!onBackdrop && frame instanceof HTMLElement && frame.contains(target)) {
          return;
        }

        if (!environment.outside(top.id)) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
      }

      document.addEventListener("keydown", onKeyDown);
      document.addEventListener("pointerdown", onPointerDown, true);

      return () => {
        document.removeEventListener("keydown", onKeyDown);
        document.removeEventListener("pointerdown", onPointerDown, true);
      };
    }, [active, state]);

    const target = container ?? (typeof document === "undefined" ? null : document.body);

    return (
      <>
        {children}
        {active && target
          ? createPortal(
              <div data-cue-root="">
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
                {state.instances.map((instance) => (
                  <Frame
                    key={instance.id}
                    instance={instance}
                    scale={scale}
                    onClose={(result) => environment.close(instance.id, result)}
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
      definition?: DefineOptions,
    ) {
      return define("modal", name, render, definition);
    },
    dialog<P extends object = {}, R = undefined>(
      name: string,
      render: OverlayRenderer<P, R>,
      definition?: DefineOptions,
    ) {
      return define("dialog", name, render, definition);
    },
    popover<P extends object = {}, R = undefined>(
      name: string,
      render: OverlayRenderer<P, R>,
      definition?: DefineOptions,
    ) {
      return define("popover", name, render, definition);
    },
    catalog: () => environment.catalog(),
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
  render,
  onClose,
  onCloseStack,
}: {
  instance: InstanceState;
  scale: false | ScaleOptions;
  render?: OverlayRenderer<never, unknown>;
  onClose: (result?: unknown) => void;
  onCloseStack: (result?: unknown) => void;
}) {
  const nodeRef = useRef<HTMLDivElement>(null);
  const anchorStyle = useAnchorPosition(instance.anchor, instance.kind);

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
    "--cue-opacity": String(Number(Math.max(0, 1 - depth * fade).toFixed(4))),
    "--cue-scale": String(1 - depth * step),
    "--cue-shift": `${-depth * shift}px`,
  } as CSSProperties;
}

function isDev() {
  const nodeProcess = (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process;
  return nodeProcess?.env?.NODE_ENV !== "production";
}
