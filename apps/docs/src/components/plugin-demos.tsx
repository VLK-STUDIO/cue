"use client";

import { useState } from "react";
import { createCue, scaleStack, type CuePlugin } from "@vlkoss/cue";
import { cue } from "./cue";
import { Sheet } from "./overlays";

const depthLayer = cue.modal<{ level: number }>("plugin-depth", (props, ctx) => (
  <Sheet title={`Depth ${ctx.depth}`} onClose={() => ctx.close()}>
    <p>0 is the front modal. Open another and this number goes up.</p>
    <div className="cue-actions">
      <button type="button" onClick={() => depthLayer.open({ level: props.level + 1 })}>
        Open another
      </button>
    </div>
  </Sheet>
));

const covered = cue.modal("plugin-covered", (_props, ctx) => (
  <Sheet title="Modal" onClose={() => ctx.close()}>
    <p>The dim stays when the popover opens. The popover does not add one of its own.</p>
    <div className="cue-actions">
      <button
        type="button"
        onClick={(event) => menu.open(undefined, { anchor: event.currentTarget })}
      >
        Open popover
      </button>
    </div>
  </Sheet>
));

const menu = cue.popover("plugin-menu", (_props, ctx) => (
  <>
    <button type="button" onClick={() => ctx.close()}>
      Close popover
    </button>
  </>
));

const lonePopover = cue.popover("plugin-lone", (_props, ctx) => (
  <>
    <button type="button" onClick={() => ctx.close()}>
      Close
    </button>
  </>
));

const steepCue = createCue({ scale: scaleStack({ step: 0.08, shift: 28 }) });
const flatCue = createCue({ scale: false });

function scaledPair(environment: ReturnType<typeof createCue>, name: string) {
  const back = environment.modal(`${name}-back`, (_props, ctx) => (
    <Sheet title="Behind" onClose={() => ctx.close()}>
      <p>This card is under the next one.</p>
      <div className="cue-actions">
        <button type="button" onClick={() => front.open()}>
          Open front
        </button>
      </div>
    </Sheet>
  ));
  const front = environment.modal(`${name}-front`, (_props, ctx) => (
    <Sheet title="Front" onClose={() => ctx.close()}>
      <p>Look at the card behind this one.</p>
    </Sheet>
  ));

  return back;
}

const steepBack = scaledPair(steepCue, "steep");
const flatBack = scaledPair(flatCue, "flat");

const stickyCue = createCue({
  dismiss: {
    name: "dismiss",
    escape(instances) {
      return [...instances].reverse().find((instance) => instance.open)?.id;
    },
    backdropPress() {
      return undefined;
    },
    outsidePress(instances, instanceId) {
      const instance = instances.find((item) => item.id === instanceId);

      if (instance?.open && instance.kind === "popover") return instance.id;

      return undefined;
    },
  },
});

const stickyModal = stickyCue.modal("plugin-sticky", (_props, ctx) => (
  <Sheet title="Dim does not close this" onClose={() => ctx.close()}>
    <p>Click the dim. The modal stays. Escape still closes it.</p>
  </Sheet>
));

const looseCue = createCue({
  focus: {
    name: "focus",
    present(instances) {
      const front = [...instances]
        .reverse()
        .find((instance) => instance.open && instance.kind === "modal");

      if (!front) return { inert: false };

      return {
        inert: false,
        instances: { [front.id]: { trapFocus: true } },
      };
    },
  },
});

const looseModal = looseCue.modal("plugin-loose", (_props, ctx) => (
  <Sheet title="Focus stays here" onClose={() => ctx.close()}>
    <p>Tab stays in this modal. The button outside it still counts clicks.</p>
  </Sheet>
));

const trapped = cue.modal("plugin-trapped", (_props, ctx) => (
  <Sheet title="The page is inert" onClose={() => ctx.close()}>
    <p>Close this, then the click counter next to the button works again.</p>
  </Sheet>
));

export function StackPluginDemo() {
  return (
    <button
      type="button"
      className="om-button om-button-primary"
      onClick={() => depthLayer.open({ level: 1 })}
    >
      Open a stack
    </button>
  );
}

export function BackdropPluginDemo() {
  return (
    <div className="om-actions">
      <button
        type="button"
        className="om-button"
        onClick={(event) => lonePopover.open(undefined, { anchor: event.currentTarget })}
      >
        Popover only
      </button>
      <button type="button" className="om-button om-button-primary" onClick={() => covered.open()}>
        Modal, then popover
      </button>
    </div>
  );
}

export function ScalePluginDemo() {
  return (
    <div className="om-actions">
      <steepCue.Provider>
        <button type="button" className="om-button om-button-primary" onClick={() => steepBack.open()}>
          Steep
        </button>
      </steepCue.Provider>
      <flatCue.Provider>
        <button type="button" className="om-button" onClick={() => flatBack.open()}>
          Flat
        </button>
      </flatCue.Provider>
    </div>
  );
}

export function DismissPluginDemo() {
  return (
    <div className="om-actions">
      <button type="button" className="om-button om-button-primary" onClick={() => trapped.open()}>
        Escape or the dim closes it
      </button>
      <stickyCue.Provider>
        <button type="button" className="om-button" onClick={() => stickyModal.open()}>
          Dim does nothing
        </button>
      </stickyCue.Provider>
    </div>
  );
}

export function FocusPluginDemo() {
  const [locked, setLocked] = useState(0);
  const [free, setFree] = useState(0);

  return (
    <div className="om-actions">
      <button type="button" className="om-button om-button-primary" onClick={() => trapped.open()}>
        Inert page
      </button>
      <button type="button" className="om-button" onClick={() => setLocked((count) => count + 1)}>
        Clicks {locked}
      </button>
      <looseCue.Provider>
        <button type="button" className="om-button" onClick={() => looseModal.open()}>
          Trap only
        </button>
        <button type="button" className="om-button" onClick={() => setFree((count) => count + 1)}>
          Still clicks {free}
        </button>
      </looseCue.Provider>
    </div>
  );
}
