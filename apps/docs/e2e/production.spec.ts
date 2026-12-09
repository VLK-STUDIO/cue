import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("stacked UI SDK modals have opaque surfaces in both themes", async ({ page }) => {
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto("/docs/stacking");
    await page.waitForLoadState("networkidle");
    await page.locator("[data-cue-root]").first().waitFor();
    await page.getByRole("button", { name: "Open a modal" }).click();
    const first = page.getByRole("dialog", { name: "Level 1" });
    const surface = theme === "light" ? "rgb(255, 255, 255)" : "rgb(23, 23, 23)";
    await expect(first).toHaveCSS("background-color", surface);
    await first.getByRole("button", { name: "Open another" }).click();
    const second = page.getByRole("dialog", { name: "Level 2" });
    await expect(second).toHaveCSS("background-color", surface);
    await second.getByRole("button", { name: "More actions" }).click();
    await expect(page.getByRole("menu")).toHaveCSS("background-color", surface);
  }
});

test("the documented starter styles a stacked UI SDK dialog", async ({ page }) => {
  const guide = readFileSync(new URL("../content/docs/ui-sdk.mdx", import.meta.url), "utf8");
  const starter = guide.match(/```css\n([\s\S]*?)\n```/)?.[1];
  expect(starter).toBeTruthy();

  const cueStyles = readFileSync(
    new URL("../../../packages/react/styles.css", import.meta.url),
    "utf8",
  );
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto("/docs/stacking");
    await page.waitForLoadState("networkidle");
    await page.locator("[data-cue-root]").first().waitFor();
    await page.getByRole("button", { name: "Open a modal" }).click();
    const first = page.getByRole("dialog", { name: "Level 1" });
    await expect(first).toBeVisible();
    await page.locator('link[rel="stylesheet"]').evaluateAll((links) => {
      for (const link of links) (link as HTMLLinkElement).disabled = true;
    });
    await page.addStyleTag({ content: `${cueStyles}\n${starter}` });
    const surface = theme === "light" ? "rgb(255, 255, 255)" : "rgb(24, 24, 27)";
    await expect(first).toHaveCSS("background-color", surface);
    await first.getByRole("button", { name: "Open another" }).click();
    await expect(page.getByRole("dialog", { name: "Level 2" })).toHaveCSS(
      "background-color",
      surface,
    );
  }
});
