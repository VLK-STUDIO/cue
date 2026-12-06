import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const workflow = readFileSync(join(root, ".github/workflows/release.yml"), "utf8");
const validate = workflow.split("\n  stage:\n")[0]?.split("\n  validate:\n")[1];
const stage = workflow.split("\n  stage:\n")[1];

assert.equal(workflow.includes("NPM_TOKEN"), false);
assert.equal(workflow.includes("NODE_AUTH_TOKEN"), false);
assert.equal(workflow.includes("changesets/action"), false);
assert.equal(workflow.includes("changeset publish"), false);
assert.equal(workflow.includes("npm publish"), false);
assert.match(workflow, /npm stage publish /);
assert.match(workflow, /pnpm test:versioning/);
assert.match(workflow, /pnpm test:distribution --/);
assert.match(workflow, /--ignore-scripts/);
assert.match(workflow, /environment: npm/);
assert.equal(workflow.includes("id-token: write"), true);
assert.match(workflow, /github\.ref == 'refs\/heads\/main'/);
assert.ok(validate, "Release workflow must contain a validate job.");
assert.ok(stage, "Release workflow must contain a stage job.");
assert.equal(validate.includes("id-token"), false);
assert.equal(stage.includes("actions/checkout"), false);
assert.equal(stage.includes("pnpm install"), false);
assert.match(stage, /id-token: write/);
assert.match(stage, /environment: npm/);
assert.match(stage, /npm stage publish /);

console.log("Release workflow stages one tarball with OIDC.");
