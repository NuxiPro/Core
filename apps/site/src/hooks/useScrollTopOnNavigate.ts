import { useRouterState } from "@tanstack/react-router";
import { type RefObject, useEffect } from "react";

/*
 * Puts the app-shell content column back at the top on every navigation.
 * Inside the shell the document itself never scrolls, so the router's
 * window-level scroll restoration has nothing to reset: this hook does it.
 */
export function useScrollTopOnNavigate<T extends HTMLElement>(scrollRef: RefObject<T | null>) {
  // Subscribing to the pathname only: search or hash changes must not re-run it.
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [pathname, scrollRef]);
}
