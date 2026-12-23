import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { query } from '../lib/api';

/** Search, filters and page number for a list, kept in the page address. */
export function useList(names: string[], size = 20) {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(['q', ...names].map((n) => [n, params.get(n) ?? '']));
  const page = Number(params.get('page')) || 1;
  const set = (name: string, value: string) => setParams((p) => { if (value) p.set(name, value); else p.delete(name); if (name !== 'page') p.delete('page'); return p; }, { replace: name !== 'page' });
  return { values, page, size, set, go: (n: number) => set('page', String(n)), search: query({ ...values, page, size }), active: Object.values(values).some(Boolean) };
}
type List = ReturnType<typeof useList>;
export function ListTools({ list, placeholder, selects }: { list: List; placeholder?: string; selects: [string, string, [string | number, string][]][] }) {
  const [text, setText] = useState(list.values.q);
  useEffect(() => { if (text === list.values.q) return; const id = setTimeout(() => list.set('q', text), 300); return () => clearTimeout(id); });
  return (
    <div className="flex flex-wrap gap-3 px-5 py-4">
      {placeholder && <div className="relative min-w-56 flex-[2]"><Search size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-soft" aria-hidden /><input type="search" aria-label={placeholder} placeholder={placeholder} className="field pl-9!" value={text} onChange={(e) => setText(e.target.value)} /></div>}
      {selects.map(([name, label, options]) => <select key={name} aria-label={label} className="field max-w-60 min-w-36 flex-1" value={list.values[name]} onChange={(e) => list.set(name, e.target.value)}><option value="">{label}: all</option>{options.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>)}
    </div>
  );
}
