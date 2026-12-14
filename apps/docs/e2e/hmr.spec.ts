import { mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test, expect } from "@playwright/test";
import { cueHot } from "@vlkoss/cue/vite";
import { createServer } from "vite";

test("a Vite hot update replaces a definition and retires its old handle", async ({ page }) => {
  const fixture = await realpath(await mkdtemp(join(tmpdir(), "cue-hmr-")));
  await symlink(resolve("node_modules"), join(fixture, "node_modules"), "dir");
  const overlayPath = join(fixture, "overlay.js");
  const overlaySource = (text: string) => `
    import React from "react";
    import { cue } from "./cue.js";
    export const editor = cue.modal("editor", () => React.createElement("p", null, "${text}"));
  `;
  await writeFile(
    join(fixture, "index.html"),
    '<div id="root"></div><script type="module" src="/main.js"></script>',
  );
  await writeFile(
    join(fixture, "cue.js"),
    'import { createCue } from "@vlkoss/cue"; export const cue = createCue();',
  );
  await writeFile(overlayPath, overlaySource("Original overlay"));
  await writeFile(
    join(fixture, "main.js"),
    `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { cue } from "./cue.js";
    import { editor } from "./overlay.js";
    let current = editor;
    window.oldEditor = editor;
    window.hotVersion = 0;
    import.meta.hot.accept("./overlay.js", (module) => { current = module.editor; window.hotVersion++; });
    createRoot(document.getElementById("root")).render(React.createElement(cue.Provider, null,
      React.createElement("button", { onClick: () => current.open() }, "Open editor")));
  `,
  );
  const server = await createServer({
    root: fixture,
    configFile: false,
    plugins: [cueHot({ from: "./cue.js" })],
    cacheDir: join(fixture, ".vite-cache"),
    server: { host: "127.0.0.1", port: 0, fs: { allow: [fixture, resolve("../..")] } },
  });
  try {
    await server.listen();
    await page.goto(server.resolvedUrls!.local[0]!);
    await page.getByRole("button", { name: "Open editor" }).click();
    await expect(page.getByText("Original overlay")).toBeVisible();
    expect(
      await page.evaluate(async () => {
        const url = "/overlay.js?t=1234567890123";
        return (
          (await import(url)).editor === (window as unknown as { oldEditor: unknown }).oldEditor
        );
      }),
    ).toBe(true);
    await expect(page.getByText("Original overlay")).toBeVisible();
    await writeFile(overlayPath, overlaySource("Updated overlay"));
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { hotVersion: number }).hotVersion))
      .toBe(1);
    await expect(page.getByText("Original overlay")).toHaveCount(0);
    expect(
      await page.evaluate(() => {
        try {
          (window as unknown as { oldEditor: { open(): void } }).oldEditor.open();
          return false;
        } catch {
          return true;
        }
      }),
    ).toBe(true);
    await page.getByRole("button", { name: "Open editor" }).click();
    await expect(page.getByText("Updated overlay")).toBeVisible();
  } finally {
    await server.close();
    await rm(fixture, { recursive: true, force: true });
  }
});
