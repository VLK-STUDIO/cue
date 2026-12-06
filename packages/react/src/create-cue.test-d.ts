import { createElement, type ComponentType } from "react";
import { expectTypeOf, test } from "vitest";
import { createCue, type CueBackdropProps } from "./index.js";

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

  confirm.open({ organizationName: "Atlas" });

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
