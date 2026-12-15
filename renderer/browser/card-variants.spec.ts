import { expect, test } from "@playwright/test";
import { screenshot } from "@visualtests/playwright";

const cases = [
  { label: "Base light", dark: false },
  { label: "Base dark", dark: true },
  {
    label: "Presentation",
    dark: true,
    preset: "Presentation",
    stock: "rgb(26, 29, 46)",
  },
  {
    label: "MySpace",
    dark: true,
    preset: "MySpace",
    stock: "rgba(10, 10, 10, 0.92)",
  },
  {
    label: "Windows 2000",
    dark: false,
    preset: "Windows 2000",
    stock: "rgb(212, 208, 200)",
  },
] as const;

for (const { label, dark, ...options } of cases) {
  test(`${label} renders Card surface variants and an explicit background`, async ({
    page,
  }, testInfo) => {
    await page.route(
      (url) => url.hostname !== "127.0.0.1",
      (route) => route.abort(),
    );
    await page.route("**/card-variants-test", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<div id="preview"></div>',
      }),
    );
    await page.goto("/card-variants-test");
    await page.evaluate(
      async ({ dark, options }) => {
        const rendererUrl = "/dist/_renderer/embed.mjs";
        const { mountPreview } = await import(/* @vite-ignore */ rendererUrl);
        const presetUrl = "/src/playground/themes.json";
        const { default: presets } = await import(/* @vite-ignore */ presetUrl);
        const preset =
          "preset" in options
            ? presets.find(
                (item: { name: string }) => item.name === options.preset,
              )
            : undefined;
        const view = {
          type: "Column",
          children: [
            {
              type: "Card",
              id: "stock",
              children: [
                {
                  type: "CardHeader",
                  children: [{ type: "CardTitle", content: "Card variants" }],
                },
              ],
            },
            {
              type: "Card",
              id: "outline",
              cssClass: "pf-card-variant-outline",
            },
            { type: "Card", id: "muted", cssClass: "pf-card-variant-muted" },
            {
              type: "Card",
              id: "destructive",
              cssClass: "pf-card-variant-destructive",
            },
            {
              type: "Card",
              id: "explicit",
              cssClass: "pf-card-variant-destructive bg-primary",
            },
            { type: "Div", cssClass: "bg-primary primary-swatch" },
          ],
        };
        mountPreview(
          document.querySelector("#preview")!,
          JSON.stringify({ view, ...(preset ? { css: [preset.css] } : {}) }),
          { dark },
        );
      },
      { dark, options },
    );

    const stock = page.locator("#stock");
    const fill = await stock.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    if ("stock" in options) expect(fill).toBe(options.stock);
    await expect(page.locator("#outline")).toHaveCSS(
      "background-color",
      "rgba(0, 0, 0, 0)",
    );
    const muted = page.locator("#muted");
    await expect(muted).not.toHaveCSS("background-color", fill);
    await expect(muted).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(page.locator("#destructive")).not.toHaveCSS(
      "background-color",
      fill,
    );
    const primary = await page
      .locator(".primary-swatch")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    await expect(page.locator("#explicit")).toHaveCSS(
      "background-color",
      primary,
    );
    if (process.env.PREFAB_CAPTURE_VISUALS === "1") {
      await expect(
        page.getByText("Card variants", { exact: true }),
      ).toBeVisible();
      await screenshot(
        page,
        `card/${label.toLowerCase().replaceAll(" ", "-")}`,
        {
          outDir: testInfo.outputDir,
        },
      );
    }
  });
}
