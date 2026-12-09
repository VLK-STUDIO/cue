"use client";

import { createCue } from "@vlkoss/cue";

export const cue = createCue();
export const CueProvider = cue.Provider;

export const hello = cue.modal("hello", (_props, ctx) => (
  <button type="button" onClick={() => ctx.close()}>
    Close
  </button>
));
