# @vlkoss/cue

Cue 2. Define every app-authored modal or nonmodal dialog as a named handle. Any client module can import it and call `open()` to get that instance's result; the Cue provider renders the card and coordinates the stack and dismissal.

## Install

```sh
pnpm add @vlkoss/cue
```

```ts
import { confirmDelete } from "./dialogs";

export async function requestOrganizationDeletion(organizationName: string) {
  const confirmed = await confirmDelete.open({ organizationName });

  if (confirmed) {
    await deleteOrganization(organizationName);
  }
}
```

```css
@import "@vlkoss/cue/styles.css";
```

That file positions the stack, fades the backdrop, and runs the enter and exit motion. Style the card yourself.

`@vlkoss/cue/core` is the environment, the same module as `@vlkoss/cue-core`:

```ts
import { createEnvironment } from "@vlkoss/cue/core";
```

## Create a Cue

```tsx
"use client";

import { createCue } from "@vlkoss/cue";

export const cue = createCue();
export const CueProvider = cue.Provider;
```

Mount `CueProvider` once. A Next.js server layout sees `cue.Provider` as `undefined`, so it imports `CueProvider`.

```tsx
<CueProvider>{children}</CueProvider>
```

Define an overlay in a client module and export its handle. The render function receives the payload, then the instance context.
This example uses `@ui-sdk/react`, which you install separately. The [UI SDK adapter](https://cue.vlkstudio.com/docs/ui-sdk#adapter) is the same wiring in one component. [Base UI and shadcn](https://cue.vlkstudio.com/docs/base-ui) have their own.

```tsx
// dialogs.tsx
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
      <DialogContent inline keepMounted>
        <DialogTitle>Delete {props.organizationName}?</DialogTitle>
        <button type="button" onClick={() => ctx.close(true)}>
          Delete
        </button>
      </DialogContent>
    </Dialog>
  ),
  { escape: "manual" },
);
```

```tsx
const deleted = await confirmDelete.open({ organizationName: "VLK Studio" });
```

`open` returns a promise of the result, and that promise has `close`. Required payload keys must be passed. If every key is optional, `open()` can be called with no payload.

`cue.dialog` floats above the page without blocking it. `cue.popover` anchors to an element and closes on an outside press:

```tsx
menu.open(undefined, { anchor: event.currentTarget });
```

## Stack

Modals in one environment share one backdrop. The front modal stays full size. Each modal behind it scales down and shifts up. The one directly behind is at four fifths opacity, and the sixth is gone. Pass a different scale, or turn the shrink and shift off:

```tsx
const cue = createCue({
  scale: { step: 0.06, shift: 24, fade: 0.2 },
});
```

`fade` is how much opacity each step back loses. `fade: 0` keeps every modal fully opaque. `createCue({ scale: false })` turns the shrink, the shift, and the fade off. Pass `backdrop` when the app has its own dim. A definition can replace that dim or opt out with `backdrop: false`. The card you render traps focus when the overlay needs it.

## Catalog

`cue.catalog()` lists definitions and their active instances. Definitions with a Standard Schema-compatible input schema can be validated and opened with `cue.invoke(name, payload)`. Check caller authorization in your application before exposing it to an agent.

`invoke` returns a promise with `close()` and `outcome`. Pass `{ signal }` as its third argument to cancel validation or the opening.

## Lifecycle

Unmounting the provider resolves pending `open` calls as `undefined` and clears the stack. Each `createCue()` call has its own definitions and its own stack.

### Vite hot updates

Add the plugin once in your Vite config. Set `from` to the exact import path your overlay files use for the named `cue` export.

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cueHot } from "@vlkoss/cue/vite";

export default defineConfig({
  plugins: [react(), cueHot({ from: "@/lib/cue" })],
});
```

Keep `export const cue = createCue()` in your setup file. Define overlays as usual.

```tsx
import { cue } from "@/lib/cue";

export const editor = cue.modal("editor", renderEditor);
export const inspector = cue.dialog("inspector", renderInspector);
export const help = cue.popover("help", renderHelp);
```

The plugin handles direct calls assigned to top-level variables, including imports like `import { cue as overlays }`. It skips server rendering and production builds. For other patterns, pass `{ hot: import.meta.hot, moduleUrl: import.meta.url }` as the third argument in the defining file during development.

Evaluating the same source under another query or fragment reuses the handle and keeps open instances intact. Duplicate names in one evaluation or across files still throw. When Vite replaces the defining module directly, old handles expire and pending calls settle with `reset`. If an update propagates past the definition, for example through a re-export, the plugin reloads the page. This clears page state and prevents stale definitions.

## License

[MIT](./LICENSE)
