---
"@vlkoss/cue": minor
---

Configure Vite hot updates once with `cueHot({ from: "@/lib/cue" })` from `@vlkoss/cue/vite`. Cue reuses overlay handles when Vite evaluates the same source under multiple URLs and disposes all definitions on direct replacement.
