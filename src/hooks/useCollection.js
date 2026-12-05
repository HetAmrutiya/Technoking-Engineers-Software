import { useEffect, useState } from 'react';
import { api } from '../services/db';

const cache = {};

/** Live subscription to a collection. Returns [rows, loading]. */
export function useCollection(col) {
  const [rows, setRows] = useState(cache[col] || []);
  const [loading, setLoading] = useState(!cache[col]);
  useEffect(() => {
    if (!col) return undefined;
    return api.subscribe(col, (r) => { cache[col] = r; setRows(r); setLoading(false); });
  }, [col]);
  return [rows, loading];
}

/** Subscribes to several collections and returns a map { col: rows }. */
export function useCollections(cols) {
  const key = cols.join('|');
  const [data, setData] = useState(() => Object.fromEntries(cols.map((c) => [c, cache[c] || []])));
  useEffect(() => {
    const unsubs = cols.map((c) => api.subscribe(c, (r) => { cache[c] = r; setData((d) => ({ ...d, [c]: r })); }));
    return () => unsubs.forEach((u) => u && u());
  }, [key]); // eslint-disable-line
  return data;
}
