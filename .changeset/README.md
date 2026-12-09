# Changesets

Versioning for `@vlkoss/cue` and `@vlkoss/cue-core` uses [Changesets](https://github.com/changesets/changesets).

## Add a changeset

When a PR changes a published package, run:

```sh
pnpm changeset
```

Pick the package, choose major, minor, or patch, and write a short summary. Commit the file under `.changeset/`.

## Release

Pushes to `main` run the release workflow. Changesets opens or updates a version PR with package bumps, changelogs, and the lockfile. Merge that PR to publish the new versions to npm automatically. See [docs/releases.md](../docs/releases.md) for the trusted-publisher setup and retry instructions.
