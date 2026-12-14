---
"@vlkoss/cue": minor
---

Pass `moduleUrl: import.meta.url` alongside `hot: import.meta.hot` to reuse an overlay handle when Vite evaluates the same source under multiple URLs. Hot replacement now disposes every overlay defined in a module.
