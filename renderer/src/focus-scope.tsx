import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { usePortalContainer } from "./portal-container";

export type FocusTarget = (id: string, signal?: AbortSignal) => Promise<void>;

const FocusContext = createContext<FocusTarget | undefined>(undefined);

/** Restrict focus requests to this tree and its own overlay portal. */
export function FocusScope({ children }: { children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  const portal = usePortalContainer();
  const currentPortal = useRef(portal);
  // Mount actions can start before the parent creates its portal container.
  useLayoutEffect(() => {
    currentPortal.current = portal;
  }, [portal]);

  const focusTarget: FocusTarget = async (id, signal) => {
    const owner = content.current?.ownerDocument;
    const view = owner?.defaultView;
    if (!view || owner.visibilityState === "hidden" || signal?.aborted) return;

    // Let React commit state updates (including conditionally mounted
    // children) before looking up the target.
    await new Promise<void>((resolve) => {
      view.requestAnimationFrame(() =>
        view.requestAnimationFrame(() => resolve()),
      );
    });
    if (!content.current?.isConnected || signal?.aborted) return;

    const selector = `#${CSS.escape(id)}`;
    const target =
      content.current.querySelector<HTMLElement>(selector) ??
      currentPortal.current?.querySelector<HTMLElement>(selector);
    if (
      target instanceof HTMLElement &&
      !target.closest(
        ":disabled,[aria-disabled='true'],[inert],[hidden],[aria-hidden='true']",
      )
    ) {
      target.focus();
    }
  };

  return (
    <FocusContext.Provider value={focusTarget}>
      <div ref={content} className="contents" data-prefab-focus-scope="">
        {children}
      </div>
    </FocusContext.Provider>
  );
}

export function useFocusTarget(): FocusTarget | undefined {
  return useContext(FocusContext);
}
