# docs

This is a Tanstack Start application generated with
[Create Fumadocs](https://github.com/fuma-nama/fumadocs).

The docs app mounts one Cue environment and opens its modals, dialogs, and popovers from the examples.

Run development server:

```bash
npm run dev
# or
pnpm dev
# or
yarn dev
```

# Browser tests

Install the browser once with `pnpm --filter docs exec playwright install chromium`, then run `pnpm --filter docs test:e2e`.
