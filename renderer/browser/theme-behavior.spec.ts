import { expect, test } from "@playwright/test";

test("theme CSS styles live controls and display text within a preview", async ({
  page,
}) => {
  await page.route("**/theme-behavior-test", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<div id="stock"></div><div id="themed"></div>',
    }),
  );
  await page.goto("/theme-behavior-test");
  await page.evaluate(async () => {
    const url = "/dist/_renderer/embed.mjs";
    const { mountPreview } = await import(/* @vite-ignore */ url);
    const view = {
      type: "Column",
      children: [
        { type: "Heading", content: "Service overview" },
        { type: "H3", content: "Demand" },
        { type: "CardTitle", content: "Traffic" },
        { type: "Metric", label: "Requests", value: "1,240" },
        { type: "Text", content: "{{ count }} updates", bold: true },
        {
          type: "Button",
          label: "Refresh",
          onClick: { action: "setState", key: "count", value: 1 },
        },
        { type: "Button", label: "Help", cssClass: "cursor-help" },
        { type: "Select", name: "disabled", disabled: true },
        { type: "Switch", label: "Accept updates", name: "enabled" },
        {
          type: "Dialog",
          title: "Preferences",
          children: [
            { type: "Button", label: "Open preferences" },
            { type: "Text", content: "Manage settings here." },
          ],
        },
      ],
    };
    const payload = { view, state: { count: 0 } };
    mountPreview(document.querySelector("#stock")!, JSON.stringify(payload));
    const themed = mountPreview(
      document.querySelector("#themed")!,
      JSON.stringify({
        ...payload,
        css: [
          `:root {
            --pf-action-cursor: default;
            --pf-display-font: Georgia, serif;
          }
          .dark { --pf-display-font: monospace; }`,
        ],
      }),
    );
    const button = document.createElement("button");
    button.textContent = "Switch preview to dark";
    button.onclick = () => themed.setDark(true);
    document.body.append(button);
  });

  const stock = page.locator("#stock");
  const themed = page.locator("#themed");
  const stockBody = stock.getByText("0 updates");
  const stockFont = await stockBody.evaluate(
    (el) => getComputedStyle(el).fontFamily,
  );
  await expect(stock.getByRole("heading", { level: 1 })).toHaveCSS(
    "font-family",
    stockFont,
  );
  await expect(stock.getByRole("button", { name: "Refresh" })).toHaveCSS(
    "cursor",
    "pointer",
  );
  await expect(themed.getByRole("button", { name: "Help" })).toHaveCSS(
    "cursor",
    "help",
  );
  await expect(themed.locator(".pf-select-trigger")).toHaveCSS(
    "cursor",
    "not-allowed",
  );
  await expect(themed.getByRole("switch")).toHaveCSS("cursor", "default");

  await themed.getByRole("button", { name: "Open preferences" }).click();
  const close = page.locator(".pf-dialog-close");
  await expect(close).toHaveCSS("cursor", "default");
  await close.click();
  await expect(close).not.toBeVisible();

  const refresh = themed.getByRole("button", { name: "Refresh" });
  await expect(refresh).toHaveCSS("cursor", "default");
  await refresh.click();
  await expect(themed.getByText("1 updates")).toHaveCSS(
    "font-family",
    stockFont,
  );
  await expect(themed.getByText("Requests")).toHaveCSS(
    "font-family",
    stockFont,
  );

  const displayText = [
    themed.getByRole("heading", { level: 1 }),
    themed.getByRole("heading", { level: 3 }),
    themed.getByText("Traffic"),
    themed.getByText("1,240"),
  ];
  for (const locator of displayText) {
    await expect(locator).toHaveCSS("font-family", "Georgia, serif");
  }
  await page.getByRole("button", { name: "Switch preview to dark" }).click();
  for (const locator of displayText) {
    await expect(locator).toHaveCSS("font-family", "monospace");
  }
  await expect(themed.getByText("1 updates")).toHaveCSS(
    "font-family",
    stockFont,
  );
  await expect(stock.getByRole("heading", { level: 1 })).toHaveCSS(
    "font-family",
    stockFont,
  );
});
