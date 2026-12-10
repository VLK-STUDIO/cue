# Contributing

This repo is a pnpm + Turborepo monorepo for `@vlkoss/cue`. The root [README.md](./README.md) is for people _using_ the package. This file is for people _changing_ it.

## Setup

- Node `>=24`
- pnpm `12.14.0` (`packageManager` in the root `package.json`)

```sh
pnpm install
```

## Layout

| Path                         | Role                                        |
| ---------------------------- | ------------------------------------------- |
| `packages/core`              | `@vlkoss/cue-core` library                  |
| `packages/react`             | `@vlkoss/cue` library                       |
| `packages/typescript-config` | Shared TypeScript config                    |
| `apps/docs`                  | Fumadocs site (landing + docs + live demos) |

Agent skills live under [`.agents/skills/`](./.agents/skills/). See [AGENTS.md](./AGENTS.md) when working with an agent in this repo.

## Scripts

From the repo root:

```sh
pnpm dev          # docs and library watch via turbo
pnpm build        # build packages
pnpm test         # unit tests
pnpm check-types  # typecheck
pnpm lint         # lint
pnpm format       # check formatting
pnpm format:fix   # write formatting
pnpm changeset    # add a changeset for a library change
```

Filter a single package:

```sh
pnpm --filter @vlkoss/cue test
pnpm --filter docs dev
```

## Library workflow

`@vlkoss/cue` source is TypeScript under `packages/react/src`. `@vlkoss/cue-core` source is under `packages/core/src`. Workspace installs resolve that source. Packing rewrites `exports` to `dist/` through `publishConfig`.

```sh
pnpm --filter @vlkoss/cue build
pnpm --filter @vlkoss/cue test
```

## Versioning and publishing

`@vlkoss/cue` and `@vlkoss/cue-core` are versioned with [Changesets](https://github.com/changesets/changesets). The docs app and `@repo/typescript-config` stay private.

### Add a changeset

When a PR changes a published package, run:

```sh
pnpm changeset
```

Select the package, pick major, minor, or patch, write a one-line summary, and commit the new file under `.changeset/`.

### Release

Commit the version on `main`, then stage it from GitHub Actions. A maintainer approves that tarball with npm 2FA before it can be installed. Trusted publisher setup and the approval commands are in [docs/releases.md](./docs/releases.md).

Prepare a version locally with:

```sh
pnpm version-packages
```

That applies pending changesets and refreshes the lockfile. It does not publish.

`pnpm check:release`, `pnpm test:versioning`, and `pnpm test:distribution` check the workflow, a throwaway version bump, and the packed tarballs. Staging still happens only in the GitHub workflow.

## shadcn registry

Single source of truth: `registry.json` plus the files under `registry/`. The Cue registry item installs a client module that calls `createCue()`. That powers:

- GitHub installs: `pnpm dlx shadcn@latest add VLK-STUDIO/cue/cue`
- Hosted installs after docs build: `https://cue.vlkstudio.com/r/cue.json`

`apps/docs/public/r` is **generated** by `pnpm registry:build` (inlined item JSON for the CLI). It is gitignored. Docs `dev` and `build` both regenerate it so the site never serves a stale hand-copied catalog.

## Docs site

Content is MDX in `apps/docs/content/docs`. Live demos use `@vlkoss/cue` from the workspace. Sidebar order is controlled by `meta.json` files (Fumadocs page tree).

```sh
pnpm --filter docs dev
```

## Pull requests

1. Keep changes scoped. Prefer one concern per PR.
2. Add or update tests when behavior changes (`packages/core`, `packages/react`).
3. If the library changed, add a changeset (`pnpm changeset`).
4. Run `pnpm format`, `pnpm lint`, `pnpm check-types`, and `pnpm test` before opening the PR. CI runs those plus `pnpm build` on every pull request and on pushes to `main`.
5. Match existing naming and file layout. Do not invent parallel abstractions next to working ones.

## License

By contributing, you agree your contributions are licensed under the [MIT License](./LICENSE).
