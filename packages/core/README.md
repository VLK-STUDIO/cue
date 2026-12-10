# @vlkoss/cue-core

Framework-agnostic overlay environment. One stack, three kinds, and the shared backdrop a renderer paints.

`@vlkoss/cue` is the React binding. It re-exports this package at `@vlkoss/cue/core`. Use this package directly from another renderer.

## Install

```sh
pnpm add @vlkoss/cue-core
```

```ts
import { createEnvironment } from "@vlkoss/cue-core";

const environment = createEnvironment();
```

`define` registers a modal, a dialog, or a popover. `open` returns a promise. The state reports each instance's depth and which instance supplies the shared backdrop. The package does not touch `document`.

Each definition needs a unique name. Pass an `AbortSignal` as `open(payload, { signal })` to cancel an opening. Await `pending.outcome` for its value and close reason. `onDismiss` on a definition can refuse a user dismissal.

Add a Standard Schema-compatible `inputSchema` and optional `description` to expose them through `catalog()`. `invoke(name, payload)` validates the input and returns a closeable promise with an `outcome`, just like a typed opening. Abort and reset also settle invocations still waiting for validation. The caller must authorize invocation; a schema only validates input.
