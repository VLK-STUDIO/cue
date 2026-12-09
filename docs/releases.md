# Versioning and npm releases

The [release workflow](../.github/workflows/release.yml) runs on pushes to `main` and follows the [Changesets trusted-publishing workflow](https://changesets.dev/guide/automating#trusted-publishing):

1. If changesets are waiting, it opens or updates a version PR with package versions, changelogs, and the lockfile.
2. When that PR merges, it tests and packs the unpublished versions, then publishes them to npm in dependency order. `@vlkoss/cue-core` publishes before `@vlkoss/cue`.
3. If every version is already published and tagged, it does nothing.

Publishing uses npm trusted publishing through OIDC. There is no npm token or per-release npm approval. Changesets creates the git tags and GitHub releases after publishing. The workspace root, docs app, and `@repo/typescript-config` remain private.

## Record a change

For a change that npm consumers will see, run:

```sh
pnpm changeset
```

Select `@vlkoss/cue`, `@vlkoss/cue-core`, or both. Choose the bump and describe what changed for someone using the package. Commit the changeset with the code. A bug fix is usually a patch, an addition is usually a minor, and a breaking change needs a deliberate major bump. Docs site and contributor-only edits do not need a changeset. A package README change needs a release because npm updates that page only when a new version is published.

Merge the change into `main`, then review and merge the version PR that Changesets opens. You no longer need to run `pnpm version-packages` yourself. That command remains available for preparing versions locally, and the workflow can publish versions already committed to main without another bump.

Changesets versions the packages independently and formats changes with Oxfmt. Private packages are left alone. `stagedPublishing` is disabled so publishing makes versions available to install immediately.

## One-time setup

1. In GitHub Settings, Actions, General, enable **Allow GitHub Actions to create and approve pull requests**. The version job uses the built-in GitHub token. Because bot-created PRs do not automatically trigger CI, it explicitly dispatches the CI workflow on the version PR branch.
2. Create a GitHub environment named `npm` and limit its deployment branches to `main`. Leave required reviewers unset for fully automatic publishing. Reviewers can be added if you want a GitHub approval before publishing.
3. Configure an npm trusted publisher for each package using the values below. Keep npm account 2FA enabled. No npm token belongs in GitHub secrets.

| Field               | Value       |
| ------------------- | ----------- |
| GitHub organization | VLK-STUDIO  |
| Repository          | cue         |
| Workflow filename   | release.yml |
| Environment         | npm         |
| Allowed operation   | npm publish |

### Switch an existing staging-only publisher

If you followed the previous release setup, change the allowed operation from staging to publishing in each package's npm settings before merging this workflow. A staging-only publisher cannot publish these releases.

With npm 12.2.2, you can also inspect and replace the configuration from the CLI. Sign in with `npm login` first. npm requires your 2FA for trust changes. Only one publisher can exist per package, so revoke the existing configuration by its id before registering the replacement:

```sh
npm trust list @vlkoss/cue-core
npm trust revoke --id CORE_TRUST_ID @vlkoss/cue-core
npm trust github @vlkoss/cue-core --file release.yml --repo VLK-STUDIO/cue --env npm --allow-publish
npm trust list @vlkoss/cue
npm trust revoke --id CUE_TRUST_ID @vlkoss/cue
npm trust github @vlkoss/cue --file release.yml --repo VLK-STUDIO/cue --env npm --allow-publish
```

Skip revocation when no publisher exists. In each package's access settings, you can continue requiring two-factor authentication and disallowing tokens. Trusted publishing supports that setting.

The **Publishing access** radio buttons do not control a trusted publisher's allowed operations. If a release fails with `OIDC permission denied for this action`, inspect the GitHub trusted-publisher entry for the package named in the error. Confirm its repository, workflow, environment, and `npm publish` permission match the table above.

### Bootstrap a package that does not exist on npm

Trusted publishers attach to existing packages. If `@vlkoss/cue-core` already shows `0.0.0-stage` or a published version on npm, skip this bootstrap and configure its publisher above.

For a new package, first build and pack the committed version, then create a separate bootstrap prerelease. Replace `2.0.0` below if the committed version has changed:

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

Leave the bootstrap stage unapproved and register the trusted publisher with `--allow-publish`. Keep the stage until CI publishes the stable version. Rejecting the only stage before any version is published can remove the package and its publisher. npm also expires a new publisher if its first successful publish does not happen within two days.

After the stable version is on npm, reject the bootstrap stage with `npm stage reject BOOTSTRAP_STAGE_ID` and verify the publisher with `npm trust list @vlkoss/cue-core`. Use the bootstrap stage id, not a stable release id.

## Validation and retries

The release workflow uses Changesets Action 2.1.2 with Changesets CLI 3.1.0. Its mode selection, version PR, packing, and publishing run in separate jobs. Every job checks out the triggering commit. Only the publish job has `id-token: write`.

Before publishing, the pack job checks format, lint, types, unit tests, browser tests, production builds, and versioning. It uses `pnpm changeset pack` to write the publish plan and unpublished tarballs to a local directory, then installs those tarballs in clean npm and pnpm consumers. Only after inspection passes does it upload that directory. The publish job consumes that artifact, with lifecycle scripts disabled, and publishes packages in the order Changesets calculates from their dependencies.

Run these locally when changing the release tooling:

```sh
pnpm check:release
pnpm test:versioning
pnpm test:distribution
```

The versioning fixture checks package bumps, changelogs, the lockfile, and rejection of pending changesets before publishing. The distribution check also exercises the explicit tarball command used by the workflow. Regular CI runs the same Changesets pack and local inspection commands as the release job. Inspection uses the files already on the runner, avoiding a download immediately after upload.

To retry a release after fixing its code or npm trust settings, start a new **Release** workflow on `main`. There are no package or version inputs. Changesets skips versions already on npm and publishes the remaining versions. A new run also uses the current code; rerunning an old failed job keeps its old commit and saved publish plan.

Merging this workflow will trigger publication of the already-committed `2.0.0` versions, provided npm trust is configured and validation passes.

Official references: [Changesets automation](https://changesets.dev/guide/automating), [Changesets actions](https://github.com/changesets/action/tree/v2.1.2), [npm trusted publishers](https://docs.npmjs.com/trusted-publishers/), and [npm trust](https://docs.npmjs.com/cli/v12/commands/npm-trust/).
