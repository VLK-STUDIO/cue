# Kinds and plugins

Cue v2 keeps one environment you call, and refuses to be a UI SDK wrapper or a dialog host. An overlay is a modal, a dialog, or a popover. The stack, the shared backdrop, the scale on the modals behind the front one, dismissal, and focus are plugins with defaults. The core stores instances and plugin results and does not touch `document`. The React binding paints the frame and performs focus. Wrapping UI SDK was rejected because `createDialogController` already opens a dialog, so a second API had nothing to add.
