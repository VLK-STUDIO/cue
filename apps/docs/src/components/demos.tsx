"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createCue, type OverlayContext } from "@vlkoss/cue";
import { BaseCueDialog } from "./base-dialog";
import { cue } from "./cue";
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

const projectInput = {
  "~standard": {
    version: 1 as const,
    vendor: "cue-docs",
    validate(value: unknown) {
      const projectId =
        value && typeof value === "object" && "projectId" in value ? value.projectId : undefined;
      if (typeof projectId !== "string" || projectId.length === 0) {
        return { issues: [{ message: "Expected projectId" }] };
      }
      return { value: { projectId } };
    },
  },
};

let projectRevision = 0;
const projectListeners = new Set<() => void>();

function notifyProjectDemo() {
  projectRevision += 1;
  for (const listener of projectListeners) listener();
}

function subscribeProjectDemo(listener: () => void) {
  projectListeners.add(listener);
  return () => {
    projectListeners.delete(listener);
  };
}

function WatchStack({ open, depth }: { open: boolean; depth?: number }) {
  useEffect(() => {
    notifyProjectDemo();
  }, [open, depth]);
  return null;
}

function ProjectEditor({
  projectId,
  ctx,
}: {
  projectId: string;
  ctx: OverlayContext<{ name: string }>;
}) {
  const [name, setName] = useState("Northwind");

  return (
    <Sheet
      title="Edit Northwind"
      open={ctx.open}
      active={ctx.depth === 0}
      onClose={(reason) => ctx.close(undefined, reason)}
    >
      <WatchStack open={ctx.open} depth={ctx.depth} />
      <p>Project {projectId}</p>
      <label className="cue-label">
        Name
        <input
          className="cue-field"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <div className="cue-actions">
        <button type="button" onClick={() => ctx.close({ name })}>
          Save
        </button>
        <button type="button" onClick={() => confirmDelete.open({ organizationName: name })}>
          Delete
        </button>
      </div>
    </Sheet>
  );
}

const editProject = cue.modal<{ projectId: string }, { name: string }>(
  "edit-project",
  (props, ctx) => <ProjectEditor projectId={props.projectId} ctx={ctx} />,
  {
    description: "Edit a project",
    inputSchema: projectInput,
    escape: "manual",
  },
);

const renameProject = cue.modal<{ project: string }, string>(
  "rename-project",
  (props, ctx) => (
    <BaseCueDialog ctx={ctx} title={`Rename ${props.project}`}>
      <div className="cue-actions">
        <button type="button" onClick={() => ctx.close(props.project)}>
          Save
        </button>
      </div>
    </BaseCueDialog>
  ),
  { escape: "manual" },
);

function savedName(value: unknown) {
  if (value && typeof value === "object" && "name" in value && typeof value.name === "string") {
    return value.name;
  }
  return null;
}

export function ProjectDemo() {
  const revision = useSyncExternalStore(
    subscribeProjectDemo,
    () => projectRevision,
    () => 0,
  );
  const [status, setStatus] = useState("No opening yet");
  const [command, setCommand] = useState("");

  async function openFrom(caller: string, run: () => Promise<unknown>) {
    setStatus(`${caller}\nPayload {"projectId":"p1"}\nWaiting`);
    notifyProjectDemo();
    try {
      const value = await run();
      const name = savedName(value);
      setStatus(`${caller}\nPayload {"projectId":"p1"}\n${name ? `Saved ${name}` : "Closed"}`);
    } catch (error) {
      setStatus(`${caller}\n${error instanceof Error ? error.message : "Failed"}`);
    }
    notifyProjectDemo();
  }

  const catalog = cue
    .catalog()
    .filter((entry) => entry.name === "edit-project" || entry.name === "confirm-delete")
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((entry) => {
      const open = entry.instances.filter((instance) => instance.open).length;
      return `${entry.name}  ${entry.kind}  ${open} open`;
    })
    .join("\n");

  return (
    <div className="om-project" data-revision={revision}>
      <div className="om-project-main">
        <div className="om-project-row">
          <span>Northwind</span>
          <button
            type="button"
            className="om-button om-button-primary"
            onClick={() =>
              void openFrom("From the project row", () => editProject.open({ projectId: "p1" }))
            }
          >
            Edit Northwind
          </button>
        </div>
        <form
          className="om-command"
          onSubmit={(event) => {
            event.preventDefault();
            if (!/edit/i.test(command)) {
              setStatus("Unknown command");
              return;
            }
            void openFrom("From the command", () => editProject.open({ projectId: "p1" }));
          }}
        >
          <input
            aria-label="Command"
            placeholder="edit northwind"
            value={command}
            onChange={(event) => setCommand(event.target.value)}
          />
          <button type="submit" className="om-button">
            Run
          </button>
        </form>
        <button
          type="button"
          className="om-button"
          onClick={() =>
            void openFrom("From the agent", () => cue.invoke("edit-project", { projectId: "p1" }))
          }
        >
          Ask the agent
        </button>
      </div>
      <pre className="om-project-log">{`${status}\n\n${catalog}`}</pre>
    </div>
  );
}

export function BaseUiDemo() {
  const [label, setLabel] = useState("Nothing renamed yet");

  return (
    <div className="om-actions">
      <button
        type="button"
        className="om-button om-button-primary"
        onClick={() => {
          void renameProject.open({ project: "Northwind" }).then((name) => {
            setLabel(name ? `Renamed to ${name}` : "Left closed");
          });
        }}
      >
        Open Base UI dialog
      </button>
      <span>{label}</span>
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
