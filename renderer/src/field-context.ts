import { createContext, type AriaAttributes } from "react";
import {
  getAccessibleNameProps,
  type AccessibleNameProps,
} from "./accessibility";

interface FieldState {
  disabled: boolean;
  invalid: boolean;
  errorIds: string[];
  registerError: (id: string) => () => void;
}

export const FieldContext = createContext<FieldState | null>(null);

type ValidationAttributes = Pick<
  AriaAttributes,
  "aria-invalid" | "aria-describedby"
>;

export interface FieldControlProps
  extends AccessibleNameProps, ValidationAttributes {
  id?: string;
}

export function getFieldControlProps(
  props: FieldControlProps,
): FieldControlProps {
  return {
    ...getAccessibleNameProps(props),
    id: props.id,
    "aria-invalid": props["aria-invalid"],
    "aria-describedby": props["aria-describedby"],
  };
}

const formControls = new Set([
  "Input",
  "Textarea",
  "Checkbox",
  "Switch",
  "Select",
  "Combobox",
  "Radio",
  "RadioGroup",
  "Slider",
  "DatePicker",
  "DropZone",
]);

export function applyFieldState(
  type: string,
  props: Record<string, unknown>,
  field: FieldState | null,
): void {
  if (!field) return;
  const isControl = formControls.has(type);
  if (
    field.disabled &&
    (isControl || type === "Button" || type === "Calendar")
  ) {
    props.disabled = true;
  }
  if (field.invalid && isControl) {
    props["aria-invalid"] = true;
    if (field.errorIds.length > 0) {
      props["aria-describedby"] = field.errorIds.join(" ");
    }
  }
}
