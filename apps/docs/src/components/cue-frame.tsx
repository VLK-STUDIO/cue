"use client";

import { useCallback, useState, type ReactNode } from "react";

export function CueFrame({ children }: { children: (frame: HTMLElement) => ReactNode }) {
  const [frame, setFrame] = useState<HTMLElement | null>(null);
  const ref = useCallback((node: HTMLDivElement | null) => {
    setFrame(node?.closest<HTMLElement>("[data-cue-frame]") ?? null);
  }, []);

  return (
    <div ref={ref} style={{ display: "contents" }}>
      {frame ? children(frame) : null}
    </div>
  );
}
