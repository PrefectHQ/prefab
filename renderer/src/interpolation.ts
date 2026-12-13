/**
 * Template interpolation engine.
 *
 * Scans strings for {{ expr }} boundaries and delegates each inner
 * expression to the unified expression engine. Supports arithmetic,
 * comparisons, ternaries, string concatenation, pipe transforms, and
 * default value shorthand — everything the expression grammar provides.
 *
 * Type preservation: when the entire string is a single {{ expr }},
 * the resolved type is preserved (number, boolean, array, object).
 * Mixed templates like "text {{ expr }}" always produce strings.
 */

import { evaluate } from "./expression";

/**
 * If the entire string is a single {{ expr }} template, return the
 * inner expression (trimmed). Otherwise return null.
 */
function extractSoleExpr(template: string): string | null {
  const t = template.trim();
  if (!t.startsWith("{{") || !t.endsWith("}}")) return null;
  const inner = t.slice(2, -2);
  // Nested {{ or }} means it's not a sole template
  if (inner.includes("{{") || inner.includes("}}")) return null;
  return inner.trim();
}

/**
 * Interpolate a single string template.
 *
 * - Sole `{{ expr }}` — evaluates and preserves the result type.
 *   Returns the original template string if the result is undefined
 *   (backward compat: `{{ missing }}` stays as-is).
 *
 * - Mixed `"text {{ expr }} more"` — scans for all `{{ }}` pairs,
 *   evaluates each, and concatenates. Undefined values become empty
 *   strings. Always returns a string.
 */
export function interpolateString(
  template: string,
  data: Record<string, unknown>,
  locale?: string,
): unknown {
  if (!template.includes("{{")) return template;

  // ── Sole template (type-preserving) ──────────────────────────────
  const soleExpr = extractSoleExpr(template);
  if (soleExpr !== null) {
    try {
      const result = evaluate(soleExpr, data, locale);
      if (result === undefined) return template;
      return result;
    } catch {
      return template;
    }
  }

  // ── Mixed template (string output) ──────────────────────────────
  let result = "";
  let i = 0;

  while (i < template.length) {
    const start = template.indexOf("{{", i);
    if (start === -1) {
      result += template.slice(i);
      break;
    }

    result += template.slice(i, start);

    const end = template.indexOf("}}", start + 2);
    if (end === -1) {
      // Unclosed template — append remainder as-is
      result += template.slice(start);
      break;
    }

    const expr = template.slice(start + 2, end).trim();
    try {
      const value = evaluate(expr, data, locale);
      if (value !== undefined) {
        result += String(value);
      }
    } catch {
      // Parse error in mixed template — treat as empty
    }

    i = end + 2;
  }

  return result;
}

/**
 * Deep-interpolate all string values in a props object.
 * Non-string values pass through unchanged.
 */
export function interpolateProps(
  props: Record<string, unknown>,
  data: Record<string, unknown>,
  locale?: string,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    result[key] = interpolateValue(value, data, locale);
  }
  return result;
}

function interpolateValue(
  value: unknown,
  data: Record<string, unknown>,
  locale?: string,
): unknown {
  if (typeof value === "string") return interpolateString(value, data, locale);
  if (Array.isArray(value)) {
    return value.map((item) => interpolateValue(item, data, locale));
  }
  if (typeof value === "object" && value !== null) {
    return interpolateProps(value as Record<string, unknown>, data, locale);
  }
  return value;
}

/** Resolve a plain dot-path used as a ForEach source. */
export function resolvePath(
  path: string,
  data: Record<string, unknown>,
): unknown {
  const parts = path.split(".");
  let current: unknown = data;
  for (const part of parts) {
    if (current == null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}
