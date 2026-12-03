import { useEffect, useState } from 'react';

type Settled<T> = { load: () => Promise<T> } & ({ ok: true; data: T } | { ok: false; error: unknown });

export interface AsyncState<T> {
  data: T | undefined;
  error: unknown;
  /** The call failed; `error` holds the reason. */
  failed: boolean;
  loading: boolean;
}

/**
 * Run `load` and keep its result; `null` means nothing to load.
 *
 * Memoize `load` (`useCallback` / `useMemo`): a new function starts a new call,
 * and the result of an outdated call is dropped.
 */
export const useAsync = <T>(load: (() => Promise<T>) | null): AsyncState<T> => {
  const [settled, setSettled] = useState<Settled<T>>();

  useEffect(() => {
    if (!load) return;
    let current = true;
    load().then(
      (data) => current && setSettled({ load, ok: true, data }),
      (error: unknown) => current && setSettled({ load, ok: false, error }),
    );
    return () => {
      current = false;
    };
  }, [load]);

  const result = load && settled?.load === load ? settled : undefined;
  return {
    data: result?.ok ? result.data : undefined,
    error: result && !result.ok ? result.error : undefined,
    failed: result?.ok === false,
    loading: load !== null && result === undefined,
  };
};
