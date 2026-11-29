import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiClientError } from './api';

interface AsyncState<T> {
  data: T | null;
  error: ApiClientError | null;
  loading: boolean;
}

/**
 * Small data-fetching hook with reload support and stale-response protection.
 *  - Explicit `reload()` preserves previous `data` in place to avoid UI flicker.
 *  - Changing `deps` (e.g., switching to another ticket) immediately clears stale `data`.
 */
export function useAsync<T>(load: () => Promise<T>, deps: readonly unknown[]) {
  const [state, setState] = useState<AsyncState<T>>({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const lastTickRef = useRef(0);

  useEffect(() => {
    let active = true;
    const isReload = tick !== lastTickRef.current;
    lastTickRef.current = tick;

    setState((s) => ({
      data: isReload ? s.data : null,
      error: null,
      loading: true,
    }));

    load().then(
      (data) => active && setState({ data, error: null, loading: false }),
      (error: unknown) =>
        active &&
        setState((s) => ({
          data: isReload ? s.data : null,
          error: error instanceof ApiClientError ? error : new ApiClientError(0, 'INTERNAL'),
          loading: false,
        })),
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { ...state, reload };
}
