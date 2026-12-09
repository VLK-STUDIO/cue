import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const given = process.argv[process.argv[2] === "--" ? 3 : 2];

if (given) {
  check(resolve(given));
} else {
  const destination = mkdtempSync(join(tmpdir(), "cue-dist-"));
  try {
    for (const name of ["@vlkoss/cue-core", "@vlkoss/cue"]) {
      run("pnpm", ["--filter", name, "pack", "--pack-destination", destination]);
      run("pnpm", ["test:distribution", "--", join(destination, tarballName(name))]);
    }
  } finally {
    rmSync(destination, { recursive: true, force: true });
  }
}

function tarballName(name) {
  const path =
    name === "@vlkoss/cue" ? "packages/react/package.json" : "packages/core/package.json";
  const manifest = JSON.parse(readFileSync(join(root, path), "utf8"));
  assert.equal(manifest.name, name);
  return name.replace(/^@/, "").replaceAll("/", "-") + "-" + manifest.version + ".tgz";
}

function check(archive) {
  run(process.execPath, [join(root, "scripts/check-packed-tarball.mjs"), archive]);
}

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    timeout: 600_000,
    env: { ...process.env, CI: "1" },
  });
  if (result.error) {
    throw result.error;
  }
  if (result.stdout) {
    process.stdout.write(result.stdout);
  }
  if (result.stderr) {
    process.stderr.write(result.stderr);
  }
  assert.equal(result.status, 0);
}
