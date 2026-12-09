export type OverlayKind = "modal" | "dialog" | "popover";

/** Standard Schema-compatible runtime validation. */
export type InputSchema<Output = unknown> = {
  readonly "~standard": {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (
      value: unknown,
    ) =>
      | { readonly value: Output; readonly issues?: undefined }
      | { readonly issues: ReadonlyArray<{ readonly message: string }> }
      | Promise<
          | { readonly value: Output; readonly issues?: undefined }
          | { readonly issues: ReadonlyArray<{ readonly message: string }> }
        >;
  };
};

export type OpenExtras = {
  /** Element a popover anchors to. */
  anchor?: unknown;
  /** Close this opening when the signal aborts. */
  signal?: AbortSignal;
};

type RequiredProps<P> = {} extends P
  ? [props?: P, extras?: OpenExtras]
  : [props: P, extras?: OpenExtras];

export type OpenArgs<P> = RequiredProps<P>;

export type CloseReason =
  | "close"
  | "escape"
  | "backdrop"
  | "outside"
  | "abort"
  | "closeAll"
  | "closeStack"
  | "reset";
export type DismissReason = "escape" | "backdrop" | "outside";
export type CloseOutcome<R> = { value: R | undefined; reason: CloseReason };
export type Pending<R> = Promise<R | undefined> & {
  close: (result?: R) => void;
  outcome: Promise<CloseOutcome<R>>;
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
  description?: string;
  inputSchema?: InputSchema;
};

export type EnvironmentOptions = {
  /** Milliseconds an instance stays mounted after it starts closing. Default 260. */
  exitMs?: number;
};

export type DefineInput<P extends object = object> = {
  name: string;
  kind: OverlayKind;
  backdrop: boolean;
  description?: string;
  inputSchema?: InputSchema<P>;
  onDismiss?: (reason: DismissReason, payload: P) => boolean | void;
};
