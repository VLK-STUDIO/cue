import { expect, test } from "@playwright/test";

test("the landing editor saves a typed result", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open a dialog", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Edit Northwind", exact: true });
  await expect(editor).toBeVisible();
  await editor.getByRole("textbox", { name: "Project name" }).fill("Northstar");
  await editor.getByRole("button", { name: "Save project" }).click();
  await expect(editor).not.toBeVisible();
  await expect(page.getByText("Saved as Northstar", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Documentation", exact: true }).click();
  await expect(page).toHaveURL(/\/docs$/);
});

test("the landing editor stacks discard confirmation and keeps edits when canceled", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open a dialog", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Edit Northwind", exact: true });
  await expect(editor).toBeVisible();
  await editor.getByRole("textbox", { name: "Project name" }).fill("Northstar");
  await editor.getByRole("button", { name: "Discard…" }).click();
  const confirm = page.getByRole("dialog", { name: "Discard your changes?" });
  await expect(confirm).toBeVisible();
  await expect(page.locator('[data-cue-frame][data-kind="modal"]')).toHaveCount(2);
  await confirm.getByRole("button", { name: "Keep editing" }).click();
  await expect(confirm).not.toBeVisible();
  await expect(editor).toBeVisible();
  await expect(editor.getByRole("textbox", { name: "Project name" })).toHaveValue("Northstar");
});

test("code and named invocation open the same editor", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".cue-home-code .shiki").first()).toBeVisible();
  await page.getByRole("button", { name: "Run example" }).click();
  const editor = page.getByRole("dialog", { name: "Edit Northwind", exact: true });
  await expect(editor).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(editor).not.toBeVisible();
  await expect(page.getByText("No changes saved.")).toBeVisible();
  await page.getByRole("button", { name: "Open by name" }).click();
  await expect(editor).toBeVisible();
  await editor.getByRole("button", { name: "Discard…" }).click();
  await page.getByRole("button", { name: "Discard changes", exact: true }).click();
  await expect(editor).not.toBeVisible();
  await expect(page.getByText("No changes saved.")).toBeVisible();
});

test("a browser agent discovers, validates and invokes the demo", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => Boolean(window.cueDemo));
  const catalog = await page.evaluate(() => window.cueDemo!.catalog());
  expect(catalog.map((entry) => entry.name)).toEqual(["edit-project"]);
  const error = await page.evaluate(async () => {
    try {
      await window.cueDemo!.invoke("edit-project", { name: 42 });
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  });
  expect(error).toContain("Expected a project name");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const result = page.evaluate(() =>
    window.cueDemo!.invoke("edit-project", { name: "Agent project" }),
  );
  const editor = page.getByRole("dialog", { name: "Edit Agent project", exact: true });
  await expect(editor).toBeVisible();
  await editor.getByRole("textbox", { name: "Project name" }).fill("Human decision");
  await editor.getByRole("button", { name: "Save project" }).click();
  expect(await result).toEqual({ name: "Human decision" });
  await expect(page.getByText("Saved as Human decision", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Documentation", exact: true }).click();
  await expect(page).toHaveURL(/\/docs$/);
  await page.waitForFunction(() => typeof window.cueDemo === "undefined");
});

test("v1 docs paths redirect to the current pages", async ({ page }) => {
  await page.goto("/docs/shadcn");
  await expect(page).toHaveURL(/\/docs\/base-ui$/);
  await expect(page.getByRole("heading", { name: "Base UI and shadcn" })).toBeVisible();

  await page.goto("/docs/examples/stacking");
  await expect(page).toHaveURL(/\/docs\/stacking$/);

  await page.goto("/docs/examples/open-async");
  await expect(page).toHaveURL(/\/docs$/);

  await page.goto("/docs/customization");
  await expect(page).toHaveURL(/\/docs\/api$/);
});

test("one definition opens from a row, a command, and an agent", async ({ page }) => {
  await page.goto("/docs/project");
  await page.waitForLoadState("networkidle");

  await page.getByRole("button", { name: "Edit Northwind" }).click();
  const editor = page.getByRole("dialog", { name: "Edit Northwind" });
  await expect(editor).toBeVisible();
  await expect(page.getByText("edit-project  modal  1 open")).toBeVisible();
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(editor).not.toBeVisible();
  await expect(page.getByText("Saved Northwind")).toBeVisible();

  await page.getByRole("textbox", { name: "Command" }).fill("edit northwind");
  await page.getByRole("button", { name: "Run" }).click();
  await expect(editor).toBeVisible();
  await expect(page.getByText("From the command")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(editor).not.toBeVisible();
  await expect(page.getByText("Closed")).toBeVisible();

  await page.getByRole("button", { name: "Ask the agent" }).click();
  await expect(editor).toBeVisible();
  await expect(page.getByText("From the agent")).toBeVisible();
  await editor.getByRole("button", { name: "Delete" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete Northwind?" });
  await expect(confirm).toBeVisible();
  await expect(page.getByText("confirm-delete  modal  1 open")).toBeVisible();
  await expect(page.getByText("edit-project  modal  1 open")).toBeVisible();
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(confirm).not.toBeVisible();
  await expect(editor).toBeVisible();
});

test("a Base UI dialog stays in the Cue frame", async ({ page }) => {
  await page.goto("/docs/base-ui");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Open Base UI dialog" }).click();
  const dialog = page.getByRole("dialog", { name: "Rename Northwind" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("xpath=ancestor::*[@data-cue-frame]")).toHaveCount(1);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText("Renamed to Northwind")).toBeVisible();

  await page.getByRole("button", { name: "Open Base UI dialog" }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText("Left closed")).toBeVisible();
});
