"use client";

import { useState } from "react";
import { confirmDelete, menu, note, settings, shareProject, stackLayer } from "./overlays";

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
      <button
        type="button"
        className="om-button"
        onClick={(event) => menu.open(undefined, { anchor: event.currentTarget })}
      >
        Popover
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
