---
"@vlkoss/cue": major
"@vlkoss/cue-core": minor
---

Open modals, dialogs, and popovers from one environment. The stack shares one backdrop, and modals behind the front one scale down. The card you render owns focus. `@vlkoss/cue/core` re-exports `@vlkoss/cue-core`.

Dismissal can be refused per definition. Openings support abort signals and close reasons. Named invocation validates inputs against an optional runtime schema. Duplicate names are rejected.

Named invocations expose close reasons and settle on abort or reset during validation. A definition can opt into hot-module disposal, which invalidates its old handle. Backdrop dismissal targets the front overlay.
