# Changesets

Versioning for `@vlkoss/cue` and `@vlkoss/cue-core` uses [Changesets](https://github.com/changesets/changesets).

## Add a changeset

When a PR changes a published package, run:

```sh
pnpm changeset
```

Pick the package, choose major, minor, or patch, and write a short summary. Commit the file under `.changeset/`.

## Release

`pnpm version-packages` applies pending changesets, bumps versions, writes changelogs, and refreshes the lockfile. Commit that result. Publishing happens from the GitHub workflow, which stages a tarball for npm approval. See [docs/releases.md](../docs/releases.md).
