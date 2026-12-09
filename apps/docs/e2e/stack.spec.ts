import { test, expect } from "@playwright/test";

test("stacked UI SDK dialogs restore focus as the stack closes", async ({ page }) => {
  await page.goto("/docs/stacking");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-cue-root]").first().waitFor();
  const trigger = page.getByRole("button", { name: "Open a modal" });
  await trigger.click();
  const first = page.getByRole("dialog", { name: "Level 1" });
  await expect(first).toBeVisible();
  await expect(trigger).not.toBeFocused();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollHeight <= innerHeight ||
          getComputedStyle(document.documentElement).overflow === "hidden" ||
          getComputedStyle(document.body).overflow === "hidden",
      ),
    )
    .toBe(true);
  const next = first.getByRole("button", { name: "Open another" });
  await next.click();
  const second = page.getByRole("dialog", { name: "Level 2" });
  await expect(second).toBeVisible();
  await expect(first.locator("xpath=..")).toHaveAttribute("inert", "");
  await page.keyboard.press("Tab");
  await expect(second).toContainText("Level 2");
  await expect(second.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(second).not.toBeVisible();
  await expect(first).toBeVisible();
  await expect(next).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(first).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test("an outside press closes the front UI SDK dialog", async ({ page }) => {
  await page.goto("/docs/stacking");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-cue-root]").first().waitFor();
  await page.getByRole("button", { name: "Open a modal" }).click();
  await expect(page.getByRole("dialog", { name: "Level 1" })).toBeVisible();
  await expect(page.locator("[data-cue-backdrop][data-open]")).toHaveAttribute("inert", "");
  await page.mouse.click(10, 10);
  await expect(page.getByRole("dialog", { name: "Level 1" })).not.toBeVisible();
});

test("a portalled menu handles Escape before its containing modal", async ({ page }) => {
  await page.goto("/docs/stacking");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-cue-root]").first().waitFor();
  await page.getByRole("button", { name: "Open a modal" }).click();
  const dialog = page.getByRole("dialog", { name: "Level 1" });
  await dialog.getByRole("button", { name: "More actions" }).click();
  await expect(page.getByRole("menuitem", { name: "Close this modal" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menuitem", { name: "Close this modal" })).not.toBeVisible();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Open another" }).click();
  await expect(page.getByRole("dialog", { name: "Level 2" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Open another" })).not.toBeVisible();
});

test("an outside click dismisses a Cue popover without activating the button beneath it", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-cue-root]").first().waitFor();
  await page.getByRole("button", { name: "Popover" }).click();
  await expect(page.getByRole("button", { name: "Rename" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByRole("button", { name: "Rename" })).not.toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("UI SDK positions a Cue popover and its portalled content remains interactive", async ({
  page,
}) => {
  await page.goto("/docs/kinds");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-cue-root]").first().waitFor();
  const trigger = page.getByRole("button", { name: "Positioned help" });
  await trigger.evaluate((node) => {
    Object.assign(node.style, { position: "fixed", right: "0", bottom: "0", zIndex: "10" });
  });
  await trigger.click();
  const done = page.getByRole("button", { name: "Done" });
  await expect(done).toBeVisible();
  const box = await done.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(1280);
  expect(box!.y + box!.height).toBeLessThanOrEqual(720);
  await done.click();
  await expect(done).not.toBeVisible();
});

test("a protected editor refuses Escape and outside presses", async ({ page }) => {
  await page.goto("/docs/kinds");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-cue-root]").first().waitFor();
  await page.getByRole("button", { name: "Protected editor" }).click();
  const dialog = page.getByRole("dialog", { name: "Unsaved editor" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(page.locator("[data-cue-backdrop][data-open]")).toHaveAttribute("inert", "");
  await page.mouse.click(10, 10);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Discard changes" }).click();
  await expect(dialog).not.toBeVisible();
});

test("independent environments coordinate two modal focus traps", async ({ page }) => {
  await page.goto("/docs/stacking");
  await page.waitForLoadState("networkidle");
  const trigger = page.getByRole("button", { name: "Open workspace" });
  await trigger.click({ timeout: 3000 });
  const workspace = page.getByRole("dialog", { name: "Workspace" });
  const next = workspace.getByRole("button", { name: "Open warning" });
  await next.click();
  const warning = page.getByRole("dialog", { name: "Warning" });
  await expect(warning).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(warning.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(warning).not.toBeVisible();
  await expect(workspace).toBeVisible();
  await expect(next).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(workspace).not.toBeVisible();
  await expect(trigger).toBeFocused();
});
