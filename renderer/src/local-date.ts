/** Normalize a civil date or return the browser-local calendar day of an ISO timestamp. */
export function localDate(value: unknown): string {
  if (typeof value !== "string") return "";
  const calendarDate = /^\d{4}-\d{2}-\d{2}(?=T|$)/.exec(value)?.[0];
  if (!calendarDate) return "";

  // Validate the calendar day in UTC before considering the caller's timezone.
  const civil = new Date(calendarDate);
  if (
    Number.isNaN(civil.getTime()) ||
    !civil.toISOString().startsWith(`${calendarDate}T`)
  ) {
    return "";
  }
  if (value === calendarDate) return calendarDate;

  return formatLocalDay(new Date(value));
}

/** Get the calendar date in the browser's timezone. */
export function formatLocalDay(date: Date): string {
  const year = date.getFullYear();
  if (!(year >= 0 && year <= 9999)) return "";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${String(year).padStart(4, "0")}-${month}-${day}`;
}

function formatCivilDay(date: Date): string {
  const year = date.getUTCFullYear();
  return year >= 0 && year <= 9999 ? date.toISOString().slice(0, 10) : "";
}

// A civil day, represented at UTC midnight for arithmetic. It never crosses a
// daylight-saving transition, including when the input was a local instant.
function civilDay(value: unknown): Date {
  return new Date(localDate(value));
}

export function addDays(value: unknown, amount: unknown): string {
  if (typeof amount !== "number" || !Number.isSafeInteger(amount)) return "";
  const date = civilDay(value);
  date.setUTCDate(date.getUTCDate() + amount);
  return formatCivilDay(date);
}

export function addMonths(value: unknown, amount: unknown): string {
  if (typeof amount !== "number" || !Number.isSafeInteger(amount)) return "";
  const date = civilDay(value);
  const dayOfMonth = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + amount + 1, 0);
  date.setUTCDate(Math.min(dayOfMonth, date.getUTCDate()));
  return formatCivilDay(date);
}

export function startOfMonth(value: unknown): string {
  const date = civilDay(value);
  date.setUTCDate(1);
  return formatCivilDay(date);
}
