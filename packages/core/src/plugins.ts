import type { CuePlugin, InstanceView } from "./types.js";

export const stackPlugin: CuePlugin = {
  name: "stack",
  present(instances) {
    const patches: Record<string, { data: Record<string, string> }> = {};

    for (const instance of instances) {
      const data: Record<string, string> = {};

      if (instance.depth !== undefined) {
        data.depth = String(instance.depth);
      }

      if (instance.top) {
        data.top = "";
      }

      patches[instance.id] = { data };
    }

    return { instances: patches };
  },
};

export const backdropPlugin: CuePlugin = {
  name: "backdrop",
  present(instances) {
    const providers = instances.filter((instance) => instance.backdrop);

    return {
      backdrop: {
        mounted: providers.length > 0,
        open: providers.some((instance) => instance.open),
      },
    };
  },
};

export function scaleStack(options?: { step?: number; shift?: number }): CuePlugin {
  const step = options?.step ?? 0.04;
  const shift = options?.shift ?? 16;

  return {
    name: "scale",
    present(instances) {
      const patches: Record<string, { style: Record<string, string> }> = {};

      for (const instance of instances) {
        if (instance.depth === undefined) {
          continue;
        }

        patches[instance.id] = {
          style: {
            "--cue-scale": String(1 - instance.depth * step),
            "--cue-shift": `${-instance.depth * shift}px`,
          },
        };
      }

      return { instances: patches };
    },
  };
}

export const scalePlugin = scaleStack();

function topOpen(instances: readonly InstanceView[]) {
  for (let index = instances.length - 1; index >= 0; index -= 1) {
    const instance = instances[index];

    if (instance?.open) {
      return instance;
    }
  }

  return undefined;
}

export const dismissPlugin: CuePlugin = {
  name: "dismiss",
  escape(instances) {
    return topOpen(instances)?.id;
  },
  backdropPress(instances) {
    for (let index = instances.length - 1; index >= 0; index -= 1) {
      const instance = instances[index];

      if (instance?.open && instance.kind === "modal") {
        return instance.id;
      }
    }

    return undefined;
  },
  outsidePress(instances, instanceId) {
    const instance = instances.find((item) => item.id === instanceId);

    if (instance?.open && instance.kind === "popover") {
      return instance.id;
    }

    return undefined;
  },
};

export const focusPlugin: CuePlugin = {
  name: "focus",
  present(instances) {
    const top = topOpen(instances);
    const modalOpen = instances.some((instance) => instance.open && instance.kind === "modal");
    const trapId = top?.kind === "modal" ? top.id : undefined;

    return {
      inert: modalOpen,
      instances: trapId ? { [trapId]: { trapFocus: true } } : {},
    };
  },
};
