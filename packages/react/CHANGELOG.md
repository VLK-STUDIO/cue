# @vlkoss/cue

## 2.1.0

### Minor Changes

- [#22](https://github.com/VLK-STUDIO/cue/pull/22) [`f3c3cbc`](https://github.com/VLK-STUDIO/cue/commit/f3c3cbc33f81997c78f486ce69c1f9cb5cbb1ac7) Thanks [@mauroerta](https://github.com/mauroerta)! - Configure Vite hot updates once with `cueHot({ from: "@/lib/cue" })` from `@vlkoss/cue/vite`. Cue reuses overlay handles when Vite evaluates the same source under multiple URLs and disposes all definitions on direct replacement.

### Patch Changes

- [#20](https://github.com/VLK-STUDIO/cue/pull/20) [`dc1509c`](https://github.com/VLK-STUDIO/cue/commit/dc1509cde999b0b8361287f7fd6c1c385ceb623b) Thanks [@mauroerta](https://github.com/mauroerta)! - Update the published README to describe named Cue handles for app-authored dialogs.

## 2.0.0

### Major Changes

- [#14](https://github.com/VLK-STUDIO/cue/pull/14) [`9d912b7`](https://github.com/VLK-STUDIO/cue/commit/9d912b740686c6a700626634f5c8cafa69d9e3b5) Thanks [@mauroerta](https://github.com/mauroerta)! - Open modals, dialogs, and popovers from one environment. The stack shares one backdrop, and modals behind the front one scale down. The card you render owns focus. `@vlkoss/cue/core` re-exports `@vlkoss/cue-core`.

  Dismissal can be refused per definition. Openings support abort signals and close reasons. Named invocation validates inputs against an optional runtime schema. Duplicate names are rejected.

  Named invocations expose close reasons and settle on abort or reset during validation. A definition can opt into hot-module disposal, which invalidates its old handle. Backdrop dismissal targets the front overlay.

### Patch Changes

- Updated dependencies [[`9d912b7`](https://github.com/VLK-STUDIO/cue/commit/9d912b740686c6a700626634f5c8cafa69d9e3b5)]:
  - @vlkoss/cue-core@2.0.0

## 1.1.1

### Patch Changes

- [#11](https://github.com/VLK-STUDIO/cue/pull/11) [`2393328`](https://github.com/VLK-STUDIO/cue/commit/23933283f5ae1a434363fc13e98e5467b671db72) Thanks [@mauroerta](https://github.com/mauroerta)! - Stop inherited backdrops from using a lower overlay's replacement. The top participating overlay now resolves to the environment backdrop when it does not set one.

## 1.1.0

### Minor Changes

- [#9](https://github.com/VLK-STUDIO/cue/pull/9) [`4ef1fb8`](https://github.com/VLK-STUDIO/cue/commit/4ef1fb88949a726f0ecfe4ff359619ded54776e9) Thanks [@mauroerta](https://github.com/mauroerta)! - Portal the overlay outlet, follow close delay on the shared backdrop, and let overlay definitions opt out of or replace that dim.

## 1.0.0

### Major Changes

- [#7](https://github.com/VLK-STUDIO/cue/pull/7) [`1dfd029`](https://github.com/VLK-STUDIO/cue/commit/1dfd029e63b8aaaa9195a54f00a22a1d4ae3937a) Thanks [@mauroerta](https://github.com/mauroerta)! - Make `createCue()` the only way to create overlays. This release adds isolated Cue environments, typed shared components, and provider-level backdrops while removing the global overlay API and `unmount: false`.

## Unreleased

### Changes

- Replace the global `createOverlay` and `OverlayProvider` exports with isolated `createCue()` instances.
- Move `open`, `onOpenChange`, `close`, and configured components into the overlay callback context.
- Add Cue-level shared backdrops and application-defined typed shared components.
- Remove the `unmount: false` option. Closed instances always unmount after their delay.
- Keep `OverlayManager` internal.

## 0.4.0

### Minor Changes

- [#5](https://github.com/VLK-STUDIO/cue/pull/5) [`92256bf`](https://github.com/VLK-STUDIO/cue/commit/92256bf666fe10a3c24d4b882d1428169e3e3c70) Thanks [@mauroerta](https://github.com/mauroerta)! - Always unmount closed instances after `delay` (drop `unmount: false`). Allow bare `open()` / `openAsync()` when every props key is optional. Stop exporting `OverlayManager` from the public package entry.

## 0.3.0

### Minor Changes

- [#3](https://github.com/VLK-STUDIO/cue/pull/3) [`262eeb5`](https://github.com/VLK-STUDIO/cue/commit/262eeb51957070390e1c278dd0db828e9175fa0f) Thanks [@mauroerta](https://github.com/mauroerta)! - Rename handle `close` to `closeAll` so definition-level close-all is obvious next to instance `close`. Add JSDoc on `createOverlay` and its methods. Mark `OverlayProvider` with `"use client"` and document Next.js App Router usage.

## 0.2.0

### Minor Changes

- [#1](https://github.com/VLK-STUDIO/cue/pull/1) [`af1f1c4`](https://github.com/VLK-STUDIO/cue/commit/af1f1c46325ed94bd9b3a73415fadeb0fec83152) Thanks [@mauroerta](https://github.com/mauroerta)! - Per-instance `open`/`openAsync` with a returned `close`, `OverlayProps.close`, and a typed `openAsync` result (`Promise<R | undefined>`; dismiss is `undefined`).
