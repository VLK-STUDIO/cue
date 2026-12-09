import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const workflow = readFileSync(join(root, ".github/workflows/release.yml"), "utf8");
const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
const config = JSON.parse(readFileSync(join(root, ".changeset/config.json"), "utf8"));
const jobs = Object.fromEntries(
  [...workflow.matchAll(/^  ([\w-]+):\n([\s\S]*?)(?=^  [\w-]+:|$(?![\s\S]))/gm)].map(
    ([, name, body]) => [name, body],
  ),
);
const select = jobs["select-mode"];
const { version, pack, publish } = jobs;

assert.equal(workflow.includes("NPM_TOKEN"), false);
assert.equal(workflow.includes("NODE_AUTH_TOKEN"), false);
assert.equal(workflow.includes("npm stage publish"), false);
assert.equal(config.stagedPublishing, false);
assert.match(workflow, /push:\n    branches:\n      - main/);
assert.match(workflow, /workflow_dispatch:/);
assert.match(workflow, /cancel-in-progress: false/);
assert.ok(select && version && pack && publish, "Release jobs must remain separate.");
assert.match(select, /github\.ref == 'refs\/heads\/main'/);
assert.match(select, /changesets\/action\/select-mode@[a-f0-9]{40}/);
assert.match(version, /needs\.select-mode\.outputs\.mode == 'version'/);
assert.match(version, /changesets\/action\/version@[a-f0-9]{40}/);
assert.match(version, /script: pnpm version-packages/);
assert.match(version, /pull-requests: write/);
assert.match(version, /actions: write/);
assert.match(version, /gh workflow run ci\.yml --ref "\$RELEASE_BRANCH"/);
assert.match(ci, /workflow_dispatch:/);
assert.match(pack, /needs\.select-mode\.outputs\.mode == 'publish'/);
assert.match(pack, /changesets\/action\/pack@[a-f0-9]{40}/);
assert.match(
  pack,
  /publish-plan-artifact-id: \$\{\{ needs\.select-mode\.outputs\.publish-plan-artifact-id \}\}/,
);
assert.match(pack, /pnpm test:versioning/);
assert.match(pack, /pnpm test:distribution -- "\$TARBALL"/);
assert.match(pack, /artifact-ids: \$\{\{ steps\.pack\.outputs\.pack-dir-artifact-id \}\}/);
for (const consumer of [pack, ci]) {
  assert.match(consumer, /actions: read/);
  assert.match(consumer, /github-token: \$\{\{ github\.token \}\}/);
  assert.match(consumer, /changesets\/action\/pack@[a-f0-9]{40}/);
  assert.match(consumer, /artifact-ids: \$\{\{ steps\.pack\.outputs\.pack-dir-artifact-id \}\}/);
  assert.match(consumer, /pnpm test:distribution -- "\$TARBALL"/);
}
assert.match(publish, /needs: pack/);
assert.match(publish, /environment: npm/);
assert.match(publish, /id-token: write/);
assert.match(publish, /pnpm install --frozen-lockfile --ignore-scripts/);
assert.match(publish, /PNPM_CONFIG_IGNORE_SCRIPTS: "true"/);
assert.match(publish, /PNPM_CONFIG_PROVENANCE: "true"/);
assert.match(publish, /changesets\/action\/publish@[a-f0-9]{40}/);
assert.match(
  publish,
  /pack-dir-artifact-id: \$\{\{ needs\.pack\.outputs\.pack-dir-artifact-id \}\}/,
);
assert.equal(publish.includes("pnpm build"), false);
for (const job of [select, version, pack]) {
  assert.equal(job.includes("id-token"), false);
}
for (const job of [select, version, pack, publish]) {
  assert.match(job, /ref: \$\{\{ github\.sha \}\}/);
  assert.match(job, /persist-credentials: false/);
}

console.log(
  "Release workflow versions on main and publishes checked Changesets artifacts with OIDC.",
);
