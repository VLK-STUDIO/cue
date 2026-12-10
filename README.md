# cue

Define every app-authored modal or nonmodal dialog as a named Cue handle. Any client module can import that handle, call `open()`, and await the result; the Cue provider renders the card and coordinates the stack and dismissal. This repository is Cue 2.

## Install

```sh
pnpm add @vlkoss/cue
```

Import the sheet once. It positions the stack, fades the backdrop, and runs the enter and exit motion.

```css
@import "@vlkoss/cue/styles.css";
```

Cue leaves the card's appearance to your app. Copy the [UI SDK starter styles](https://cue.vlkstudio.com/docs/ui-sdk#starter-styles) for an opaque dialog card and buttons.

## Create a Cue

```tsx
// components/cue.tsx
"use client";

import { createCue } from "@vlkoss/cue";

export const cue = createCue();
export const CueProvider = cue.Provider;
```

Mount that binding once. A Next.js server layout sees `cue.Provider` as `undefined`, so it imports `CueProvider`.

```tsx
import { CueProvider } from "./components/cue";

export function App() {
  return (
    <CueProvider>
      <Page />
    </CueProvider>
  );
}
```

Define a modal in an exported client module. The name is how callers and agents refer to it.

```tsx
// dialogs.tsx
import { cue } from "./components/cue";
import { Dialog, DialogContent, DialogTitle } from "@ui-sdk/react/dialog";

export const confirmDelete = cue.modal<{ organizationName: string }, boolean>(
  "confirm-delete",
  (props, ctx) => (
    <Dialog
      open={ctx.open}
      modal={ctx.depth === 0}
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
        <DialogTitle>Delete {props.organizationName}?</DialogTitle>
        <button type="button" onClick={() => ctx.close(false)}>
          Cancel
        </button>
        <button type="button" onClick={() => ctx.close(true)}>
          Delete
        </button>
      </DialogContent>
    </Dialog>
  ),
  { escape: "manual" },
);
```

The example uses `@ui-sdk/react` for the dialog. Install it separately. Copy the [UI SDK adapter](https://cue.vlkstudio.com/docs/ui-sdk#adapter) so this wiring lives in one file. Base UI and shadcn use the [other adapter](https://cue.vlkstudio.com/docs/base-ui).

Call it from client-side app logic, including event and auth handlers:

```ts
import { confirmDelete } from "./dialogs";

const confirmed = await confirmDelete.open({ organizationName: "VLK Studio" });
```

`open` returns a promise of the result. Dismissal resolves `undefined`. `cue.dialog` and `cue.popover` take the same shape. Stacked modals share one backdrop. The one behind the front scales down and, with the default `fade` of `0.2`, sits at four fifths opacity. The sixth is gone. The frame positions that stack. The card you render owns focus, its accessible name, and scroll locking.

`@vlkoss/cue/core` exports the environment. It is the same module as `@vlkoss/cue-core`.

## Docs

[cue.vlkstudio.com](https://cue.vlkstudio.com)

## Credits

Docs design inspired by [Emil Kowalski](https://emilkowal.ski/) ([@emilkowalski](https://x.com/emilkowalski)), especially [Sonner](https://sonner.emilkowal.ski/) and [Vaul](https://vaul.emilkowal.ski/).

## License

[MIT](./packages/react/LICENSE)
