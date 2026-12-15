import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { screenshot } from "@visualtests/playwright";
import { fileURLToPath } from "node:url";
import { loadPreviews, type Preview } from "./previews";

/**
 * Visual regression tests for the docs' component previews, uploaded to visualtests.
 *
 * - every <ComponentPreview> in docs/ in the default light theme: `previews/<page>/<heading>`
 * - a cross-section of components in every playground theme preset and default dark:
 *   `themes/<theme>/<page>/<heading>`
 */

const previews = loadPreviews();

type PreviewOptions = { theme?: string; dark?: boolean };

declare global {
  interface Window {
    __vtMount?: (json: string, options: PreviewOptions) => void;
    __vtSettled: () => Promise<void>;
  }
}

const EXAMPLE_IMAGE_URL = "https://picsum.photos/400/300";

// Capture the live examples at a reproducible moment while keeping their pixels reviewable.
const LIVE_PREVIEWS = new Set([
  "components/carousel/marquee",
  "components/carousel/sized-marquee-slides",
  "examples/server-dashboard/top",
  "welcome/top",
]);
const PREVIEW_TIME = new Date("2026-01-01T00:01:00.000Z");

const THEMED_PAGES = [
  "components/button",
  "components/badge",
  "components/card",
  "components/alert",
  "components/input",
  "components/select",
  "components/checkbox",
  "components/tabs",
  "components/progress",
  "components/data-table",
  "components/bar-chart",
  "components/calendar",
];
const THEMES = [
  "dark",
  "Code",
  "Presentation",
  "Windows 2000",
  "MySpace",
  "Blue",
  "Green",
  "Red",
  "Orange",
  "Violet",
  "Rose",
];

async function shoot(
  page: Page,
  testInfo: TestInfo,
  preview: Preview,
  name: string,
  options: PreviewOptions,
) {
  const { json } = preview;
  const imageExample = preview.name === "components/image/basic-usage";
  if (imageExample) {
    // Keep the photo visible in the screenshot while serving the same bytes on each run.
    await page.route(EXAMPLE_IMAGE_URL, (route) =>
      route.fulfill({
        path: fileURLToPath(
          new URL("./fixtures/example-image.svg", import.meta.url),
        ),
        contentType: "image/svg+xml",
      }),
    );
  }
  const livePreview = LIVE_PREVIEWS.has(preview.name);
  if (livePreview) {
    await page.clock.install({ time: new Date("2026-01-01T00:00:00.000Z") });
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/visual/harness.html");
  await page.waitForFunction(() => typeof window.__vtMount === "function");
  if (livePreview) await page.clock.pauseAt(PREVIEW_TIME);
  await page.evaluate(([j, o]) => window.__vtMount!(j, o), [
    json,
    options,
  ] as const);
  if (livePreview) {
    // Flush React’s initial work while the browser clock is under test control.
    await page.clock.runFor(2_000);
  }
  await expect(
    page.locator("#host [data-prefab-mount] > *").first(),
  ).toBeAttached();
  if (imageExample) {
    const image = page.getByRole("img", { name: "Example image" });
    await expect(image).toHaveJSProperty("naturalWidth", 400);
  }
  if (
    preview.name === "examples/server-dashboard/top" ||
    preview.name === "welcome/top"
  ) {
    // The browser's CSS transitions use real time even while the JS clock is paused.
    // Suppress the progress transition in this fixture before advancing the live metrics.
    await page.locator("#host").evaluate((host) => {
      const style = document.createElement("style");
      style.textContent =
        ".pf-progress-indicator { transition: none !important; }";
      host.shadowRoot?.append(style);
    });
  }
  if (preview.name === "examples/server-dashboard/top") {
    await expect(page.getByText("CPU: 15%", { exact: true })).toBeVisible();
    await page.clock.runFor(400);
    await expect(page.getByText("CPU: 19%", { exact: true })).toBeVisible();
  } else if (preview.name === "welcome/top") {
    await expect(page.getByText("20% used", { exact: true })).toBeVisible();
    await page.clock.runFor(400);
    await expect(page.getByText("23% used", { exact: true })).toBeVisible();
  }
  if (!livePreview) await page.evaluate(() => window.__vtSettled());
  // Freeze native SVG animations at their first frame so loaders stay visible.
  await page.locator("#host svg").evaluateAll((images) => {
    for (const image of images) {
      if (image instanceof SVGSVGElement && image.querySelector("animate")) {
        image.pauseAnimations();
        image.setCurrentTime(0);
      }
    }
  });
  const capture = await screenshot(page, name, {
    outDir: testInfo.outputDir,
    fullPage: true,
    // The audio/video controls and embedded players depend on the runner or provider.
    mask: [page.locator("video, iframe, audio")],
    // Other auto-advancing examples still run on the real clock.
    ignore:
      !livePreview && /"autoAdvance":[1-9]|"continuous":true/.test(json)
        ? [page.locator('[aria-roledescription="slide"]')]
        : [],
  });
  if (livePreview) expect(capture.unstable, name).toBe(false);
}

for (const preview of previews) {
  test(`preview ${preview.name}`, async ({ page }, testInfo) => {
    await shoot(page, testInfo, preview, `previews/${preview.name}`, {});
  });
}

const themed = THEMED_PAGES.map((p) => {
  const first = previews.find((x) => x.name.startsWith(`${p}/`));
  if (!first) throw new Error(`no preview on ${p}`);
  return first;
});

for (const theme of THEMES) {
  for (const preview of themed) {
    test(`theme ${theme} ${preview.name}`, async ({ page }, testInfo) => {
      const options = theme === "dark" ? { dark: true } : { theme };
      const slug = theme.toLowerCase().replace(/\s+/g, "-");
      await shoot(
        page,
        testInfo,
        preview,
        `themes/${slug}/${preview.name}`,
        options,
      );
    });
  }
}
