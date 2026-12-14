import { useEffect, useState } from 'react';

export async function api(path, options) {
  const response = await fetch('/api' + path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new Error(data?.error ?? 'The service is temporarily unavailable.');
  }
  return data;
}

export function saveRecord(path, method, body) {
  return api(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function useResource(path) {
  const [result, setResult] = useState({ path: null, data: null, error: '' });

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setResult({ path, data, error: '' });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ path, data: null, error: error.message });
    });
    return () => controller.abort();
  }, [path]);

  return result.path === path ? result : { data: null, error: '' };
}
