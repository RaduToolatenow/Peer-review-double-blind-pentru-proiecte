import { DependencyList, useCallback, useEffect, useState } from 'react';
import { useLang } from './i18n';

/** Loads data for a page and keeps its loading and error state. */
export function useLoad<T>(load: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // The caller's deps decide when to load again, like useEffect. A new language loads again too,
  // so texts written by the server (messages, notifications) follow the switch (D-037).
  const { lang } = useLang();
  const run = useCallback(load, [...deps, lang]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await run());
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setLoading(false);
    }
  }, [run]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, setData, error, loading, reload };
}
