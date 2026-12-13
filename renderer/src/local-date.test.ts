import { expect, it, vi } from "vitest";
import { evaluate } from "./expression";

it("converts a date picker instant back to its local calendar day", () => {
  const localMidnight = new Date(2031, 4, 16);
  expect(
    evaluate("value | localDate", { value: localMidnight.toISOString() }),
  ).toBe("2031-05-16");
});

it("preserves civil dates and yields an empty value for invalid or absent dates", () => {
  expect(evaluate("value | localDate", { value: "2032-02-29" })).toBe(
    "2032-02-29",
  );
  for (const value of [
    "",
    null,
    undefined,
    "invalid date",
    "1",
    "2031-02-29",
    "2031-02-29T00:00:00Z",
  ]) {
    expect(evaluate("value | localDate", { value })).toBe("");
  }
});

it("uses the current browser clock without a state value", () => {
  const beforeMidnight = new Date(2031, 2, 8, 23, 59, 59);
  const afterMidnight = new Date(2031, 2, 9, 0, 0, 1);
  vi.useFakeTimers();
  try {
    vi.setSystemTime(beforeMidnight);
    expect(evaluate("$today + ' ' + $now", { $today: "stale" })).toBe(
      `2031-03-08 ${beforeMidnight.toISOString()}`,
    );
    vi.setSystemTime(afterMidnight);
    expect(evaluate("$today + ' ' + $now", {})).toBe(
      `2031-03-09 ${afterMidnight.toISOString()}`,
    );
  } finally {
    vi.useRealTimers();
  }
});

it.each([
  ["value | addDays:2", "2031-03-08", "2031-03-10"],
  ["value | addDays:-1", "2032-03-01", "2032-02-29"],
  ["value | addMonths:1", "2032-01-31", "2032-02-29"],
  ["value | addMonths:-1", "2031-03-31", "2031-02-28"],
  ["value | addMonths:+1", "2031-12-31", "2032-01-31"],
  ["value | startOfMonth", "2031-05-16", "2031-05-01"],
  [
    "value | addDays:2",
    new Date(2031, 2, 8, 23, 59).toISOString(),
    "2031-03-10",
  ],
  ["value | addDays:1", "2031-02-29", ""],
  ["value | addMonths:1", "not a date", ""],
  ["value | startOfMonth", null, ""],
  ["value | addDays:1.5", "2031-03-08", ""],
  ["value | addMonths:false", "2031-03-08", ""],
])(
  "evaluates calendar date arithmetic with %s for %s",
  (expression, value, expected) => {
    expect(evaluate(expression, { value })).toBe(expected);
  },
);

it("formats a civil date without shifting it to the preceding day", () => {
  expect(evaluate("value | date:long", { value: "2031-03-08" })).toBe(
    "March 8, 2031",
  );
});
