import { Dot, type DotProps, type ScatterShapeProps } from "recharts";
import { cn } from "@/lib/utils";

// Recharts gives a fixed scatter symbol 64 square pixels of area.
const DEFAULT_POINT_AREA = 64;
const DEFAULT_POINT_RADIUS = Math.sqrt(DEFAULT_POINT_AREA / Math.PI);

export function renderFixedScatterPoint({
  cx,
  cy,
  size,
  className,
  ...props
}: ScatterShapeProps & Pick<DotProps, "className">) {
  if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(size)) {
    return null;
  }

  // Recharts animates the area and center. Scale the CSS radius by the same
  // factor as its default circle, keeping the point centered during motion.
  const scale = Math.sqrt(Math.max(size, 0) / DEFAULT_POINT_AREA);
  return (
    <Dot
      vectorEffect="non-scaling-stroke"
      {...props}
      className={cn("recharts-symbols pf-scatter-point", className)}
      cx={0}
      cy={0}
      r={DEFAULT_POINT_RADIUS}
      transform={`translate(${cx} ${cy}) scale(${scale})`}
    />
  );
}
