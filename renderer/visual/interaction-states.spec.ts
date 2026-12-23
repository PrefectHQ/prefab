import { expect, test, type Page } from "@playwright/test";
import { screenshot } from "@visualtests/playwright";
import { loadPreviews } from "./previews";

const previews = loadPreviews();

test.use({ viewport: { width: 680, height: 420 }, reducedMotion: "reduce" });

async function mount(page: Page, name: string) {
  const preview = previews.find((preview) => preview.name === name);
  if (!preview) throw new Error(`Missing docs preview: ${name}`);

  await page.goto("/visual/harness.html");
  await page.waitForFunction(() => typeof window.__vtMount === "function");
  await page.evaluate((json) => window.__vtMount!(json, {}), preview.json);
}

test("captures the document menu with a keyboard-focused option", async ({
  page,
}, testInfo) => {
  await mount(page, "components/dropdown-menu/top");
  const trigger = page.getByRole("button", { name: "Document actions" });
  await trigger.press("ArrowDown");

  const menu = page.getByRole("menu");
  await expect(menu).toBeInViewport({ ratio: 1 });
  await expect(menu.getByRole("menuitem", { name: "Rename" })).toBeFocused();
  await expect(menu.getByRole("menuitem", { name: "Publish" })).toBeDisabled();

  const capture = await screenshot(page, "states/dropdown-menu/keyboard-open", {
    testInfo,
  });
  expect(capture.unstable).toBe(false);
});

test("captures an open dialog with keyboard focus", async ({
  page,
}, testInfo) => {
  await mount(page, "components/dialog/basic-usage");
  await page.getByRole("button", { name: "Edit Profile" }).press("Enter");

  const dialog = page.getByRole("dialog", { name: "Crew Profile" });
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByPlaceholder("Arthur Dent")).toBeFocused();

  const capture = await screenshot(page, "states/dialog/keyboard-open", {
    testInfo,
  });
  expect(capture.unstable).toBe(false);
});

test("captures a focused field after reintroducing a validation error", async ({
  page,
}, testInfo) => {
  await mount(page, "components/field/validation");
  const checkbox = page.getByRole("checkbox", {
    name: "I accept the terms of service",
  });
  const error = page.getByText("You must accept the terms to continue.");

  await checkbox.press("Space");
  await expect(checkbox).toBeChecked();
  await expect(error).toBeHidden();
  await checkbox.press("Space");
  await expect(checkbox).toBeFocused();
  await expect(checkbox).toHaveAttribute("aria-invalid", "true");
  await expect(error).toBeVisible();

  const capture = await screenshot(page, "states/field/validation-error", {
    testInfo,
  });
  expect(capture.unstable).toBe(false);
});
