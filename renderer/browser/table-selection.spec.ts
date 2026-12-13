import { expect, test, type Page } from "@playwright/test";
import type { ComponentNode } from "../src/renderer";

const orders = [
  ["ord_101", "Alder"],
  ["ord_102", "Dahlia"],
  ["ord_103", "Birch"],
  ["ord_104", "Cedar"],
] as const;

const rows = orders.map(([id, name]) => ({
  order: name,
  select: {
    type: "Checkbox",
    name: `selected.${id}`,
    ariaLabel: `Select ${name}`,
  },
}));

async function showSelection(page: Page, table: ComponentNode) {
  await page.addInitScript(() => {
    Object.assign(globalThis, {
      __prefab_handlers: {
        pipes: {
          selected_ids: (flags: Record<string, boolean>) =>
            Object.keys(flags).filter((id) => flags[id]),
        },
      },
    });
  });
  await page.route("**/orders/archive", (route) =>
    route.fulfill({ status: 204 }),
  );
  const payload = {
    state: {
      orders: rows,
      selected: Object.fromEntries(orders.map(([id]) => [id, false])),
    },
    view: {
      type: "Column",
      children: [
        table,
        {
          type: "Button",
          label: "Archive selected",
          onClick: {
            action: "fetch",
            method: "POST",
            url: "/orders/archive",
            body: { ids: "{{ selected | selected_ids }}" },
          },
        },
      ],
    },
  };
  await page.goto(`/#preview:${encodeURIComponent(JSON.stringify(payload))}`);
}

async function archive(page: Page) {
  const posted = page.waitForRequest(
    (request) =>
      request.method() === "POST" && request.url().endsWith("/orders/archive"),
  );
  await page.getByRole("button", { name: "Archive selected" }).click();
  return (await posted).postDataJSON();
}

test("DataTable bulk selection is stable across paging, sorting, and search", async ({
  page,
}) => {
  await showSelection(page, {
    type: "DataTable",
    columns: [
      { key: "select", header: "Select" },
      { key: "order", header: "Order", sortable: true },
    ],
    rows: "{{ orders }}",
    search: true,
    paginated: true,
    pageSize: 2,
  });

  const selection = (name: string) =>
    page.getByRole("checkbox", { name: `Select ${name}` });
  await selection("Dahlia").focus();
  await page.keyboard.press("Space");
  await expect(selection("Dahlia")).toBeChecked();
  await page.getByRole("button", { name: "Next" }).click();
  await selection("Cedar").click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(selection("Cedar")).toBeChecked();

  await page.getByRole("button", { name: "Previous" }).click();
  await page.getByRole("button", { name: /^Order/ }).click();
  await expect(selection("Birch")).not.toBeChecked();
  await expect(selection("Alder")).not.toBeChecked();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(selection("Cedar")).toBeChecked();
  await expect(selection("Dahlia")).toBeChecked();

  const search = page.getByPlaceholder("Filter...");
  await search.fill("Dahlia");
  await expect(selection("Dahlia")).toBeChecked();
  await expect(selection("Cedar")).toHaveCount(0);
  expect(await archive(page)).toEqual({ ids: ["ord_102", "ord_104"] });
  await selection("Dahlia").click();
  expect(await archive(page)).toEqual({ ids: ["ord_104"] });
  await search.clear();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(selection("Cedar")).toBeChecked();
});

test("a manually composed Table can submit the same selection payload", async ({
  page,
}) => {
  await showSelection(page, {
    type: "Table",
    children: [
      {
        type: "TableBody",
        children: rows.map(({ order, select }) => ({
          type: "TableRow",
          children: [
            { type: "TableCell", children: [select] },
            { type: "TableCell", content: order },
          ],
        })),
      },
    ],
  });

  await page.getByRole("checkbox", { name: "Select Birch" }).click();
  expect(await archive(page)).toEqual({ ids: ["ord_103"] });
});
