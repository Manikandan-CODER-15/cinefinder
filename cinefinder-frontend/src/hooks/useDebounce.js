import { useEffect, useState } from "react";

/**
 * Delays updating a value until the user stops changing it for `delayMs`.
 * Used on the search bar so we don't fire an API call on every single keystroke.
 */
export function useDebounce(value, delayMs = 400) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}
