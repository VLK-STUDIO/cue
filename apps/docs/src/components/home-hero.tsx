"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "@tanstack/react-router";
import { createCue, type OverlayContext } from "@vlkoss/cue";
import { Sheet } from "./overlays";
import { githubUrl } from "@/lib/shared";
import { LogoMark } from "./logo";

const demoCue = createCue();
const hydration = {
  subscribe: () => () => {},
  client: () => true,
  server: () => false,
};
type Project = { name: string };
type Caller = "button" | "code" | "agent";

const projectSchema = {
  "~standard": {
    version: 1 as const,
    vendor: "cue-demo",
    validate(value: unknown) {
      if (
        !value ||
        typeof value !== "object" ||
        !("name" in value) ||
        typeof value.name !== "string" ||
        !value.name.trim() ||
        value.name.length > 60
      ) {
        return { issues: [{ message: "Expected a project name of 1 to 60 characters" }] };
      }
      return { value: { name: value.name } };
    },
  },
};

const discardChanges = demoCue.modal<{}, boolean>(
  "discard-changes",
  (_props, ctx) => (
    <Sheet
      title="Discard your changes?"
      open={ctx.open}
      active={ctx.depth === 0}
      onClose={(reason) => ctx.close(false, reason)}
    >
      <p>Your changes will not be saved.</p>
      <div className="cue-actions">
        <button type="button" onClick={() => ctx.close(false)}>
          Keep editing
        </button>
        <button type="button" data-tone="danger" onClick={() => ctx.close(true)}>
          Discard changes
        </button>
      </div>
    </Sheet>
  ),
  { escape: "manual" },
);

function ProjectEditor({ project, ctx }: { project: Project; ctx: OverlayContext<Project> }) {
  const [name, setName] = useState(project.name);

  async function discard() {
    const confirmed = await discardChanges.open();
    if (confirmed) {
      ctx.close();
    }
  }

  return (
    <Sheet
      title={`Edit ${project.name}`}
      open={ctx.open}
      active={ctx.depth === 0}
      onClose={(reason) => ctx.close(undefined, reason)}
    >
      <p>Update the project name.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) {
            ctx.close({ name: name.trim() });
          }
        }}
      >
        <label className="cue-label">
          Project name
          <input
            className="cue-field"
            value={name}
            required
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <div className="cue-actions">
          <button type="button" onClick={() => void discard()}>
            Discard…
          </button>
          <button type="submit" disabled={!name.trim()}>
            Save project
          </button>
        </div>
      </form>
    </Sheet>
  );
}

const editProject = demoCue.modal<Project, Project>(
  "edit-project",
  (project, ctx) => <ProjectEditor project={project} ctx={ctx} />,
  {
    description: "Open the demo project editor and return its saved name",
    inputSchema: projectSchema,
    escape: "manual",
  },
);

type DemoApi = {
  catalog: () => { name: string; description: string }[];
  invoke: (name: string, payload: unknown) => Promise<unknown>;
};

declare global {
  interface Window {
    cueDemo?: DemoApi;
  }
}

