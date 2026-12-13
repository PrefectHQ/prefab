import { expect, test } from "@playwright/test";

test("theme CSS sets default component sizes and keeps explicit sizes", async ({
  page,
}) => {
  await page.route("**/theme-sizes-test", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<div id="stock"></div><div id="themed"></div>',
    }),
  );
  await page.goto("/theme-sizes-test");
  await page.evaluate(async () => {
    const url = "/dist/_renderer/embed.mjs";
    const { mountPreview } = await import(/* @vite-ignore */ url);
    const view = {
      type: "Column",
      children: [
        { type: "Card" },
        { type: "Badge", label: "Themed badge", variant: "success" },
        { type: "Badge", label: "Short badge", cssClass: "h-4" },
        { type: "Progress", value: 50 },
        { type: "Progress", value: 50, orientation: "vertical" },
        { type: "Progress", value: 50, size: "sm" },
        { type: "Progress", value: 50, size: "lg" },
        { type: "Slider", value: 50, name: "slider_default" },
        {
          type: "Slider",
          value: 50,
          name: "slider_vertical",
          orientation: "vertical",
        },
        { type: "Slider", value: 50, name: "slider_small", size: "sm" },
        { type: "Slider", value: 50, name: "slider_large", size: "lg" },
      ],
    };
    mountPreview(document.querySelector("#stock")!, JSON.stringify({ view }));
    const themed = mountPreview(
      document.querySelector("#themed")!,
      JSON.stringify({
        view,
        css: [
          `:root {
            --success: #166534;
            --radius: 0.75rem;
            --pf-badge-height: 1.5rem;
            --pf-progress-thickness: 0.5rem;
            --pf-slider-track-thickness: 0.5rem;
          }
          .dark { --success: #86efac; }`,
        ],
      }),
    );
    const button = document.createElement("button");
    button.textContent = "Use dark mode";
    button.onclick = () => themed.setDark(true);
    document.body.append(button);
  });

  const stock = page.locator("#stock");
  const themed = page.locator("#themed");
  await expect(stock.getByText("Themed badge")).toHaveCSS("height", "20px");
  await expect(stock.getByRole("progressbar").first()).toHaveCSS(
    "height",
    "6px",
  );
  await expect(stock.locator(".pf-slider-track").first()).toHaveCSS(
    "height",
    "6px",
  );

  const progress = themed.getByRole("progressbar");
  const slider = themed.locator(".pf-slider-track");
  for (const [target, property] of [
    [progress.nth(0), "height"],
    [progress.nth(0).locator(".pf-progress"), "height"],
    [progress.nth(1), "width"],
    [progress.nth(1).locator(".pf-progress"), "width"],
    [slider.nth(0), "height"],
    [slider.nth(1), "width"],
  ] as const) {
    await expect(target).toHaveCSS(property, "8px");
  }
  for (const components of [progress, slider]) {
    await expect(components.nth(2)).toHaveCSS("height", "4px");
    await expect(components.nth(3)).toHaveCSS("height", "10px");
  }

  const badge = themed.getByText("Themed badge");
  await expect(badge).toHaveCSS("height", "24px");
  await expect(badge).toHaveCSS("color", "rgb(22, 101, 52)");
  await expect(themed.getByText("Short badge")).toHaveCSS("height", "16px");
  await expect(themed.locator(".pf-card")).toHaveCSS("border-radius", "16px");
  await page.getByRole("button", { name: "Use dark mode" }).click();
  await expect(badge).toHaveCSS("color", "rgb(134, 239, 172)");
  await expect(badge).toHaveCSS("height", "24px");
  await expect(slider.nth(0)).toHaveCSS("height", "8px");
});
