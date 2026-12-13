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

test("moves focus after a callback shows the error and mounts the control", async ({
  page,
}) => {
  await page.route("**/submit", (route) => route.fulfill({ status: 422 }));
  await show(
    page,
    {
      type: "Column",
      children: [
        {
          type: "Button",
          label: "Submit",
          onClick: {
            action: "fetch",
            url: "/submit",
            onError: [
              { action: "setState", key: "show_error", value: true },
              { action: "focus", targetId: "error:reason.1" },
            ],
          },
        },
        {
          type: "Condition",
          cases: [
            {
              when: "show_error",
              children: [
                {
                  type: "Field",
                  invalid: true,
                  children: [
                    { type: "Label", text: "Reason", forId: "error:reason.1" },
                    { type: "Textarea", id: "error:reason.1", name: "reason" },
                    { type: "FieldError", content: "Enter a reason." },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    { show_error: false, reason: "" },
  );

  await expect(page.getByRole("textbox")).toHaveCount(0);
  await page.getByRole("button", { name: "Submit" }).focus();
  await page.keyboard.press("Enter");
  const reason = page.getByRole("textbox", { name: "Reason" });
  await expect(reason).toBeFocused();
  await expect(reason).toHaveAccessibleDescription("Enter a reason.");
  await page.keyboard.type("My explanation");
  await expect(reason).toHaveValue("My explanation");
});

test("skips missing, disabled, and hidden targets and continues the chain", async ({
  page,
}) => {
  await show(page, {
    type: "Column",
    children: [
      { type: "Input", id: "disabled", disabled: true },
      {
        type: "Column",
        cssClass: "hidden",
        children: [{ type: "Textarea", id: "hidden" }],
      },
      {
        type: "Button",
        label: "Keep focus",
        onClick: [
          { action: "focus", targetId: "missing" },
          { action: "focus", targetId: "disabled" },
          { action: "focus", targetId: "hidden" },
          { action: "setState", key: "completed", value: "Done" },
        ],
      },
      { type: "Text", content: "{{ completed }}" },
    ],
  });

  const button = page.getByRole("button", { name: "Keep focus" });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Done")).toBeVisible();
  await expect(button).toBeFocused();
});

test("focuses a portaled dialog control inside the originating shadow mount", async ({
  page,
}) => {
  await page.goto("/browser/focus-action.html");
  const open = page.getByRole("button", { name: "Open editor" });
  await open.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "Editor" });
  const checkbox = dialog.getByRole("checkbox", { name: "Accept update" });
  await expect(checkbox).toBeFocused();
  await page.keyboard.press("Space");
  await expect(checkbox).toBeChecked();
  await expect(page.getByPlaceholder("Outside the app")).not.toBeFocused();
});

test("keeps document preview content at the full mount width", async ({
  page,
}) => {
  await page.goto("/browser/focus-action.html");
  const appRoot = page.locator("#preview .pf-app-root");
  const progress = page.getByRole("progressbar", { name: "Progress" });
  await expect(progress).toBeVisible();

  const appWidth = await appRoot.evaluate((node) => {
    const mount = node.closest("[data-prefab-mount]")!;
    const styles = getComputedStyle(mount);
    return {
      actual: node.getBoundingClientRect().width,
      available:
        mount.clientWidth -
        parseFloat(styles.paddingLeft) -
        parseFloat(styles.paddingRight),
    };
  });
  expect(appWidth.actual).toBeCloseTo(appWidth.available, 0);
  expect((await progress.boundingBox())?.width).toBeGreaterThan(
    appWidth.available / 2,
  );
});

for (const mode of ["CLI preview", "standalone renderer"] as const) {
  test(`opens a dialog and focuses its control on mount in the ${mode}`, async ({
    page,
  }) => {
    const view: ComponentNode = {
      type: "Column",
      onMount: [
        { action: "setState", key: "editing", value: true },
        { action: "focus", targetId: "mount-target" },
      ],
      children: [
        {
          type: "Dialog",
          name: "editing",
          title: "Edit request",
          children: [
            { type: "Button", label: "Open editor" },
            { type: "Button", label: "First dialog control" },
            { type: "Checkbox", id: "mount-target", label: "Confirm update" },
          ],
        },
      ],
    };
    const state = { editing: false };

    if (mode === "CLI preview") {
      await page.addInitScript(
        (payload) =>
          Object.assign(globalThis, { __FASTMCP_PREVIEW__: payload }),
        { tree: view, state, data: {} },
      );
    } else {
      await page.route("**/", async (route) => {
        const response = await route.fetch();
        const html = await response.text();
        await route.fulfill({
          response,
          body: html.replace(
            "</body>",
            `<script type="application/json" id="prefab:initial-data">${JSON.stringify({ view, state })}</script></body>`,
          ),
        });
      });
    }

    await page.goto("/");
    const dialog = page
      .locator("[data-prefab-overlay-portal]")
      .getByRole("dialog", { name: "Edit request" });
    await expect(
      dialog.getByRole("checkbox", { name: "Confirm update" }),
    ).toBeFocused();
  });
}
