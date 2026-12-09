import { expect, test } from "@playwright/test";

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
