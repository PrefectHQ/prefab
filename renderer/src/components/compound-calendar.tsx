/**
 * Calendar and DatePicker — split from compound.tsx because they pull
 * in date-fns (~169 KB). Lazy-loaded via the registry so the cost is
 * only paid when these component types appear in the tree.
 */

import { useState, useMemo } from "react";
import { format, isValid, parseISO } from "date-fns";
import { CalendarIcon, ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getAccessibleNameProps,
  type AccessibleNameProps,
} from "../accessibility";
import { Calendar as ShadcnCalendar } from "@/ui/calendar";
import {
  Popover as ShadcnPopover,
  PopoverTrigger,
  PopoverContent,
} from "@/ui/popover";

import type { DateRange } from "react-day-picker";
import { getFieldControlProps, type FieldControlProps } from "../field-context";

function parseCalendarDate(value: unknown): Date | undefined {
  if (typeof value !== "string" || !value) return undefined;
  const date = parseISO(value);
  return isValid(date) ? date : undefined;
}

// ── Calendar ────────────────────────────────────────────────────────────

interface PrefabCalendarProps extends AccessibleNameProps {
  disabled?: boolean;
  mode?: "single" | "range" | "multiple";
  value?: string;
  onSelect?: (value: unknown) => void;
  className?: string;
}

export function PrefabCalendar({
  mode = "single",
  disabled,
  value,
  onSelect,
  className,
  ...accessibleName
}: PrefabCalendarProps) {
  const selected = useMemo(() => {
    if (typeof value !== "string" || !value) return undefined;
    if (mode === "range") {
      try {
        const parsed = JSON.parse(value) as { from?: string; to?: string };
        return {
          from: parseCalendarDate(parsed.from),
          to: parseCalendarDate(parsed.to),
        } as DateRange;
      } catch {
        return undefined;
      }
    }
    if (mode === "multiple") {
      try {
        const dates = JSON.parse(value) as string[];
        return dates
          .map(parseCalendarDate)
          .filter((date) => date !== undefined);
      } catch {
        return undefined;
      }
    }
    return parseCalendarDate(value);
  }, [value, mode]);

  const defaultMonth = useMemo(() => {
    if (!selected) return undefined;
    if (mode === "range") return (selected as DateRange).from;
    if (mode === "multiple") return (selected as Date[])[0];
    return selected as Date;
  }, [selected, mode]);

  const [rangeComplete, setRangeComplete] = useState(() => {
    if (mode !== "range" || !selected) return false;
    const range = selected as DateRange;
    return !!range.from && !!range.to;
  });

  const calendarClassName = cn("rounded-lg border border-border", className);

  if (mode === "range") {
    return (
      <ShadcnCalendar
        {...getAccessibleNameProps(accessibleName)}
        disabled={disabled}
        disableNavigation={disabled}
        mode="range"
        numberOfMonths={2}
        defaultMonth={defaultMonth}
        selected={selected as DateRange}
        onSelect={(range: DateRange | undefined, triggerDate: Date) => {
          if (!onSelect) return;
          if (rangeComplete) {
            onSelect(JSON.stringify({ from: triggerDate.toISOString() }));
            setRangeComplete(false);
            return;
          }
          if (range) {
            onSelect(
              JSON.stringify({
                from: range.from?.toISOString(),
                to: range.to?.toISOString(),
              }),
            );
            setRangeComplete(!!range.from && !!range.to);
          }
        }}
        className={calendarClassName}
      />
    );
  }

  if (mode === "multiple") {
    return (
      <ShadcnCalendar
        {...getAccessibleNameProps(accessibleName)}
        disabled={disabled}
        disableNavigation={disabled}
        mode="multiple"
        defaultMonth={defaultMonth}
        selected={selected as Date[]}
        onSelect={(dates: Date[] | undefined) => {
          if (!onSelect) return;
          if (dates) {
            onSelect(JSON.stringify(dates.map((d) => d.toISOString())));
          }
        }}
        className={calendarClassName}
      />
    );
  }

  return (
    <ShadcnCalendar
      {...getAccessibleNameProps(accessibleName)}
      disabled={disabled}
      disableNavigation={disabled}
      mode="single"
      defaultMonth={defaultMonth}
      selected={selected as Date | undefined}
      onSelect={(date: Date | undefined) => {
        if (date && onSelect) onSelect(date.toISOString());
      }}
      className={calendarClassName}
    />
  );
}

// ── DatePicker ──────────────────────────────────────────────────────────

interface PrefabDatePickerProps extends FieldControlProps {
  disabled?: boolean;
  placeholder?: string;
  value?: string;
  onSelect?: (value: unknown) => void;
  className?: string;
}

export function PrefabDatePicker({
  placeholder = "Pick a date",
  disabled,
  value,
  onSelect,
  className,
  ...accessibleName
}: PrefabDatePickerProps) {
  const [open, setOpen] = useState(false);
  if (disabled && open) setOpen(false);

  const selectedDate = useMemo(() => parseCalendarDate(value), [value]);

  const handleSelect = (date: unknown) => {
    const d = date as Date | undefined;
    if (d && onSelect) {
      onSelect(d.toISOString());
    }
    setOpen(false);
  };

  return (
    <ShadcnPopover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        {...getFieldControlProps(accessibleName)}
        disabled={disabled}
        className={cn(
          "pf-button pf-button-variant-outline pf-button-size-default w-full justify-between text-left font-normal",
          !selectedDate && "text-muted-foreground",
          className,
        )}
      >
        <span className="flex items-center gap-1.5">
          <CalendarIcon className="size-4" />
          {selectedDate ? format(selectedDate, "PPP") : placeholder}
        </span>
        <ChevronDownIcon className="size-4 opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <ShadcnCalendar
          mode="single"
          defaultMonth={selectedDate}
          selected={selectedDate}
          onSelect={handleSelect}
        />
      </PopoverContent>
    </ShadcnPopover>
  );
}
