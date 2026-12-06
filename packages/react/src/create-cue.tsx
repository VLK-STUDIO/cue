"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { createEnvironment, type EnvironmentOptions, type InstanceState } from "@vlkoss/cue-core";
import type { OpenArgs, OverlayHandle, OverlayKind, Pending } from "@vlkoss/cue-core";
import { focusFirst, trapTab } from "./focus.js";

export type OverlayContext<R = undefined> = {
  /** Whether this instance is open. It stays mounted while it exits. */
  open: boolean;
  /** Close this instance and resolve its `open` promise. */
  close: (result?: R) => void;
  /** Close every open instance. This instance resolves with `result`. The others resolve `undefined`. */
  closeStack: (result?: R) => void;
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
  /** Modal instances contribute the shared backdrop unless this is false. */
  backdrop?: boolean;
};

export function createCue(options: EnvironmentOptions = {}) {
  const environment = createEnvironment(options);
  const renderers = new Map<string, OverlayRenderer<never, unknown>>();

  function define<P extends object, R>(
    kind: OverlayKind,
    name: string,
    render: OverlayRenderer<P, R>,
    definition?: DefineOptions,
  ): OverlayHandle<P, R> {
    const backdrop = definition?.backdrop ?? kind === "modal";
    const handle = environment.define<P, R>({ name, kind, backdrop });
    renderers.set(name, render as OverlayRenderer<never, unknown>);

    function open(...args: OpenArgs<P>): Pending<R> {
      const props = args[0];
      const extras = args[1];
      const active = typeof document === "undefined" ? null : document.activeElement;
      const anchor = extras?.anchor ?? active;

      return handle.open(props as P, {
        restore: extras?.restore ?? active,
        anchor,
      });
    }

    return {
      name: handle.name,
      kind: handle.kind,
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
    const restores = useRef(new Map<string, unknown>());
    const seenOpen = useRef(new Set<string>());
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
      const live = new Set(state.instances.map((instance) => instance.id));

      for (const instance of state.instances) {
        restores.current.set(instance.id, instance.restore);
      }

      for (const [id, target] of restores.current) {
        if (live.has(id)) {
          continue;
        }

        restores.current.delete(id);

        if (target instanceof HTMLElement && document.contains(target)) {
          target.focus();
        }
      }

      const newest = state.instances.find(
        (instance) =>
          instance.open && instance.presentation.trapFocus && !seenOpen.current.has(instance.id),
      );
      seenOpen.current = new Set(
        state.instances.filter((instance) => instance.open).map((instance) => instance.id),
      );

      if (!newest) {
        return;
      }

      const frame = document.querySelector(`[data-cue-id="${CSS.escape(newest.id)}"]`);

      if (frame instanceof HTMLElement) {
        focusFirst(frame);
      }
    }, [state]);

    useEffect(() => {
      if (!active) {
        return;
      }

      function onKeyDown(event: KeyboardEvent) {
        if (event.key === "Escape" && environment.escape()) {
          event.preventDefault();
          return;
        }

        const trap = [...state.instances]
          .reverse()
          .find((instance) => instance.open && instance.presentation.trapFocus);

        if (!trap) {
          return;
        }

        const frame = document.querySelector(`[data-cue-id="${CSS.escape(trap.id)}"]`);

        if (frame instanceof HTMLElement) {
          trapTab(event, frame);
        }
      }

      function onPointerDown(event: PointerEvent) {
        const target = event.target;

        if (!(target instanceof Node)) {
          return;
        }

        if (target instanceof Element && target.closest("[data-cue-backdrop]")) {
          return;
        }

        const top = [...state.instances].reverse().find((instance) => instance.open);

        if (top?.kind !== "popover") {
          return;
        }

        const frame = document.querySelector(`[data-cue-id="${CSS.escape(top.id)}"]`);

        if (frame instanceof HTMLElement && frame.contains(target)) {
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
        <div data-cue-app="" inert={state.inert ? true : undefined}>
          {children}
        </div>
        {active && target
          ? createPortal(
              <div data-cue-root="">
                {state.backdrop.mounted ? (
                  <div
                    data-cue-backdrop=""
                    data-open={state.backdrop.open ? "" : undefined}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      environment.backdropPress();
                    }}
                  />
                ) : null}
                {state.instances.map((instance) => (
                  <Frame
                    key={instance.id}
                    instance={instance}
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

function Frame({
  instance,
  render,
  onClose,
  onCloseStack,
}: {
  instance: InstanceState;
  render?: OverlayRenderer<never, unknown>;
  onClose: (result?: unknown) => void;
  onCloseStack: (result?: unknown) => void;
}) {
  const data = instance.presentation.data ?? {};
  const anchorStyle = anchorPosition(instance);
  const nodeRef = useRef<HTMLDivElement>(null);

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
      data-top={data.top}
      data-depth={data.depth}
      role="dialog"
      aria-modal={instance.kind === "modal" ? true : undefined}
      tabIndex={-1}
      style={{ ...instance.presentation.style, ...anchorStyle }}
    >
      {render?.(instance.payload as never, {
        open: instance.open,
        close: onClose,
        closeStack: onCloseStack,
        depth: instance.depth,
        top: instance.top,
      })}
    </div>
  );
}

function anchorPosition(instance: InstanceState) {
  if (instance.kind !== "popover" || !(instance.anchor instanceof HTMLElement)) {
    return {};
  }

  const rect = instance.anchor.getBoundingClientRect();

  return {
    top: rect.bottom + 8,
    left: rect.left,
  };
}

function isDev() {
  const nodeProcess = (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process;
  return nodeProcess?.env?.NODE_ENV !== "production";
}
