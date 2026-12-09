# The stack and the card

Cue keeps one environment you call. An overlay is a modal, a dialog, or a popover. The environment owns the stack, the shared backdrop, the scale on the modals behind the front one, and the default dismissal policy. A definition can refuse a dismissal or leave Escape to its card. A card that handles dismissal reports its reason to Cue and must apply the same policy itself when its library also handles that event.

The card owns focus, the accessible name, page isolation, and scroll locking. Cue makes frames beneath a modal inert while they remain in the stack. The core stores instances and does not touch `document`. The React binding paints the frame and the dim. A manually positioned popover delegates outside presses as well as placement to its card, allowing portalled content to receive events.

Public plugin slots were rejected. The built-in options cover the behavior Cue coordinates, and an overlay can use an established library for its own behavior. Wrapping UI SDK was rejected because `createDialogController` already opens a dialog. Its full modal mode makes Cue's backdrop inert, so UI SDK handles outside presses in the documented integration while Cue renders the dim.
