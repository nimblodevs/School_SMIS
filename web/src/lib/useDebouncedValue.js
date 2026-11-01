import { useEffect, useState } from "react";

/**
 * Returns the value after it has stayed unchanged for `delay` milliseconds.
 * Used to keep per-keystroke searches from hammering the API.
 */
export function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
