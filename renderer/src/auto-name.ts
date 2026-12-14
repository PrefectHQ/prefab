/**
 * Auto-naming for stateful components.
 *
 * When a stateful component (Input, Slider, Checkbox, etc.) appears in the
 * JSON tree without a `name` prop, the renderer assigns one automatically.
 * This mirrors Python's eager name generation so protocol/JSON authors
 * don't need to supply names manually.
 */

import { interpolateString } from "./interpolation";
import { localDate } from "./local-date";

/**
 * Stateful component types that get auto-generated names when `name` is
 * missing.  Mirrors the Python `StatefulMixin` subclass list.
 */
export const STATEFUL_TYPES = new Set([
  "Input",
  "Textarea",
  "Checkbox",
  "Switch",
  "Slider",
  "Calendar",
  "DatePicker",
  "DropZone",
  "Select",
  "RadioGroup",
  "Combobox",
  "Tree",
  "Tabs",
  "Pages",
]);

/** Each RenderTree pass gets a fresh allocator. Context-only updates and
 * StrictMode render the same control again without consuming another name. */
export class AutoNames {
  private readonly indices = new Map<string, number>();

  assign(type: string, props: Record<string, unknown>, id: string) {
    if (!STATEFUL_TYPES.has(type) || "name" in props) return;
    let index = this.indices.get(id);
    if (index === undefined) {
      index = this.indices.size + 1;
      this.indices.set(id, index);
    }
    const name = `${type.toLowerCase()}_${index}`;
    props.name = name;
    return name;
  }
}

/**
 * Walk a component tree and collect initial values from named stateful
 * components (e.g. Slider value=0.75 with name="volume" → {volume: 0.75}).
 * Only collects values for keys not already present in `existing`.
 */
export function collectComponentState(
  node: {
    type: string;
    name?: unknown;
    value?: unknown;
    checked?: unknown;
    selected?: unknown;
    children?: unknown[];
  },
  existing: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const walk = (n: typeof node) => {
    if (
      STATEFUL_TYPES.has(n.type) &&
      typeof n.name === "string" &&
      !(n.name in existing)
    ) {
      let val: unknown = n.type === "DropZone" ? [] : n.value;

      // A clock-based default must be readable on submit even if the user
      // never opens the picker. Leave state-bound templates live.
      if (
        (n.type === "DatePicker" || n.type === "Calendar") &&
        typeof val === "string" &&
        /^\s*\{\{\s*\$(today|now)\s*(?:\||\}\})/.test(val)
      ) {
        const initial = interpolateString(val, existing);
        if (localDate(initial)) val = initial;
      }

      // Select/RadioGroup: default lives on children (selected/value)
      if (val === undefined && n.children) {
        if (n.type === "Select") {
          const selected = n.children.find((c) => (c as typeof n).selected) as
            typeof n | undefined;
          if (selected) val = selected.value;
        } else if (n.type === "RadioGroup") {
          const checked = n.children.find((c) => (c as typeof n).value) as
            typeof n | undefined;
          if (checked) val = (checked as Record<string, unknown>).option;
        }
      }

      if (
        val !== undefined &&
        !(typeof val === "string" && val.includes("{{"))
      ) {
        result[n.name] = val;
      }
    }
    if (n.children) {
      for (const child of n.children as (typeof node)[]) walk(child);
    }
  };
  walk(node);
  return result;
}
