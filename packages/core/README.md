# @vlkoss/cue-core

Framework-agnostic overlay environment. One stack, three kinds, and the shared backdrop a renderer paints.

`@vlkoss/cue` is the React binding. It re-exports this package at `@vlkoss/cue/core`. Use this package directly from another renderer.

## Install

```sh
npm i @vlkoss/cue-core
```

```ts
import { createEnvironment } from "@vlkoss/cue-core";

const environment = createEnvironment();
```

`define` registers a modal, a dialog, or a popover. `open` returns a promise. The state reports each instance's depth and which instance supplies the shared backdrop. The package does not touch `document`.
