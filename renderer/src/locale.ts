/** Default for locale-sensitive pipes, independent of host/browser locale. */
export const DEFAULT_LOCALE = "en-US";

/** Locale from a Prefab app envelope, normalized once per app update. */
export function resolveLocale(value: unknown): string {
  if (typeof value !== "string" || !value) return DEFAULT_LOCALE;
  try {
    return Intl.NumberFormat.supportedLocalesOf(value)[0] ?? DEFAULT_LOCALE;
  } catch {
    // Intl rejects malformed language tags. Keep rendering the app.
    return DEFAULT_LOCALE;
  }
}
