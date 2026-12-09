"use client";

import type { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import type { OverlayContext } from "@vlkoss/cue";
import { CueFrame } from "./cue-frame";

function dismissal(reason: string | undefined) {
  if (reason === "escape-key") return "escape" as const;
  if (reason === "outside-press") return "backdrop" as const;
  return undefined;
}

export function BaseCueDialog<Result>({
  ctx,
  title,
  children,
}: {
  ctx: OverlayContext<Result>;
  title: string;
  children?: ReactNode;
}) {
  return (
    <CueFrame>
      {(frame) => (
        <Dialog.Root
          open={ctx.open}
          modal={(ctx.depth ?? 0) === 0}
          onOpenChange={(open, details) => {
            if (!open) ctx.close(undefined, dismissal(details.reason));
          }}
        >
          <Dialog.Portal container={frame} keepMounted style={{ display: "contents" }}>
            <Dialog.Popup
              className="cue-sheet"
              hidden={false}
              style={{ position: "relative", zIndex: 1, width: "100%" }}
            >
              <Dialog.Title>{title}</Dialog.Title>
              {children}
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </CueFrame>
  );
}
