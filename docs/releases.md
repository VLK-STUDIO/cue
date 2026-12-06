# Versioning and npm releases

Changesets records package versions and changelogs. The [release workflow](../.github/workflows/release.yml) checks a committed version on main, packs that package, and stages the tarball with npm trusted publishing. A maintainer approves the staged version with 2FA before anyone can install it.

The workspace root, the docs app, and `@repo/typescript-config` stay private. `@vlkoss/cue` and `@vlkoss/cue-core` are the packages this workflow can stage. [@vlkoss/cue@1.1.1 is already on npm](https://www.npmjs.com/package/@vlkoss/cue). `@vlkoss/cue-core` is new, so its first release uses the bootstrap below. Later releases skip that bootstrap.

## Record a change

For a change that npm consumers will see, run:

```sh
pnpm changeset
```

Select `@vlkoss/cue`, `@vlkoss/cue-core`, or both. Choose the bump, and describe what changed for someone using the package. Commit the `.changeset` file with the code. A bug fix is usually a patch. An addition is usually a minor. A breaking change needs a deliberate major bump. Docs site and contributor-only edits do not need a changeset.

Prepare the release on a clean tree:

```sh
pnpm version-packages
pnpm format
pnpm lint
pnpm check-types
pnpm test
pnpm build
```

Review and commit the version bumps, changelogs, and lockfile. Each staged release needs a version that is not on the registry yet. Changesets 3.1 exits with code 1 when no release notes are waiting. A package README change needs a release too, because npm refreshes the package page README only when a new version is published.

The Changesets config uses public access, versions packages independently, formats with Oxfmt, and leaves commits and tags to you. Private packages are left alone. `stagedPublishing` is enabled. The workflow still calls `npm stage publish` on one tarball. Leave `changeset publish` unused. It can create git tags during staging.

Run these before you stage a release. Staging still happens only in the GitHub workflow:

```sh
pnpm check:release
pnpm test:versioning
pnpm test:distribution
```

`check:release` reads the workflow file. `test:versioning` copies the repo, applies a throwaway changeset, and runs the workflow's pending-changeset gate. `test:distribution` packs both packages and installs each tarball with npm and pnpm.

## One-time setup

1. On npm, confirm you can publish both packages, and turn on account 2FA. Use npm 12.2.2 for the commands below. Sign in on your machine with `npm login` and finish its browser authentication.
2. On GitHub, open Settings, then Environments, and create an environment named `npm`. Limit deployment branches to `main`. GitHub secrets stay empty of npm tokens. Reviewers on the environment are optional. npm approval is the release gate.
3. `release.yml` has to be on `main` before you register it as the trusted workflow.

### Bootstrap `@vlkoss/cue-core`

Trusted publishers attach only to a package that already exists on npm. `@vlkoss/cue` already exists. Use this bootstrap for `@vlkoss/cue-core`.

Build and pack the committed version, then make a separate bootstrap prerelease in a temporary directory. Replace `2.0.0` below if `packages/core/package.json` has moved on:

```sh
pnpm install --frozen-lockfile
pnpm build
mkdir -p /tmp/cue-release
pnpm --filter @vlkoss/cue-core pack --pack-destination /tmp/cue-release
node scripts/check-packed-tarball.mjs /tmp/cue-release/vlkoss-cue-core-2.0.0.tgz
CUE_BOOTSTRAP_DIR=$(mktemp -d)
tar -xzf /tmp/cue-release/vlkoss-cue-core-2.0.0.tgz -C "$CUE_BOOTSTRAP_DIR" --strip-components=1
npm --prefix "$CUE_BOOTSTRAP_DIR" version 2.0.0-bootstrap.0 --no-git-tag-version --ignore-scripts
npm pack "$CUE_BOOTSTRAP_DIR" --ignore-scripts --pack-destination /tmp/cue-release
rm -r -- "$CUE_BOOTSTRAP_DIR"
npm stage publish /tmp/cue-release/vlkoss-cue-core-2.0.0-bootstrap.0.tgz --access public --tag bootstrap --ignore-scripts
npm stage list @vlkoss/cue-core
```

Staging a new package creates a registry placeholder. The staged tarball stays unavailable until someone approves it. Leave this bootstrap stage unapproved, and save its stage id.

Keep that stage until CI has published the stable version. Rejecting the only staged version before any version is published can remove the package and its trusted publisher.

### Trusted publisher

In the npm settings for each package, add a GitHub trusted publisher with these values:

| Field               | Value                  |
| ------------------- | ---------------------- |
| GitHub organization | VLK-STUDIO             |
| Repository          | cue                    |
| Workflow filename   | release.yml            |
| Environment         | npm                    |
| Allowed operation   | npm stage publish only |

```sh
npm trust github @vlkoss/cue --file release.yml --repo VLK-STUDIO/cue --env npm --allow-stage-publish
npm trust github @vlkoss/cue-core --file release.yml --repo VLK-STUDIO/cue --env npm --allow-stage-publish
npm trust list @vlkoss/cue
npm trust list @vlkoss/cue-core
```

Finish 2FA in the browser. In each package's access settings, require two-factor authentication and disallow tokens. OIDC staging still works with that setting.

`@vlkoss/cue` can be trusted as soon as `release.yml` is on `main`. `@vlkoss/cue-core` can be trusted after the bootstrap stage exists. npm drops a new trusted publisher if the first successful publish does not happen within two days. Create the trust close to that first CI release, and create it again if it expires.

## Stage and approve

1. Commit the version and changelog on `main`. The workflow refuses a pending changeset, a prerelease version, a version already on npm, or any branch other than `main`.
2. In GitHub Actions, select Stage npm release, run it on `main`, and enter the package plus the exact committed version.
3. The validate job runs format, lint, types, tests, the build, and the versioning fixture. It packs the selected package, checks that tarball in clean npm and pnpm consumers, and uploads it. The `npm` environment job downloads that artifact and runs `npm stage publish` with OIDC. Only that job has `id-token: write`. It does not install the workspace, and it does not run package lifecycle scripts.
4. Read the stage id from the job log or from npm. Inspect the staged package, then approve it:

```sh
npm stage list @vlkoss/cue
npm stage view STAGE_ID
npm stage download STAGE_ID
npm stage approve STAGE_ID
```

Use the package you staged in `npm stage list`. Approval needs a maintainer's 2FA. Staging from this public repository adds provenance. If a run fails, look at existing staged versions before starting another run. A successful stage is waiting for approval.

`@vlkoss/cue` depends on the committed `@vlkoss/cue-core` version. When both versions are new, stage and approve `@vlkoss/cue-core` first.

After npm shows the version, tag the commit the workflow used:

```sh
git tag @vlkoss/cue@RELEASE_VERSION RELEASE_COMMIT_SHA
git push origin refs/tags/@vlkoss/cue@RELEASE_VERSION
```

Use the same form for `@vlkoss/cue-core`. Use the workflow commit, not whatever `main` points at later. Write GitHub release notes only after npm shows the version.

After the first stable `@vlkoss/cue-core` is on npm, reject the bootstrap stage and check that the trusted publisher is still there:

```sh
npm stage reject BOOTSTRAP_STAGE_ID
npm trust list @vlkoss/cue-core
```

Rejection needs 2FA. Use the bootstrap stage id, not the stable release id.

Official references: [npm trusted publishers](https://docs.npmjs.com/trusted-publishers/), [npm staging](https://docs.npmjs.com/cli/v12/commands/npm-stage/), [npm trust](https://docs.npmjs.com/cli/v12/commands/npm-trust/), [npm README updates](https://docs.npmjs.com/about-package-readme-files/), and [Changesets](https://changesets.dev).
