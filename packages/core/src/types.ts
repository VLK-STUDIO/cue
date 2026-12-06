export type OverlayKind = "modal" | "dialog" | "popover";

export type OpenExtras = {
  /** Element to focus after this instance is removed. */
  restore?: unknown;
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

export type InstancePatch = {
  style?: Record<string, string>;
  data?: Record<string, string>;
  trapFocus?: boolean;
};

export type PluginPresent = {
  instances?: Record<string, InstancePatch>;
  backdrop?: { mounted?: boolean; open?: boolean };
  inert?: boolean;
};

export type CuePlugin = {
  name: string;
  present?: (instances: readonly InstanceView[]) => PluginPresent;
  /** Return the instance id Escape should close. */
  escape?: (instances: readonly InstanceView[]) => string | undefined;
  /** Return the instance id a backdrop press should close. */
  backdropPress?: (instances: readonly InstanceView[]) => string | undefined;
  /** Return the instance id an outside press should close. */
  outsidePress?: (instances: readonly InstanceView[], instanceId: string) => string | undefined;
};

export type BackdropState = {
  mounted: boolean;
  open: boolean;
};

export type InstanceState = InstanceView & {
  restore: unknown;
  anchor: unknown;
  presentation: InstancePatch;
};

export type EnvironmentState = {
  instances: InstanceState[];
  backdrop: BackdropState;
  inert: boolean;
};

export type CatalogEntry = {
  name: string;
  kind: OverlayKind;
  actions: ["open", "close"];
  instances: { id: string; open: boolean }[];
};

export type PluginName = "stack" | "backdrop" | "scale" | "dismiss" | "focus";

export type EnvironmentOptions = {
  /** Milliseconds an instance stays mounted after it starts closing. Default 200. */
  exitMs?: number;
} & Partial<Record<PluginName, CuePlugin | false>>;
