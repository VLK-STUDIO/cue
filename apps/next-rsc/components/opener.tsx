"use client";

import { hello } from "./cue";

export function Opener() {
  return (
    <button type="button" onClick={() => void hello.open()}>
      Open
    </button>
  );
}
