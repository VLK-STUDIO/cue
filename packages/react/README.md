# @vlkoss/cue

Modals, dialogs, and popovers for React. One Cue environment, opened from anywhere.

## Install

```sh
npm i @vlkoss/cue
```

```css
@import "@vlkoss/cue/styles.css";
```

That file positions the stack, fades the backdrop, and runs the enter and exit motion. Style the card yourself.

## Create a Cue

```tsx
import { createCue } from "@vlkoss/cue";

export const cue = createCue();
```

Mount its provider once:

```tsx
<cue.Provider>{children}</cue.Provider>
```

Define an overlay from that instance. The render function receives the payload, then the instance context.

```tsx
const confirmDelete = cue.modal<{ organizationName: string }, boolean>(
  "confirm-delete",
  (props, ctx) => (
    <>
      <h2>Delete {props.organizationName}?</h2>
      <button type="button" onClick={() => ctx.close(true)}>
        Delete
      </button>
    </>
  ),
);
```

```tsx
const deleted = await confirmDelete.open({ organizationName: "Atlas" });
```

`open` returns a promise of the result, and that promise has `close`. Required payload keys must be passed. If every key is optional, `open()` can be called with no payload.

`cue.dialog` floats above the page without blocking it. `cue.popover` anchors to an element and closes on an outside press:

```tsx
menu.open(undefined, { anchor: event.currentTarget });
```

## Stack

Modals in one environment share one backdrop. The front modal stays full size. Each modal behind it scales down and shifts up. Pass a different scale, or turn it off:

```tsx
import { createCue, scaleStack } from "@vlkoss/cue";

const cue = createCue({
  scale: scaleStack({ step: 0.06, shift: 24 }),
});
```

`createCue({ scale: false })` removes that motion. The other slots are `stack`, `backdrop`, `dismiss`, and `focus`.

## Catalog

`cue.catalog()` lists every named overlay and its open instances. Agents call `open` and `close` on those names.

## Lifecycle

Unmounting the provider resolves pending `open` calls as `undefined` and clears the stack. Each `createCue()` call has its own definitions, stack, and plugins.

## License

[MIT](./LICENSE)
