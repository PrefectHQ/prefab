import { expect, test } from "@playwright/test";

test("a contextual menu supports keyboard actions and restores trigger focus", async ({
  page,
}) => {
  await page.route("**/dropdown-menu-test", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<div id="preview"></div>',
    }),
  );
  await page.goto("/dropdown-menu-test");
  await page.evaluate(async () => {
    const url = "/dist/_renderer/embed.mjs";
    const { mountPreview } = await import(/* @vite-ignore */ url);
    mountPreview(
      document.querySelector("#preview")!,
      JSON.stringify({
        state: { status: "No action selected", count: 0, canPublish: false },
        view: {
          type: "Column",
          children: [
            {
              type: "DropdownMenu",
              children: [
                {
                  type: "Button",
                  label: "Document actions",
                  size: "icon",
                  icon: "ellipsis",
                },
                { type: "DropdownMenuItem", label: "Rename" },
                {
                  type: "DropdownMenuItem",
                  label: "Archive",
                  onClick: [
                    { action: "setState", key: "status", value: "Archived" },
                    {
                      action: "setState",
                      key: "count",
                      value: "{{ count + 1 }}",
                    },
                  ],
                },
                {
                  type: "DropdownMenuItem",
                  label: "Publish",
                  disabled: "{{ !canPublish }}",
                  onClick: {
                    action: "setState",
                    key: "status",
                    value: "Published",
                  },
                },
              ],
            },
            { type: "Text", content: "{{ status }} ({{ count }})" },
          ],
        },
      }),
    );
  });

  const trigger = page.getByRole("button", { name: "Document actions" });
  const menu = page.getByRole("menu");
  const archive = menu.getByRole("menuitem", { name: "Archive" });
  const publish = menu.getByRole("menuitem", { name: "Publish" });

  await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("menuitem", { name: "Rename" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(archive).toBeFocused();
  await expect(publish).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.getByText("No action selected (0)")).toBeVisible();

  await trigger.press("Enter");
  await page.keyboard.press("a");
  await expect(archive).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Archived (1)")).toBeVisible();
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  const bounds = await publish.boundingBox();
  expect(bounds).not.toBeNull();
  if (bounds) {
    await page.mouse.click(
      bounds.x + bounds.width / 2,
      bounds.y + bounds.height / 2,
    );
  }
  await expect(page.getByText("Archived (1)")).toBeVisible();
});
