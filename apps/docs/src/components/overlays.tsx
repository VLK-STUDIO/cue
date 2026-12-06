"use client";

import type { ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { cue } from "./cue";

function Close({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="cue-close" aria-label="Close" onClick={onClick}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path
          d="M3.5 3.5l7 7M10.5 3.5l-7 7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="cue-sheet">
      <Close onClick={onClose} />
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export const welcome = cue.modal("welcome", (_props, ctx) => (
  <Sheet title="Hello" onClose={() => ctx.close()}>
    <p>Opened with welcome.open(). No local state.</p>
  </Sheet>
));

export const stackLayer = cue.modal<{ level: number }>("stack-layer", (props, ctx) => (
  <Sheet title={`Level ${props.level}`} onClose={() => ctx.close()}>
    <p>The modals behind this one scale down. Open another to add a level.</p>
    <div className="cue-actions">
      <button type="button" onClick={() => ctx.closeStack()}>
        Close all
      </button>
      <button type="button" onClick={() => stackLayer.open({ level: props.level + 1 })}>
        Open another
      </button>
    </div>
  </Sheet>
));

export const settings = cue.modal("settings", (_props, ctx) => (
  <Sheet title="Settings" onClose={() => ctx.close()}>
    <p>Atlas keeps its current plan, seats, and billing email.</p>
    <div className="cue-actions">
      <button
        type="button"
        data-tone="danger"
        onClick={() => confirmDelete.open({ organizationName: "Atlas" })}
      >
        Delete Atlas…
      </button>
    </div>
  </Sheet>
));

export const confirmDelete = cue.modal<{ organizationName: string }, boolean>(
  "confirm-delete",
  (props, ctx) => (
    <Sheet title={`Delete ${props.organizationName}?`} onClose={() => ctx.close(false)}>
      <p>This removes the organization and its projects.</p>
      <div className="cue-actions">
        <button type="button" onClick={() => ctx.close(false)}>
          Cancel
        </button>
        <button type="button" data-tone="danger" onClick={() => ctx.closeStack(true)}>
          Delete
        </button>
      </div>
    </Sheet>
  ),
);

export const note = cue.dialog("note", (_props, ctx) => (
  <Sheet title="Note" onClose={() => ctx.close()}>
    <p>The page behind this dialog still takes input.</p>
  </Sheet>
));

export const shareProject = cue.modal<{ project: string }, boolean>(
  "share-project",
  (props, ctx) => (
    <Dialog
      open
      modal="trap-focus"
      closeOnOutsidePress={false}
      onOpenChange={(next, details) => {
        if (!next) ctx.close(details.returnValue === "copy");
      }}
    >
      <DialogContent inline className="cue-sheet">
        <DialogTitle>Share {props.project}</DialogTitle>
        <DialogDescription>Anyone with the link can view this project.</DialogDescription>
        <div className="cue-actions">
          <DialogClose value="cancel">Cancel</DialogClose>
          <DialogClose value="copy" data-tone="danger">
            Copy link
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  ),
);

export const menu = cue.popover<{}, "rename" | "archive">("menu", (_props, ctx) => (
  <>
    <button type="button" onClick={() => ctx.close("rename")}>
      Rename
    </button>
    <button type="button" onClick={() => ctx.close("archive")}>
      Archive
    </button>
  </>
));
