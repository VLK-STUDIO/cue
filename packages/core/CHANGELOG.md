# @vlkoss/cue-core

## 2.1.0

### Minor Changes

- [#14](https://github.com/VLK-STUDIO/cue/pull/14) [`9d912b7`](https://github.com/VLK-STUDIO/cue/commit/9d912b740686c6a700626634f5c8cafa69d9e3b5) Thanks [@mauroerta](https://github.com/mauroerta)! - Open modals, dialogs, and popovers from one environment. The stack shares one backdrop, and modals behind the front one scale down. The card you render owns focus. `@vlkoss/cue/core` re-exports `@vlkoss/cue-core`.

  Dismissal can be refused per definition. Openings support abort signals and close reasons. Named invocation validates inputs against an optional runtime schema. Duplicate names are rejected.

  Named invocations expose close reasons and settle on abort or reset during validation. A definition can opt into hot-module disposal, which invalidates its old handle. Backdrop dismissal targets the front overlay.

## 2.0.0

### Initial release

- Framework-agnostic overlay environment. One stack, kinds, and one shared backdrop.
