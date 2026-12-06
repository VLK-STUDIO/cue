# cue

Cue gives a React app one environment for modals, dialogs, and popovers. Create it once, define overlays from that instance, and open them from anywhere.

## Install

```sh
npm i @vlkoss/cue
```

Import the sheet once. It positions the stack, fades the backdrop, and runs the enter and exit motion.

```css
@import "@vlkoss/cue/styles.css";
```

## Create a Cue

```tsx
// components/cue.ts
"use client";

import { createCue } from "@vlkoss/cue";

export const cue = createCue();
```

Mount that instance once:

```tsx
import { cue } from "./components/cue";

export function App() {
  return (
    <cue.Provider>
      <Page />
    </cue.Provider>
  );
}
```

Define a modal from the same instance. The name is how callers and agents refer to it.

```tsx
import { cue } from "./components/cue";

export const confirmDelete = cue.modal<{ organizationName: string }, boolean>(
  "confirm-delete",
  (props, ctx) => (
    <>
      <h2>Delete {props.organizationName}?</h2>
      <button type="button" onClick={() => ctx.close(false)}>
        Cancel
      </button>
      <button type="button" onClick={() => ctx.close(true)}>
        Delete
      </button>
    </>
  ),
);
```

Open it from event handlers, effects, or other client code:

```tsx
const deleted = await confirmDelete.open({ organizationName: "Atlas" });
```

`open` returns a promise of the result. Dismissal resolves `undefined`. `cue.dialog` and `cue.popover` take the same shape. Stacked modals share one backdrop. The one behind the front scales down and, with the default `fade` of `0.2`, sits at four fifths opacity. The sixth is gone. The frame positions that stack. The card you render owns focus, its accessible name, and scroll locking.

`@vlkoss/cue/core` exports the environment. It is the same module as `@vlkoss/cue-core`.

## Docs

[cue.vlkstudio.com](https://cue.vlkstudio.com)

## Credits

Docs design inspired by [Emil Kowalski](https://emilkowal.ski/) ([@emilkowalski](https://x.com/emilkowalski)), especially [Sonner](https://sonner.emilkowal.ski/) and [Vaul](https://vaul.emilkowal.ski/).

## License

[MIT](./packages/react/LICENSE)
