import { expect, test, type Page } from "@playwright/test";
import type { ComponentNode } from "../src/renderer";

async function renderApp(
  page: Page,
  view: ComponentNode,
  state: Record<string, unknown>,
) {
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
  await page.route("**/book", (route) => route.fulfill({ status: 204 }));
  await page.goto("/");
}

async function book(page: Page) {
  const posted = page.waitForRequest(
    (request) => request.method() === "POST" && request.url().endsWith("/book"),
  );
  await page.getByRole("button", { name: "Book" }).click();
  return (await posted).postDataJSON();
}

test.describe("native date and time inputs", () => {
  test.use({ timezoneId: "America/Los_Angeles", locale: "en-US" });

  test("submits the edited native strings and preserves disabled behavior", async ({
    page,
  }) => {
    await renderApp(
      page,
      {
        type: "Form",
        onSubmit: {
          action: "fetch",
          url: "/book",
          method: "POST",
          body: {
            date: "{{ date }}",
            time: "{{ time }}",
            local: "{{ local }}",
          },
        },
        children: [
          { type: "Label", text: "Date", forId: "date" },
          { type: "Input", id: "date", name: "date", inputType: "date" },
          { type: "Label", text: "Time", forId: "time" },
          { type: "Input", id: "time", name: "time", inputType: "time" },
          { type: "Label", text: "Local date and time", forId: "local" },
          {
            type: "Input",
            id: "local",
            name: "local",
            inputType: "datetime-local",
          },
          { type: "Label", text: "Locked time", forId: "locked" },
          {
            type: "Input",
            id: "locked",
            name: "locked",
            inputType: "time",
            disabled: true,
          },
          { type: "Button", label: "Book", buttonType: "submit" },
        ],
      },
      { date: "", time: "08:15", local: "", locked: "05:00" },
    );

    const date = page.getByLabel("Date", { exact: true });
    const time = page.getByLabel("Time", { exact: true });
    const local = page.getByLabel("Local date and time");
    const locked = page.getByLabel("Locked time");
    await expect(date).toHaveAttribute("type", "date");
    await expect(time).toHaveAttribute("type", "time");
    await expect(local).toHaveAttribute("type", "datetime-local");
    await expect(locked).toBeDisabled();

    await date.fill("2031-05-16");
    await time.focus();
    await page.keyboard.press("ArrowUp");
    await expect(time).toHaveValue("09:15");
    // Browser-local datetime controls retain civil values even in a DST gap.
    await local.fill("2031-03-09T02:30");
    expect(await book(page)).toEqual({
      date: "2031-05-16",
      time: "09:15",
      local: "2031-03-09T02:30",
    });
    await expect(locked).toHaveValue("05:00");
  });
});

for (const timezoneId of ["America/Los_Angeles", "Asia/Tokyo"]) {
  test.describe(`the styled date and time recipe in ${timezoneId}`, () => {
    test.use({ timezoneId, locale: "en-US" });

    test("opens the selected month and submits a civil date and native time", async ({
      page,
    }) => {
      await renderApp(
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
              type: "Form",
              onSubmit: {
                action: "fetch",
                url: "/book",
                method: "POST",
                body: {
                  starts_at: "{{ (day | localDate) + 'T' + time }}",
                },
              },
              children: [
                {
                  type: "Field",
                  disabled: "{{ locked }}",
                  children: [
                    {
                      type: "Label",
                      text: "Appointment date",
                      forId: "appointment-day",
                    },
                    { type: "DatePicker", id: "appointment-day", name: "day" },
                  ],
                },
                {
                  type: "Field",
                  disabled: "{{ locked }}",
                  children: [
                    {
                      type: "Label",
                      text: "Appointment time",
                      forId: "appointment-time",
                    },
                    {
                      type: "Input",
                      id: "appointment-time",
                      name: "time",
                      inputType: "time",
                      required: true,
                    },
                  ],
                },
                { type: "Button", label: "Book", buttonType: "submit" },
              ],
            },
          ],
        },
        { day: "2031-05-15", time: "08:15", locked: true },
      );

      const date = page.getByRole("button", { name: "Appointment date" });
      const time = page.getByLabel("Appointment time");
      await expect(date).toBeDisabled();
      await expect(time).toBeDisabled();
      await expect(date).toHaveText("May 15th, 2031");

      const lock = page.getByRole("button", { name: "Toggle lock" });
      await lock.click();
      await expect(date).toBeEnabled();
      expect(await book(page)).toEqual({ starts_at: "2031-05-15T08:15" });

      await date.click();
      const day = page.getByRole("button", { name: /May 16(?:th)?, 2031/ });
      await expect(day).toBeVisible();
      await day.click();
      await expect(date).toHaveText("May 16th, 2031");
      await time.fill("00:30");
      expect(await book(page)).toEqual({ starts_at: "2031-05-16T00:30" });
    });
  });
}

