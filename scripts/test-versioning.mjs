import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const fixture = mkdtempSync(join(tmpdir(), "cue-versioning-"));
const originalCue = readVersion(root, "packages/react/package.json");
const originalCore = readVersion(root, "packages/core/package.json");

try {
  const paths = run({
    command: "git",
    args: ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    cwd: root,
  })
    .stdout.split("\0")
    .filter(Boolean);
  for (const path of new Set(paths)) {
    if (/^\.changeset\/[^/]+\.md$/.test(path) && path !== ".changeset/README.md") {
      continue;
    }
    const target = join(fixture, path);
    const source = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    if (lstatSync(source).isSymbolicLink()) {
      symlinkSync(readlinkSync(source), target);
    } else {
      copyFileSync(source, target);
    }
  }
  const manifest = readFileSync(join(fixture, "package.json"), "utf8");
  run({ command: "git", args: ["init", "-b", "main"], cwd: fixture });
  run({ command: "git", args: ["add", "."], cwd: fixture });
  commitFixture(fixture);
  run({
    command: "pnpm",
    args: ["install", "--frozen-lockfile"],
    cwd: fixture,
    timeout: 300_000,
  });
  writeFileSync(
    join(fixture, ".changeset/fixture.md"),
    '---\n"@vlkoss/cue": patch\n"@vlkoss/cue-core": patch\n---\n\nPreserve a consumer-visible fixture guarantee.\n',
  );
  run({ command: "pnpm", args: ["version-packages"], cwd: fixture, timeout: 180_000 });
  assert.equal(readVersion(fixture, "packages/react/package.json"), bumpPatch(originalCue));
  assert.equal(readVersion(fixture, "packages/core/package.json"), bumpPatch(originalCore));
  for (const changelog of ["packages/react/CHANGELOG.md", "packages/core/CHANGELOG.md"]) {
    assert(
      readFileSync(join(fixture, changelog), "utf8").includes(
        "Preserve a consumer-visible fixture guarantee.",
      ),
    );
  }
  assert.equal(readFileSync(join(fixture, "package.json"), "utf8"), manifest);
  assert.equal(
    run({ command: "git", args: ["rev-list", "--count", "HEAD"], cwd: fixture }).stdout.trim(),
    "1",
  );
  assert.equal(run({ command: "git", args: ["tag", "--list"], cwd: fixture }).stdout.trim(), "");
  const cueVersion = readVersion(fixture, "packages/react/package.json");
  const coreVersion = readVersion(fixture, "packages/core/package.json");
  const empty = run({
    command: "pnpm",
    args: ["version-packages"],
    cwd: fixture,
    status: 1,
    timeout: 180_000,
  });
  assert((empty.stdout + empty.stderr).includes("No unreleased changesets found."));
  assert.equal(readVersion(fixture, "packages/react/package.json"), cueVersion);
  assert.equal(readVersion(fixture, "packages/core/package.json"), coreVersion);
  run({
    command: "pnpm",
    args: ["install", "--frozen-lockfile"],
    cwd: fixture,
    timeout: 300_000,
  });
  assert.equal(readVersion(root, "packages/react/package.json"), originalCue);
  assert.equal(readVersion(root, "packages/core/package.json"), originalCore);
  run({ command: "git", args: ["add", "."], cwd: fixture });
  commitFixture(fixture);
  run({ command: "git", args: ["checkout", "--detach"], cwd: fixture });
  run({ command: "git", args: ["branch", "-D", "main"], cwd: fixture });
  checkReleaseVersioning({ directory: fixture });
  writeFileSync(
    join(fixture, ".changeset/pending.md"),
    '---\n"@vlkoss/cue": patch\n---\n\nKeep an unapplied committed release note visible to CI.\n',
  );
  run({ command: "git", args: ["add", ".changeset/pending.md"], cwd: fixture });
  commitFixture(fixture);
  run({ command: "git", args: ["branch", "-D", "main"], cwd: fixture });
  const pending = checkReleaseVersioning({ directory: fixture, status: 1 });
  assert((pending.stdout + pending.stderr).includes("Apply pending changesets before publishing."));
  console.log(
    "Versioning fixture passed: package bumps, changelogs, frozen lockfile, private root, no automatic commits or tags, and the release gate sees a committed pending note.",
  );
} finally {
  rmSync(fixture, { recursive: true, force: true });
}

function readVersion(directory, packagePath) {
  return JSON.parse(readFileSync(join(directory, packagePath), "utf8")).version;
}

function bumpPatch(version) {
  const [major, minor, patch] = version.split(".");
  return major + "." + minor + "." + (Number(patch) + 1);
}

function commitFixture(directory) {
  run({
    command: "git",
    args: [
      "-c",
      "commit.gpgsign=false",
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.test",
      "commit",
      "-m",
      "Fixture",
    ],
    cwd: directory,
  });
}

function checkReleaseVersioning({ directory, status = 0 }) {
  const workflow = readFileSync(join(root, ".github/workflows/release.yml"), "utf8");
  const block = workflow.match(
    /      - name: Check versioning is complete\n        run: \|\n((?:          [^\n]*\n)+)/,
  )?.[1];
  assert.ok(block, "Release workflow must contain the versioning check.");
  return run({
    command: "bash",
    args: ["-e", "-c", block.replace(/^ {10}/gm, "")],
    cwd: directory,
    status,
    env: { ...process.env, RUNNER_TEMP: directory },
  });
}

function run({ command, args, cwd, status = 0, env = process.env, timeout = 60_000 }) {
  const result = spawnSync(command, args, { cwd, env, encoding: "utf8", timeout });
  if (result.error) {
    throw result.error;
  }
  assert.equal(result.status, status, result.stdout + result.stderr);
  return result;
}
