"use client";

import { useState } from "react";
import { createCue } from "@vlkoss/cue";
import { Sheet } from "./overlays";
import {
  confirmDelete,
  menu,
  note,
  positionedHelp,
  protectedEditor,
  settings,
  shareProject,
  stackLayer,
} from "./overlays";

export function LandingStage() {
  const [result, setResult] = useState("Stack adds a level. Confirm writes the answer here.");

  return (
    <div className="om-stage">
      <div className="om-landing-actions">
        <button
          type="button"
          className="om-button om-button-primary"
          onClick={() => stackLayer.open({ level: 1 })}
        >
          Stack
        </button>
        <button
          type="button"
          className="om-button"
          onClick={() => {
            void confirmDelete.open({ organizationName: "VLK Studio" }).then((deleted) => {
              setResult(deleted ? "VLK Studio was deleted" : "VLK Studio was kept");
            });
          }}
        >
          Confirm
        </button>
        <button
          type="button"
          className="om-button"
          onClick={(event) => menu.open(undefined, { anchor: event.currentTarget })}
        >
          Popover
        </button>
        <button type="button" className="om-button" onClick={() => note.open()}>
          Dialog
        </button>
      </div>
      <p className="om-stage-result">{result}</p>
    </div>
  );
}

export function UiSdkDemo() {
  const [result, setResult] = useState("Nothing copied yet");

  return (
    <div className="om-actions">
      <button
        type="button"
        className="om-button om-button-primary"
        onClick={() => {
          void shareProject.open({ project: "VLK Studio" }).then((copied) => {
            setResult(copied ? "Link copied" : "Left closed");
          });
        }}
      >
        Share VLK Studio
      </button>
      <span>{result}</span>
    </div>
  );
}

export function KindsDemo() {
  return (
    <div className="om-actions">
      <button type="button" className="om-button om-button-primary" onClick={() => settings.open()}>
        Modal
      </button>
      <button type="button" className="om-button" onClick={() => note.open()}>
        Dialog
      </button>
      <button type="button" className="om-button" onClick={() => protectedEditor.open()}>
        Protected editor
      </button>
      <button
        type="button"
        className="om-button"
        onClick={(event) => menu.open(undefined, { anchor: event.currentTarget })}
      >
        Popover
      </button>
      <button
        type="button"
        className="om-button"
        onClick={(event) => positionedHelp.open(undefined, { anchor: event.currentTarget })}
      >
        Positioned help
      </button>
    </div>
  );
}

export function StackingDemo() {
  return (
    <button
      type="button"
      className="om-button om-button-primary"
      onClick={() => stackLayer.open({ level: 1 })}
    >
      Open a modal
    </button>
  );
}

const workspaceCue = createCue();
const warningCue = createCue();
const workspace = workspaceCue.modal(
  "workspace",
  (_, ctx) => (
    <Sheet
      title="Workspace"
      open={ctx.open}
      active={ctx.depth === 0}
      onClose={(reason) => ctx.close(undefined, reason)}
    >
      <p>The warning belongs to a separate Cue environment.</p>
      <button type="button" onClick={() => warning.open()}>
        Open warning
      </button>
    </Sheet>
  ),
  { escape: "manual" },
);
const warning = warningCue.modal(
  "warning",
  (_, ctx) => (
    <Sheet
      title="Warning"
      open={ctx.open}
      active={ctx.depth === 0}
      onClose={(reason) => ctx.close(undefined, reason)}
    >
      <p>Close this warning to return to the workspace.</p>
      <button type="button" onClick={() => ctx.close()}>
        Close warning
      </button>
    </Sheet>
  ),
  { escape: "manual" },
);

export function MultipleEnvironmentsDemo() {
  return (
    <workspaceCue.Provider>
      <warningCue.Provider>
        <button
          type="button"
          className="om-button om-button-primary"
          onClick={() => workspace.open()}
        >
          Open workspace
        </button>
      </warningCue.Provider>
    </workspaceCue.Provider>
  );
}

const steepCue = createCue({ scale: { step: 0.08, shift: 28, fade: 0.2 } });
const solidCue = createCue({ scale: { fade: 0 } });
const flatCue = createCue({ scale: false });

function scaledPair(environment: ReturnType<typeof createCue>, name: string) {
  const back = environment.modal(
    `${name}-back`,
    (_props, ctx) => (
      <Sheet
        title="Behind"
        open={ctx.open}
        active={ctx.depth === 0}
        onClose={(reason) => ctx.close(undefined, reason)}
      >
        <p>This card is under the next one.</p>
        <div className="cue-actions">
          <button type="button" onClick={() => front.open()}>
            Open front
          </button>
        </div>
      </Sheet>
    ),
    { escape: "manual" },
  );
  const front = environment.modal(
    `${name}-front`,
    (_props, ctx) => (
      <Sheet
        title="Front"
        open={ctx.open}
        active={ctx.depth === 0}
        onClose={(reason) => ctx.close(undefined, reason)}
      >
        <p>Look at the card behind this one.</p>
      </Sheet>
    ),
    { escape: "manual" },
  );

  return back;
}

const steepBack = scaledPair(steepCue, "steep");
const solidBack = scaledPair(solidCue, "solid");
const flatBack = scaledPair(flatCue, "flat");

export function ScaleDemo() {
  return (
    <div className="om-actions">
      <steepCue.Provider>
        <button
          type="button"
          className="om-button om-button-primary"
          onClick={() => steepBack.open()}
        >
          Steep
        </button>
      </steepCue.Provider>
      <solidCue.Provider>
        <button type="button" className="om-button" onClick={() => solidBack.open()}>
          No fade
        </button>
      </solidCue.Provider>
      <flatCue.Provider>
        <button type="button" className="om-button" onClick={() => flatBack.open()}>
          Flat
        </button>
      </flatCue.Provider>
    </div>
  );
}

export function ResultDemo() {
  const [label, setLabel] = useState("Nothing deleted yet");

  return (
    <div className="om-actions">
      <button
        type="button"
        className="om-button om-button-primary"
        onClick={() => {
          void confirmDelete.open({ organizationName: "VLK Studio" }).then((deleted) => {
            setLabel(deleted ? "VLK Studio was deleted" : "VLK Studio was kept");
          });
        }}
      >
        Delete VLK Studio
      </button>
      <span>{label}</span>
    </div>
  );
}
