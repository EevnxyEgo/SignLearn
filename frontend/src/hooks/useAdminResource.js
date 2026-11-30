import { useCallback, useEffect, useRef, useState } from "react";
import { normalizeError } from "../services/api";

export function useAdminResource(loader, deps = [], { enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);

  const seqRef = useRef(0);
  const aliveRef = useRef(true);

  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const run = useCallback(async ({ quiet = false } = {}) => {
    const seq = ++seqRef.current;

    if (!quiet) setLoading(true);
    setError(null);

    try {
      const result = await loaderRef.current();
      if (!aliveRef.current || seq !== seqRef.current) return null;
      setData(result);
      return result;
    } catch (err) {
      if (!aliveRef.current || seq !== seqRef.current) return null;
      setError(normalizeError(err));
      return null;
    } finally {
      if (aliveRef.current && seq === seqRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, run, ...deps]);

  const reload = useCallback(() => run({ quiet: true }), [run]);

  return { data, loading, error, reload, setData };
}

export function useFlash(timeout = 3500) {
  const [flash, setFlash] = useState(null);
  const timerRef = useRef(null);

  const clear = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    setFlash(null);
  }, []);

  const show = useCallback(
    (type, message) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setFlash({ type, message });
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setFlash(null);
      }, timeout);
    },
    [timeout],
  );

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  return { flash, show, clear };
}

export async function runMutation(fn) {
  try {
    const result = await fn();
    return { ok: true, result };
  } catch (err) {
    const e = normalizeError(err);
    return { ok: false, message: e.message, code: e.code, errors: e.errors ?? [] };
  }
}

export function fieldErrors(errors = []) {
  return Object.fromEntries((errors ?? []).map((e) => [e.field, e.message]));
}
