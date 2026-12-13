import { expect, test } from "@playwright/test";

test("the built docs entry exposes mountPreview and renders a component", async ({
  page,
}) => {
  await page.route("**/docs-embed-test", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<div id="preview"></div>',
    }),
  );
  await page.goto("/docs-embed-test");
  const exports = await page.evaluate(async () => {
    // Exercise the shipped entry and its real chunk graph, not src/embed.tsx.
    const url = "/dist/_renderer/embed.mjs";
    const module = await import(/* @vite-ignore */ url);
    const host = document.querySelector<HTMLElement>("#preview")!;
    module.mountPreview(
      host,
      JSON.stringify({ type: "Text", content: "Built docs preview" }),
    );
    return Object.keys(module);
  });
  expect(exports).toContain("mountPreview");
  await expect(page.locator("#preview")).toContainText("Built docs preview");
});

test("preview toasts stay in the requested position and pulse loaders have a visible core", async ({
  page,
}) => {
  await page.route("**/docs-feedback-test", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<div id="preview"></div>',
    }),
  );
  await page.goto("/docs-feedback-test");
  await page.evaluate(async () => {
    const url = "/dist/_renderer/embed.mjs";
    const { mountPreview } = await import(/* @vite-ignore */ url);
    mountPreview(
      document.querySelector("#preview"),
      JSON.stringify({
        type: "Column",
        children: [
          { type: "Loader", variant: "pulse", size: "sm" },
          {
            type: "Button",
            label: "Save",
            onClick: {
              action: "showToast",
              message: "Saved",
              position: "top-center",
            },
          },
          {
            type: "Button",
            label: "Reset",
            onClick: { action: "showToast", message: "Reset done" },
          },
        ],
      }),
    );
  });
  const core = page.getByRole("status").locator("circle").last();
  await expect(core).toBeVisible();
  expect((await core.boundingBox())?.width).toBeGreaterThanOrEqual(8);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.locator(
      '[data-sonner-toaster][data-y-position="top"][data-x-position="center"]',
    ),
  ).toContainText("Saved");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(
    page.locator(
      '[data-sonner-toaster][data-y-position="bottom"][data-x-position="right"]',
    ),
  ).toContainText("Reset done");
});
