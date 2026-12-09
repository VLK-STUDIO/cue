"use client";

import type { ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu";
import { Popover, PopoverContent, PopoverTitle } from "@ui-sdk/react/popover";
import type { DismissReason } from "@vlkoss/cue";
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
  open = true,
  active = true,
  modal = true,
}: {
  title: string;
  onClose: (reason?: DismissReason) => void;
  children: ReactNode;
  open?: boolean;
  active?: boolean;
  modal?: boolean;
}) {
  return (
    <Dialog
      open={open}
      modal={modal && active}
      closeOnOutsidePress
      onOpenChange={(next, details) => {
        if (!next)
          onClose(
            details.reason === "escape-key"
              ? "escape"
              : details.reason === "outside-press"
                ? "backdrop"
                : undefined,
          );
      }}
    >
      <DialogContent inline keepMounted className="cue-sheet">
        <Close onClick={() => onClose()} />
        <DialogTitle>{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export const welcome = cue.modal(
  "welcome",
  (_props, ctx) => (
    <Sheet
      title="Hello"
      open={ctx.open}
      active={ctx.depth === 0}
      onClose={(reason) => ctx.close(undefined, reason)}
    >
      <p>Opened with welcome.open(). No local state.</p>
    </Sheet>
  ),
  { escape: "manual" },
);

export const stackLayer = cue.modal<{ level: number }>(
  "stack-layer",
  (props, ctx) => (
    <Sheet
      title={`Level ${props.level}`}
      open={ctx.open}
      active={ctx.depth === 0}
      onClose={(reason) => ctx.close(undefined, reason)}
    >
      <p>The modals behind this one scale down. Open another to add a level.</p>
      <div className="cue-actions">
        <Menu>
          <MenuTrigger>More actions</MenuTrigger>
          <MenuContent className="cue-menu">
            <MenuItem
              className="cue-menu-item"
              value="next"
              onSelect={() => {
                void stackLayer.open({ level: props.level + 1 });
              }}
            >
              Open another
            </MenuItem>
            <MenuItem className="cue-menu-item" value="close" onSelect={() => ctx.close()}>
              Close this modal
            </MenuItem>
          </MenuContent>
        </Menu>
        <button type="button" onClick={() => ctx.closeStack()}>
          Close all
        </button>
        <button type="button" onClick={() => stackLayer.open({ level: props.level + 1 })}>
          Open another
        </button>
      </div>
    </Sheet>
  ),
  { escape: "manual" },
);

export const settings = cue.modal(
  "settings",
  (_props, ctx) => (
    <Sheet
      title="Settings"
      open={ctx.open}
      active={ctx.depth === 0}
      onClose={(reason) => ctx.close(undefined, reason)}
    >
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
  ),
  { escape: "manual" },
);

export const confirmDelete = cue.modal<{ organizationName: string }, boolean>(
  "confirm-delete",
  (props, ctx) => (
    <Sheet
      title={`Delete ${props.organizationName}?`}
      open={ctx.open}
      active={ctx.depth === 0}
      onClose={(reason) => ctx.close(false, reason)}
    >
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
  { escape: "manual" },
);

export const note = cue.dialog(
  "note",
  (_props, ctx) => (
    <Sheet
      title="Note"
      open={ctx.open}
      modal={false}
      onClose={(reason) => ctx.close(undefined, reason)}
    >
      <p>The page behind this dialog still takes input.</p>
    </Sheet>
  ),
  { escape: "manual" },
);

export const shareProject = cue.modal<{ project: string }, boolean>(
  "share-project",
  (props, ctx) => (
    <Dialog
      open={ctx.open}
      modal={ctx.depth === 0}
      closeOnOutsidePress
      onOpenChange={(next, details) => {
        if (!next)
          ctx.close(
            details.returnValue === "copy",
            details.reason === "escape-key"
              ? "escape"
              : details.reason === "outside-press"
                ? "backdrop"
                : undefined,
          );
      }}
    >
      <DialogContent inline keepMounted className="cue-sheet">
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
  { escape: "manual" },
);

export const menu = cue.popover<{}, "rename" | "archive">("menu", (_props, ctx) => (
  <div role="group" aria-label="Project actions">
    <button type="button" onClick={() => ctx.close("rename")}>
      Rename
    </button>
    <button type="button" onClick={() => ctx.close("archive")}>
      Archive
    </button>
  </div>
));

export const positionedHelp = cue.popover(
  "positioned-help",
  (_props, ctx) => (
    <Popover
      open={ctx.open}
      onOpenChange={(open, details) => {
        if (!open)
          ctx.close(
            undefined,
            details.reason === "escape-key"
              ? "escape"
              : details.reason === "outside-press"
                ? "outside"
                : undefined,
          );
      }}
    >
      <PopoverContent
        anchor={ctx.anchor instanceof Element ? ctx.anchor : null}
        className="cue-sheet"
      >
        <PopoverTitle>Positioned help</PopoverTitle>
        <button type="button" onClick={() => ctx.close()}>
          Done
        </button>
      </PopoverContent>
    </Popover>
  ),
  { position: "manual", escape: "manual" },
);

export const protectedEditor = cue.modal(
  "protected-editor",
  (_, ctx) => (
    <Dialog
      open={ctx.open}
      modal={ctx.depth === 0}
      dismissible={false}
      closeOnOutsidePress
      onOpenChange={(open, details) => {
        if (!open)
          ctx.close(
            undefined,
            details.reason === "escape-key"
              ? "escape"
              : details.reason === "outside-press"
                ? "backdrop"
                : undefined,
          );
      }}
    >
      <DialogContent inline keepMounted className="cue-sheet">
        <DialogTitle>Unsaved editor</DialogTitle>
        <p>Dismissal is disabled while the editor has unsaved changes.</p>
        <button type="button" onClick={() => ctx.close()}>
          Discard changes
        </button>
      </DialogContent>
    </Dialog>
  ),
  { onDismiss: () => false, escape: "manual" },
);
