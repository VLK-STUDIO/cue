# Cue

An environment of overlays a caller can open. Each overlay has a kind: it blocks the page, floats beside it, or anchors to an element.

## Language

**Cue environment**:
An isolated set of overlay definitions and overlay instances.
_Avoid_: overlay manager, dialog host

**Overlay**:
A window a Cue environment can open.
_Avoid_: modal, dialog (as the name for every overlay)

**Modal**:
An overlay that blocks the rest of the page.
_Avoid_: dialog, when the page behind it still takes input

**Dialog**:
An overlay that floats above the page while the page still takes input.
_Avoid_: modal

**Popover**:
An overlay anchored to an element. An outside press closes it.
_Avoid_: menu, dropdown

**Overlay definition**:
A named overlay in a Cue environment, with one kind and UI supplied by its author.
_Avoid_: modal component, dialog component

**Overlay instance**:
One opening of an overlay definition.

**Stack**:
The overlay instances in one Cue environment, ordered from back to front. An instance stays in the stack while it exits.

**Shared backdrop**:
The single dim shared by the overlay instances in a Cue environment when at least one contributes it.
_Avoid_: scrim, overlay
