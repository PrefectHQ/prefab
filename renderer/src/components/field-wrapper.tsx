/**
 * Field and ChoiceCard wrappers.
 *
 * Field: plain <div> that groups label + control + error, propagates
 * disabled and invalid states to its controls.
 *
 * ChoiceCard: Field subclass wrapped in a <label> for click-anywhere-
 * to-toggle behavior, with a bordered card appearance.
 */

import {
  getAccessibleNameProps,
  type AccessibleNameProps,
} from "../accessibility";
import * as React from "react";
import { cn } from "@/lib/utils";
import { FieldContext } from "../field-context";

interface PrefabFieldProps extends AccessibleNameProps {
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
}

function useFieldState(invalid = false, disabled = false) {
  const parent = React.useContext(FieldContext);
  const [errorIds, setErrorIds] = React.useState<string[]>([]);
  const registerError = React.useCallback((id: string) => {
    setErrorIds((ids) => [...ids, id]);
    return () => setErrorIds((ids) => ids.filter((current) => current !== id));
  }, []);

  return React.useMemo(
    () => ({
      invalid,
      disabled: disabled || !!parent?.disabled,
      errorIds,
      registerError,
    }),
    [invalid, disabled, parent?.disabled, errorIds, registerError],
  );
}

export function PrefabField({
  invalid,
  disabled,
  className,
  children,
  ...accessibleName
}: PrefabFieldProps) {
  const field = useFieldState(invalid, disabled);
  return (
    <FieldContext.Provider value={field}>
      <div
        {...getAccessibleNameProps(accessibleName)}
        data-slot="field"
        data-invalid={field.invalid || undefined}
        data-disabled={field.disabled || undefined}
        className={cn("pf-field group/field flex flex-col gap-1.5", className)}
      >
        {children}
      </div>
    </FieldContext.Provider>
  );
}

export function PrefabChoiceCard({
  invalid,
  disabled,
  className,
  children,
  ...accessibleName
}: PrefabFieldProps) {
  const field = useFieldState(invalid, disabled);
  return (
    <FieldContext.Provider value={field}>
      <label
        {...getAccessibleNameProps(accessibleName)}
        data-disabled={field.disabled || undefined}
        className="pf-field-label"
      >
        <div
          data-slot="field"
          data-invalid={field.invalid || undefined}
          data-disabled={field.disabled || undefined}
          className={cn(
            "pf-field group/field flex items-center justify-between gap-2",
            className,
          )}
        >
          {children}
        </div>
      </label>
    </FieldContext.Provider>
  );
}

interface PrefabFieldTextProps extends AccessibleNameProps {
  className?: string;
  children?: React.ReactNode;
}

export function PrefabFieldTitle({
  className,
  children,
  ...accessibleName
}: PrefabFieldTextProps) {
  return (
    <span
      {...getAccessibleNameProps(accessibleName)}
      className={cn("pf-field-title", className)}
    >
      {children}
    </span>
  );
}

export function PrefabFieldDescription({
  className,
  children,
  ...accessibleName
}: PrefabFieldTextProps) {
  return (
    <span
      {...getAccessibleNameProps(accessibleName)}
      className={cn("pf-field-description", className)}
    >
      {children}
    </span>
  );
}

export function PrefabFieldContent({
  className,
  children,
  ...accessibleName
}: PrefabFieldTextProps) {
  return (
    <div
      {...getAccessibleNameProps(accessibleName)}
      className={cn("pf-field-content grid", className)}
    >
      {children}
    </div>
  );
}

export function PrefabFieldError({
  id: explicitId,
  className,
  children,
  ...accessibleName
}: PrefabFieldTextProps & { id?: string }) {
  const field = React.useContext(FieldContext);
  const generatedId = React.useId();
  const id = explicitId ?? generatedId;
  const registerError = field?.registerError;
  React.useLayoutEffect(() => registerError?.(id), [registerError, id]);

  return (
    <p
      {...getAccessibleNameProps(accessibleName)}
      id={id}
      hidden={!field?.invalid}
      className={cn("pf-field-error", className)}
    >
      {children}
    </p>
  );
}
