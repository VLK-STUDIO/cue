export type OverlayKind = "modal" | "dialog" | "popover";

export type OpenExtras = {
  /** Element a popover anchors to. */
  anchor?: unknown;
};

type RequiredProps<P> = {} extends P
  ? [props?: P, extras?: OpenExtras]
  : [props: P, extras?: OpenExtras];

export type OpenArgs<P> = RequiredProps<P>;

export type Pending<R> = Promise<R | undefined> & {
  close: (result?: R) => void;
};

export type OverlayHandle<P extends object = {}, R = undefined> = {
  name: string;
  kind: OverlayKind;
  open: (...args: OpenArgs<P>) => Pending<R>;
  closeAll: (result?: R) => void;
};

export type InstanceView = {
  id: string;
  name: string;
  kind: OverlayKind;
  open: boolean;
  payload: unknown;
  /** 0 is the front modal. Absent when this instance is not an open modal. */
  depth?: number;
  top: boolean;
  /** Whether this instance contributes the shared backdrop. */
  backdrop: boolean;
};

export type BackdropState = {
  mounted: boolean;
  open: boolean;
  /** Instance whose definition supplies the backdrop. Absent when nothing contributes. */
  sourceId?: string;
};

export type InstanceState = InstanceView & {
  anchor: unknown;
};

export type EnvironmentState = {
  instances: InstanceState[];
  backdrop: BackdropState;
};

export type CatalogEntry = {
  name: string;
  kind: OverlayKind;
  actions: ["open", "closeAll"];
  instances: { id: string; open: boolean }[];
};

export type EnvironmentOptions = {
  /** Milliseconds an instance stays mounted after it starts closing. Default 200. */
  exitMs?: number;
};

export type DefineInput = {
  name: string;
  kind: OverlayKind;
  backdrop: boolean;
};
