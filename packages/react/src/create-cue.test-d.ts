import { createElement, type ComponentType } from "react";
import { expectTypeOf, test } from "vitest";
import { createCue, type CueBackdropProps } from "./index.js";
import { createEnvironment } from "@vlkoss/cue-core";
import { z } from "zod";

test("infers an overlay payload from its schema", () => {
  const cue = createCue();
  const schema = z.object({ projectId: z.string(), count: z.number().optional() });
  const editor = cue.modal(
    "editor",
    (props) => {
      expectTypeOf(props.projectId).toBeString();
      expectTypeOf(props.count).toEqualTypeOf<number | undefined>();
      return null;
    },
    { inputSchema: schema },
  );
  editor.open({ projectId: "p1" });
  // @ts-expect-error projectId is required
  editor.open();
  // @ts-expect-error projectId must be a string
  editor.open({ projectId: 1 });
});

test("named invocations expose their outcome and close method", () => {
  const cue = createCue();
  const pending = cue.invoke("editor", { projectId: "p1" });
  pending.close();
  expectTypeOf(pending.outcome).toMatchTypeOf<Promise<{ value: unknown; reason: string }>>();
});

test("a Vite-style hot context can dispose a definition", () => {
  const cue = createCue();
  const hot = {} as { dispose(callback: (data: unknown) => void): void };
  cue.modal("editor", () => null, { hot });
});

test("uses the schema output with a separately typed result", () => {
  const cue = createCue();
  const schema = z.object({ projectId: z.string() });
  const editor = cue.modal(
    "edit-with-result",
    (props, ctx: import("./index.js").OverlayContext<boolean>) => {
      expectTypeOf(props.projectId).toBeString();
      ctx.close(true);
      return null;
    },
    { inputSchema: schema },
  );
  expectTypeOf(editor.open({ projectId: "p1" })).toMatchTypeOf<Promise<boolean | undefined>>();
});

test("uses the schema output for typed opens when the schema transforms input", () => {
  const cue = createCue();
  const schema = z.object({ count: z.string().transform(Number) });
  const editor = cue.dialog(
    "transformed",
    (props) => {
      expectTypeOf(props.count).toBeNumber();
      return null;
    },
    { inputSchema: schema },
  );
  editor.open({ count: 3 });
  // @ts-expect-error typed opens pass the output directly to the renderer
  editor.open({ count: "3" });
});

test("core definitions infer payloads from a schema", () => {
  const environment = createEnvironment();
  const overlay = environment.define({
    name: "editor",
    kind: "dialog",
    backdrop: false,
    inputSchema: z.object({ projectId: z.string() }),
  });
  overlay.open({ projectId: "p1" });
  // @ts-expect-error projectId is required
  overlay.open();
});

test("modal open requires props when the payload has a required key", () => {
  const cue = createCue();
  const confirm = cue.modal<{ organizationName: string }, boolean>(
    "confirm-delete",
    (props, ctx) => {
      expectTypeOf(props.organizationName).toBeString();
      ctx.close(true);
      ctx.onOpenChange(false);
      ctx.closeStack(false);
      return null;
    },
  );

  confirm.open({ organizationName: "VLK Studio" });

  // @ts-expect-error organizationName is required
  confirm.open();
});

test("open can be called with no props when every key is optional", () => {
  const cue = createCue();
  const note = cue.modal("note", () => null);

  note.open();
  note.open({});
});

test("createCue accepts a scale and a backdrop component", () => {
  const Dim: ComponentType<CueBackdropProps> = () => null;

  createCue({
    scale: { step: 0.25, shift: 20, fade: 0.5 },
    exitMs: 0,
    backdrop: Dim,
  });

  createCue({ scale: false });
});

test("dialog and popover are overlay handles", () => {
  const cue = createCue();

  expectTypeOf(
    cue.dialog("note", () => createElement("p", null, "Note")).kind,
  ).toEqualTypeOf<"dialog">();
  expectTypeOf(cue.popover("menu", () => null).kind).toEqualTypeOf<"popover">();
});
