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
            void confirmDelete.open({ organizationName: "Helios" }).then((deleted) => {
              setResult(deleted ? "Helios was deleted" : "Helios was kept");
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
          void shareProject.open({ project: "Atlas" }).then((copied) => {
            setResult(copied ? "Link copied" : "Left closed");
          });
        }}
      >
        Share Atlas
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
          void confirmDelete.open({ organizationName: "Helios" }).then((deleted) => {
            setLabel(deleted ? "Helios was deleted" : "Helios was kept");
          });
        }}
      >
        Delete Helios
      </button>
      <span>{label}</span>
    </div>
  );
}
