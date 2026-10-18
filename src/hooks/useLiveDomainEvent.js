import { useEffect, useRef } from "react";

/**
 * Subscribe to `smartweb:domain-event` and run `onMatch` when `match` returns true.
 * Debounces by default so burst mutations don't spam refetches.
 */
export function useLiveDomainEvent(match, onMatch, debounceMs = 220) {
  const matchRef = useRef(match);
  const onMatchRef = useRef(onMatch);

  useEffect(() => {
    matchRef.current = match;
    onMatchRef.current = onMatch;
  }, [match, onMatch]);

  useEffect(() => {
    let timer;
    const handler = (event) => {
      const payload = event.detail;
      if (!matchRef.current?.(payload, event)) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        onMatchRef.current?.(payload, event);
      }, debounceMs);
    };
    window.addEventListener("smartweb:domain-event", handler);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("smartweb:domain-event", handler);
    };
  }, [debounceMs]);
}