export function HomeHero({ snippet }: { snippet: { application: string; agent: string } }) {
  const [project, setProject] = useState<Project>({ name: "Northwind" });
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const ready = useSyncExternalStore(hydration.subscribe, hydration.client, hydration.server);
  const opening = useRef(false);
  const [copied, setCopied] = useState<string | null>(null);

  const openProject = useCallback(
    async (from: Caller, payload: unknown = project) => {
      if (opening.current) {
        throw new Error("The project editor is already open");
      }
      opening.current = true;
      setPending(true);
      setStatus("Waiting for the dialog to close.");
      try {
        const result =
          from === "agent"
            ? await demoCue.invoke("edit-project", payload)
            : await editProject.open(from === "code" ? { name: "Northwind" } : project);
        if (
          result &&
          typeof result === "object" &&
          "name" in result &&
          typeof result.name === "string"
        ) {
          setProject({ name: result.name });
          setStatus(`Saved as ${result.name}`);
        } else {
          setStatus("No changes saved.");
        }
        return result;
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Could not open the editor");
        throw error;
      } finally {
        opening.current = false;
        setPending(false);
      }
    },
    [project],
  );

  useEffect(() => {
    const api: DemoApi = {
      catalog: () =>
        demoCue
          .catalog()
          .filter((entry) => entry.name === "edit-project")
          .map((entry) => ({
            name: entry.name,
            description: entry.description ?? "",
          })),
      invoke: (name, payload) => {
        if (name !== "edit-project") {
          return Promise.reject(new Error("This demo exposes only edit-project"));
        }
        return openProject("agent", payload);
      },
    };
    window.cueDemo = api;
    return () => {
      if (window.cueDemo === api) {
        delete window.cueDemo;
      }
    };
  }, [openProject]);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy(kind: "install" | "prompt") {
    const text =
      kind === "install"
        ? "pnpm add @vlkoss/cue"
        : `On ${window.location.href}, use your browser tools to call window.cueDemo.catalog(), then call window.cueDemo.invoke("edit-project", { name: ${JSON.stringify(project.name)} }). Do not await the invoke call in the browser evaluation because it waits for a human decision. Leave the editor open for me.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
    } catch {
      setStatus("Clipboard unavailable. Select the displayed command to copy it.");
    }
  }

  return (
    <demoCue.Provider>
      <div className="cue-home">
        <header className="cue-home-hero">
          <LogoMark className="om-logo cue-home-logo" />
          <h1>cue</h1>
          <p>Open reusable dialogs and popovers from anywhere in your React app.</p>
          <div className="cue-home-actions">
            <button
              type="button"
              className="om-button om-button-primary"
              disabled={!ready || pending}
              onClick={() => void openProject("button")}
            >
              Open a dialog
            </button>
            <a href={githubUrl} className="om-button" target="_blank" rel="noreferrer noopener">
              GitHub
            </a>
          </div>
          <Link to="/docs/$" params={{ _splat: "" }} className="cue-home-docs">
            Documentation
          </Link>
        </header>

        <section className="cue-home-section" aria-labelledby="cue-install-heading">
          <h2 id="cue-install-heading">Installation</h2>
          <div className="cue-home-install">
            <code>
              <span>pnpm</span> add <span>@vlkoss/cue</span>
            </code>
            <button
              type="button"
              disabled={!ready}
              className="om-button"
              aria-label="Copy installation command"
              onClick={() => void copy("install")}
            >
              {copied === "install" ? "Copied" : "Copy"}
            </button>
          </div>
        </section>

        <section className="cue-home-section" aria-labelledby="cue-usage-heading">
          <h2 id="cue-usage-heading">Usage</h2>
          <p>
            Call <code>open()</code> to show a dialog. Its promise resolves when the dialog closes.
          </p>
          <div
            className="cue-home-code"
            dangerouslySetInnerHTML={{ __html: snippet.application }}
          />
          <button
            type="button"
            className="om-button"
            disabled={!ready || pending}
            onClick={() => void openProject("code")}
          >
            Run example
          </button>
          <p className="cue-home-result" aria-live="polite">
            {status}
          </p>
          <Link to="/docs/$" params={{ _splat: "" }} className="cue-home-link">
            Learn how to define a dialog
          </Link>
        </section>

        <section className="cue-home-section" aria-labelledby="cue-stacking-heading">
          <h2 id="cue-stacking-heading">Stacking</h2>
          <p>
            Open the editor, then choose Discard to open a confirmation above it. Choose Keep
            editing to return to the editor.
          </p>
          <button
            type="button"
            className="om-button"
            disabled={!ready || pending}
            onClick={() => void openProject("button")}
          >
            Try stacking
          </button>
        </section>

        <section className="cue-home-section" aria-labelledby="cue-agent-heading">
          <h2 id="cue-agent-heading">Agents</h2>
          <p>
            Agents can open overlays by name. Add an input schema to check their payloads before
            showing the UI.
          </p>
          <div className="cue-home-code" dangerouslySetInnerHTML={{ __html: snippet.agent }} />
          <div className="cue-home-actions">
            <button
              type="button"
              className="om-button"
              disabled={!ready || pending}
              onClick={() => void openProject("agent")}
            >
              Open by name
            </button>
            <button
              type="button"
              className="om-button"
              disabled={!ready}
              onClick={() => void copy("prompt")}
            >
              {copied === "prompt" ? "Prompt copied" : "Copy agent prompt"}
            </button>
          </div>
          <p className="cue-home-note">
            Give the prompt to an agent with browser tools to open a dialog on this page.
          </p>
          <Link to="/docs/$" params={{ _splat: "agents" }} className="cue-home-link">
            Read the agent guide
          </Link>
        </section>
        <footer className="cue-home-footer">
          By{" "}
          <a href="https://vlkstudio.com" target="_blank" rel="noreferrer noopener">
            VLK Studio
          </a>
        </footer>
      </div>
    </demoCue.Provider>
  );
}
