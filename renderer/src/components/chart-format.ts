import { interpolateString } from "../interpolation";
import { useStateContext } from "../state-context";

/** Resolve chart tick and tooltip values through the app's expression pipes. */
export function useChartValueFormatter(format?: string) {
  const locale = useStateContext()?.getLocale();
  if (!format || format === "auto") return undefined;
  return (value: unknown) => {
    const formatted = interpolateString(
      `{{ _v | ${format} }}`,
      { _v: value },
      locale,
    );
    return formatted == null ? "" : String(formatted);
  };
}
