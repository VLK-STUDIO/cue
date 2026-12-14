import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const archive = resolve(process.argv[2] ?? "");
const temporary = mkdtempSync(join(tmpdir(), "cue-pack-"));

const packages = {
  "@vlkoss/cue": "packages/react/package.json",
  "@vlkoss/cue-core": "packages/core/package.json",
};

try {
  assert.ok(process.argv[2], "Pass the packed tarball path.");
  const files = tar(["-tzf", archive]).trim().split("\n");
  const manifest = JSON.parse(tar(["-xOf", archive, "package/package.json"]));
  const workspacePath = packages[manifest.name];
  assert.ok(workspacePath, "Tarball must be @vlkoss/cue or @vlkoss/cue-core.");
  const workspace = readPackage(workspacePath);
  assert.equal(manifest.name, workspace.name);
  assert.equal(manifest.version, workspace.version);
  assert.equal(manifest.license, "MIT");
  assert.notEqual(manifest.private, true);
  assert.equal(manifest.exports["."].import, "./dist/index.js");
  assert.equal(manifest.exports["."].types, "./dist/index.d.ts");
  assert.equal(JSON.stringify(manifest).includes("workspace:"), false);
  assert.ok(files.includes("package/dist/index.js"));
  assert.ok(files.includes("package/dist/index.d.ts"));
  assert.ok(files.includes("package/README.md"));
  assert.ok(files.includes("package/CHANGELOG.md"));
  assert.ok(files.includes("package/LICENSE"));
  assert.equal(
    files.some((file) => file.endsWith(".map")),
    false,
  );
  assert.equal(
    tar(["-xOf", archive, "package/LICENSE"]),
    readFileSync(join(root, "LICENSE"), "utf8"),
  );
  for (const file of files.filter((name) => name.startsWith("package/dist/"))) {
    assert.equal(tar(["-xOf", archive, file]).includes("/Users/"), false, file);
  }
  assert.ok(
    files.every((file) =>
      /^package\/(?:package\.json|README\.md|LICENSE|CHANGELOG\.md|styles\.css|dist\/.+\.(?:js|d\.ts))$/.test(
        file,
      ),
    ),
    files.join("\n"),
  );

  if (manifest.name === "@vlkoss/cue") {
    const core = readPackage("packages/core/package.json");
    assert.equal(manifest.dependencies["@vlkoss/cue-core"], core.version);
    assert.equal(manifest.exports["./vite"].import, "./dist/vite.js");
    assert.equal(manifest.exports["./vite"].types, "./dist/vite.d.ts");
    assert.ok(files.includes("package/dist/vite.js"));
    assert.ok(files.includes("package/dist/vite.d.ts"));
    assert.equal(manifest.exports["./styles.css"], "./styles.css");
    assert.equal(manifest.exports["./core"].import, "./dist/core.js");
    assert.equal(manifest.exports["./core"].types, "./dist/core.d.ts");
    assert.ok(files.includes("package/styles.css"));
    assert.ok(files.includes("package/dist/core.js"));
    assert.equal(
      tar(["-xOf", archive, "package/dist/core.js"]).includes('from "@vlkoss/cue-core"'),
      true,
    );
    installConsumer({
      archive,
      dependency: packWorkspace("@vlkoss/cue-core", temporary),
      peers: true,
    });
  } else {
    assert.equal(files.includes("package/styles.css"), false);
    assert.equal(manifest.dependencies, undefined);
    installConsumer({ archive, peers: false });
  }

  console.log(
    "Packed " + manifest.name + "@" + manifest.version + " and installed it with npm and pnpm.",
  );
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

function readPackage(path) {
  return JSON.parse(readFileSync(join(root, path), "utf8"));
}

function tar(args) {
  return run("tar", args, temporary);
}

function packWorkspace(name, destination) {
  run("pnpm", ["--filter", name, "pack", "--pack-destination", destination], root);
  const filename = readdirSync(destination).find((entry) => entry.endsWith(".tgz"));
  assert.ok(filename, "Packing " + name + " did not produce a tarball.");
  return join(destination, filename);
}

function installConsumer({ archive, dependency, peers }) {
  const specifier = packageName(archive);
  const imported =
    specifier === "@vlkoss/cue"
      ? 'import { createCue } from "@vlkoss/cue"; import { createEnvironment } from "@vlkoss/cue/core"; if (typeof createCue !== "function" || typeof createEnvironment !== "function") process.exit(1);'
      : 'import { createEnvironment } from "@vlkoss/cue-core"; if (typeof createEnvironment !== "function") process.exit(1);';
  for (const manager of ["npm", "pnpm"]) {
    const cwd = join(temporary, manager + "-" + specifier.replaceAll("/", "-"));
    run("mkdir", [cwd], temporary);
    const dependencies = { [specifier]: "file:" + archive };
    if (dependency) {
      copyFileSync(dependency, join(cwd, "cue-core.tgz"));
      dependencies["@vlkoss/cue-core"] = "file:./cue-core.tgz";
    }
    if (peers) {
      const docs = readPackage("apps/docs/package.json");
      dependencies.react = docs.dependencies.react;
      dependencies["react-dom"] = docs.dependencies["react-dom"];
    }
    const manifest = {
      name: "cue-consumer",
      private: true,
      type: "module",
      dependencies,
    };
    if (dependency) {
      manifest.overrides = { "@vlkoss/cue-core": "file:./cue-core.tgz" };
    }
    writeFileSync(join(cwd, "package.json"), JSON.stringify(manifest));
    if (manager === "pnpm" && dependency) {
      writeFileSync(
        join(cwd, "pnpm-workspace.yaml"),
        'overrides:\n  "@vlkoss/cue-core": "file:./cue-core.tgz"\n',
      );
    }
    const args =
      manager === "npm"
        ? ["install", "--ignore-scripts", "--no-fund", "--no-audit"]
        : ["install", "--ignore-scripts"];
    run(manager, args, cwd);
    run("node", ["--input-type=module", "-e", imported], cwd);
  }
}

function packageName(archive) {
  return JSON.parse(tar(["-xOf", archive, "package/package.json"])).name;
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    timeout: 180_000,
    env: { ...process.env, CI: "1" },
  });
  if (result.error) {
    throw result.error;
  }
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return result.stdout;
}
