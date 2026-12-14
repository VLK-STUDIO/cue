---
name: cue
description: Integrate @vlkoss/cue in a React app. Use when installing Cue, troubleshooting duplicate overlay names during Vite hot updates, defining a modal, dialog, or popover, mounting the provider from a Server Component, or wiring UI SDK, Base UI, or shadcn focus and dismissal.
---

# Cue

Cue is the React package `@vlkoss/cue`. Install it with `pnpm add @vlkoss/cue`. Import `@vlkoss/cue/styles.css` once. The sheet positions the stack, draws one backdrop, and runs the motion.

Docs: https://cue.vlkstudio.com/docs

## Provider

Create the environment in a client module. Export the provider as its own binding.

```tsx
"use client";

import { createCue } from "@vlkoss/cue";

export const cue = createCue();
export const CueProvider = cue.Provider;
```

A Next.js root layout is a Server Component. It imports `CueProvider`. `cue.Provider` is undefined in that layout.

Done when the server layout's JSX uses the `CueProvider` binding.

## Vite 8 hot updates

For Vite 8 apps, check that the installed Cue package exports `@vlkoss/cue/vite`. Import `cueHot` from that entry and add `cueHot({ from: "@/components/cue" })` once to the existing Vite plugins. Replace the example path with the exact import specifier shared by the overlay files.

Use the named `cue` import and assign direct calls to top-level variables like `export const editor = cue.modal("editor", renderEditor)`. Keep `createCue()` unchanged. For other patterns, see [manual setup](https://cue.vlkstudio.com/docs/api#manual-setup).

If a duplicate persists, check for two definitions with the same name before changing the setup. Verify that loading the same file with a second query URL returns the same handle and that editing the file shows the updated overlay. An update through a re-export can reload the page.

## Definitions

Give every overlay a name. `open` returns a promise. Dismissal, Escape, and `close()` with no value resolve `undefined`.

```ts
import { confirmDelete } from "./dialogs";

const confirmed = await confirmDelete.open({ id });
if (confirmed) await deleteProject(id);
```

`cue.modal` blocks the page and joins the stack. `cue.dialog` floats while the page still takes input. `cue.popover` anchors to an element and closes on an outside press.

Define every app-authored modal or nonmodal dialog in Cue. Export its named handle from a client module and import it wherever app logic needs to open it. Each `open()` returns a promise for that invocation's result; the Cue provider renders the definition and coordinates the stack and dismissal.

## Card

The card traps focus, names the overlay, isolates the page, and locks scroll. Cue does not.

Leave Escape to one library. When the card handles it, set `escape: "manual"` on the definition and pass the reason into `ctx.close`. Leave the card library's backdrop out. Cue already draws the dim.

UI SDK: render `DialogContent` with `inline` and `keepMounted`. The adapter on the UI SDK docs page is the copyable form. Set the dialog's `modal` only when `ctx.depth` is `0`.

Base UI and the current shadcn dialog: `Dialog.Popup` has to sit in `Dialog.Portal`. Point that portal at the Cue frame, `[data-cue-frame]`. Set `keepMounted`. Do not render `Dialog.Backdrop`. The generated shadcn `DialogContent` portals to `document.body` and paints its own overlay. Use it for dialogs that are not in the Cue stack. Cue overlays use the portal-into-frame recipe on the Base UI docs page.

`onDismiss` returning `false` refuses Cue's dismissal. Set the same refusal on the card, or the card still closes itself.

## Agents

`cue.catalog()` lists names, kinds, and open instances. `cue.invoke(name, payload)` validates a Standard Schema and opens that definition. Validation is not authorization. Decide which callers may discover and invoke each name before exposing the catalog.

Done when each Cue overlay gets its focus trap from the card, Escape is handled by one library, and any server layout imports `CueProvider`.
