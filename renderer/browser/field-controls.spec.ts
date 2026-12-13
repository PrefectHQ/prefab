import { expect, test, type Page } from "@playwright/test";
import type { ComponentNode } from "../src/renderer";

async function show(
  page: Page,
  view: ComponentNode,
  state?: Record<string, unknown>,
) {
  await page.goto(
    `/#preview:${encodeURIComponent(JSON.stringify({ view, state }))}`,
  );
}

test("disables nested controls and choice-card clicks until the group is enabled", async ({
  page,
}) => {
  await show(
    page,
    {
      type: "Column",
      children: [
        {
          type: "Button",
          label: "Toggle lock",
          onClick: { action: "toggleState", key: "locked" },
        },
        {
          type: "Field",
          disabled: "{{ locked }}",
          children: [
            {
              type: "Field",
              children: [
                { type: "Input", name: "reason", placeholder: "Reason" },
                { type: "Checkbox", name: "accepted", label: "Accept" },
                {
                  type: "Checkbox",
                  name: "fixed",
                  label: "Always locked",
                  disabled: true,
                },
              ],
            },
          ],
        },
        {
          type: "ChoiceCard",
          disabled: "{{ locked }}",
          children: [
            { type: "FieldTitle", content: "Publish" },
            { type: "Switch", id: "publish", name: "publish" },
          ],
        },
        { type: "Button", label: "After fields" },
      ],
    },
    { locked: true },
  );
  const lock = page.getByRole("button", { name: "Toggle lock" });
  const checkbox = page.getByRole("checkbox", { name: "Accept" });
  const cardTitle = page.getByText("Publish", { exact: true });
  const toggle = page.getByRole("switch", { name: "Publish" });
  const input = page.getByPlaceholder("Reason");

  await expect(input).toBeDisabled();
  await expect(checkbox).toBeDisabled();
  await expect(toggle).toBeDisabled();
  await lock.focus();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "After fields" }),
  ).toBeFocused();
  await cardTitle.click({ force: true });
  await expect(toggle).not.toBeChecked();

  await lock.click();
  await expect(input).toBeEnabled();
  await expect(checkbox).toBeEnabled();
  await expect(toggle).toBeEnabled();
  await expect(
    page.getByRole("checkbox", { name: "Always locked" }),
  ).toBeDisabled();
  await page.keyboard.press("Tab");
  await expect(input).toBeFocused();
  await page.keyboard.type("Ready");
  await expect(input).toHaveValue("Ready");
  await page.keyboard.press("Tab");
  await expect(checkbox).toBeFocused();
  await page.keyboard.press("Space");
  await expect(checkbox).toBeChecked();
  await cardTitle.click();
  await expect(toggle).toBeChecked();
});

test("exposes visible errors on the focusable checkbox and keeps form data and labels", async ({
  page,
}) => {
  await show(page, {
    type: "Form",
    children: [
      {
        type: "Field",
        invalid: "{{ !accepted }}",
        children: [
          { type: "Label", text: "Terms", forId: "terms-control" },
          { type: "Checkbox", id: "terms-control", name: "accepted" },
          {
            type: "FieldError",
            id: "terms-error",
            content: "Accept the terms.",
          },
          { type: "FieldError", content: "Required before continuing." },
        ],
      },
      { type: "Label", text: "Updates", forId: "updates-control" },
      { type: "Switch", id: "updates-control", name: "updates" },
    ],
  });
  const checkbox = page.getByRole("checkbox", { name: "Terms" });
  const toggle = page.getByRole("switch", { name: "Updates" });
  const error = page.locator("#terms-error");
  await expect(checkbox).toHaveAttribute("id", "terms-control");
  await expect(toggle).toHaveAttribute("id", "updates-control");
  await expect(checkbox).toHaveAttribute("aria-invalid", "true");
  await expect(error).toBeVisible();
  await expect(checkbox).toHaveAccessibleDescription(
    "Accept the terms. Required before continuing.",
  );

  await page.getByText("Terms", { exact: true }).click();
  await page.getByText("Updates", { exact: true }).click();
  await expect(checkbox).toBeChecked();
  await expect(toggle).toBeChecked();
  await expect(error).toBeHidden();
  await expect(checkbox).not.toHaveAttribute("aria-invalid");
  await expect(checkbox).not.toHaveAttribute("aria-describedby");
  const formNames = await page
    .locator("form")
    .evaluate((form) =>
      Array.from(new FormData(form as HTMLFormElement).keys()),
    );
  expect(formNames).toEqual(["accepted", "updates"]);
});

test("registering field errors preserves unnamed controls' state keys", async ({
  page,
}) => {
  await show(page, {
    type: "Column",
    children: [
      {
        type: "Field",
        invalid: true,
        children: [
          { type: "Input", placeholder: "Company" },
          { type: "FieldError", content: "Company is required" },
        ],
      },
      { type: "Text", content: "Company: {{ input_1 }}" },
    ],
  });
  const input = page.getByPlaceholder("Company");
  await expect(input).toHaveAccessibleDescription("Company is required");
  await input.fill("Acme");
  await expect(page.getByText("Company: Acme", { exact: true })).toBeVisible();
  await expect(input).toHaveValue("Acme");
});
