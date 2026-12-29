import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { ApiError, toApiError } from '@/api/errors';

/** Read data. Cached, refetched on focus/pull-to-refresh; errors come back typed. */
export function useApi<T>(key: QueryKey, fn: () => Promise<T>, opts: { enabled?: boolean } = {}) {
  const q = useQuery<T, ApiError>({
    queryKey: key,
    queryFn: async () => {
      try { return await fn(); } catch (e) { throw toApiError(e); }
    },
    enabled: opts.enabled ?? true,
  });
  return {
    data: q.data,
    error: q.error,
    loading: q.isPending && q.fetchStatus !== 'idle',
    refreshing: q.isRefetching,
    refetch: () => { void q.refetch(); },
  };
}

/**
 * A write. On success every cached query is invalidated, so the screens behind
 * refresh themselves — the same rule as the web app's `subscribeToData`.
 * `fieldErrors` holds the API's VALIDATION messages keyed by field name.
 */
export function useAction<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const qc = useQueryClient();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const m = useMutation<R, ApiError, A>({
    mutationFn: async (args) => {
      try { return await fn(...args); } catch (e) { throw toApiError(e); }
    },
    onMutate: () => setFieldErrors({}),
    onSuccess: () => qc.invalidateQueries(),
    onError: (e) => setFieldErrors(e.fieldErrors ?? {}),
  });
  /** Like `run`, and hands back what the API returned (for a new id or an invitation link). */
  const runFor = useCallback(async (...args: A): Promise<{ ok: true; value: R } | { ok: false }> => {
    try { return { ok: true, value: await m.mutateAsync(args) }; } catch { return { ok: false }; }
  }, [m]);
  /** Resolves true on success, false on failure (the error is in `error` / `fieldErrors`). */
  const run = useCallback(async (...args: A): Promise<boolean> => (await runFor(...args)).ok, [runFor]);
  return {
    run,
    runFor,
    result: m.data,
    busy: m.isPending,
    /** The last error, unless it was only field errors (those show under the fields). */
    error: m.error && !(m.error.code === 'VALIDATION' && Object.keys(m.error.fieldErrors).length) ? m.error : null,
    fieldErrors,
    setFieldErrors,
    done: m.isSuccess,
    reset: () => { m.reset(); setFieldErrors({}); },
  };
}
