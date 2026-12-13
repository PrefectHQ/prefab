import { useEffect, type ReactNode } from "react";

/** Fire an action callback once on mount. Renders children transparently. */
export function MountEffect({
  onMount,
  children,
}: {
  onMount: () => void;
  children: ReactNode;
}) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    onMount();
  }, []);
  return <>{children}</>;
}