test("recovers from an invalid date supplied in state", async ({ page }) => {
  await renderApp(
    page,
    { type: "DatePicker", name: "day", placeholder: "Choose a date" },
    { day: "invalid date" },
  );
  await expect(
    page.getByRole("button", { name: "Choose a date" }),
  ).toBeVisible();
});

const clocks = [
  {
    zone: "America/Los_Angeles",
    initial: "2031-03-09T07:30:00.000Z",
    today: "2031-03-08",
    formatted: "March 8, 2031",
    selectedDay: 10,
    later: "2031-03-10T07:20:00.000Z",
    actionDay: "2031-03-11",
    updatedDay: 12,
  },
  {
    zone: "Asia/Tokyo",
    initial: "2031-03-08T15:30:00.000Z",
    today: "2031-03-09",
    formatted: "March 9, 2031",
    selectedDay: 11,
    later: "2031-03-10T15:20:00.000Z",
    actionDay: "2031-03-12",
    updatedDay: 13,
  },
];

for (const clock of clocks) {
  test.describe(`runtime calendar dates in ${clock.zone}`, () => {
    test.use({ timezoneId: clock.zone, locale: "en-US" });

    test("reads the browser clock in picker values and fresh action arguments", async ({
      page,
    }) => {
      await page.clock.setFixedTime(new Date(clock.initial));
      await renderApp(
        page,
        {
          type: "Column",
          children: [
            {
              type: "Text",
              content: "Browser date: {{ $today }} at {{ $now }}",
            },
            {
              type: "Text",
              content: "Formatted date: {{ $today | date:long }}",
            },
            {
              type: "Calendar",
              ariaLabel: "Delivery calendar",
              value: "{{ $today | addDays:2 }}",
            },
            {
              type: "DatePicker",
              ariaLabel: "Delivery date",
              value: "{{ $today | addDays:2 }}",
            },
            {
              type: "Button",
              label: "Capture date",
              onClick: [
                {
                  action: "setState",
                  key: "capturedDate",
                  value: "{{ $today | addDays:1 }}",
                },
                {
                  action: "setState",
                  key: "capturedInstant",
                  value: "{{ $now }}",
                },
              ],
            },
            {
              type: "Text",
              content: "Captured: {{ capturedDate }} at {{ capturedInstant }}",
            },
          ],
        },
        { capturedDate: "", capturedInstant: "" },
      );

      const browserDate = page.getByText(
        `Browser date: ${clock.today} at ${clock.initial}`,
      );
      const picker = page.getByRole("button", { name: "Delivery date" });
      const selectedDay = page
        .getByRole("grid", { name: "Delivery calendar" })
        .locator('[aria-selected="true"]')
        .getByRole("button");
      await expect(browserDate).toBeVisible();
      await expect(
        page.getByText(`Formatted date: ${clock.formatted}`),
      ).toBeVisible();
      await expect(picker).toContainText(`March ${clock.selectedDay}th, 2031`);
      await expect(selectedDay).toHaveAccessibleName(
        new RegExp(`March ${clock.selectedDay}`),
      );

      await page.clock.setFixedTime(new Date(clock.later));
      await expect(browserDate).toBeVisible();
      await page.getByRole("button", { name: "Capture date" }).click();
      await expect(
        page.getByText(`Captured: ${clock.actionDay} at ${clock.later}`),
      ).toBeVisible();
      await expect(picker).toContainText(`March ${clock.updatedDay}th, 2031`);
      await expect(selectedDay).toHaveAccessibleName(
        new RegExp(`March ${clock.updatedDay}`),
      );
    });
  });
}

test("keeps calendars usable when a reactive selection is invalid", async ({
  page,
}) => {
  await renderApp(
    page,
    { type: "Calendar", value: "{{ supplied }}", ariaLabel: "Calendar" },
    { supplied: "not a date" },
  );
  await expect(page.getByRole("grid", { name: "Calendar" })).toBeVisible();
  await expect(page.locator('[aria-selected="true"]')).toHaveCount(0);
});

test("named date defaults are available before the first selection", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2032-02-01T12:00:00Z"));
  await renderApp(
    page,
    {
      type: "Column",
      children: [
        { type: "DatePicker", name: "due", value: "{{ $today | addDays:7 }}" },
        { type: "Calendar", name: "start", value: "{{ $today }}" },
        { type: "DatePicker", name: "saved", value: "{{ $today }}" },
        {
          type: "Button",
          label: "Submit dates",
          onClick: {
            action: "setState",
            key: "submitted",
            value: "{{ start }} to {{ due }} saved {{ saved }}",
          },
        },
        { type: "Text", content: "Dates: {{ submitted }}" },
      ],
    },
    { saved: "2032-02-14" },
  );
  await page.getByRole("button", { name: "Submit dates" }).click();
  const today = await page.evaluate(() => new Date().getDate());
  const day = (n: number) => String(n).padStart(2, "0");
  await expect(
    page.getByText(
      `Dates: 2032-02-${day(today)} to 2032-02-${day(today + 7)} saved 2032-02-14`,
    ),
  ).toBeVisible();
});
