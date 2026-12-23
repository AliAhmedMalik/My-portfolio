import { useSearchParams } from 'react-router-dom';
import { query, useGet, type Row } from '../lib/api';
import { useAuth, useMeta } from '../lib/auth';
import { Button } from './ui';

export type FilterName = 'entity_id' | 'supplier_id' | 'category' | 'contract_id' | 'financial_year' | 'period_id' | 'date_from' | 'date_to';
const LABEL: Record<FilterName, string> = { entity_id: 'Institution', supplier_id: 'Supplier', category: 'Category', contract_id: 'Contract', financial_year: 'Financial year', period_id: 'Period', date_from: 'From', date_to: 'To' };

/** Filters live in the page address, so a filtered view can be bookmarked and shared. */
export function useFilters(names: FilterName[]) {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(names.map((n) => [n, params.get(n) ?? ''])) as Record<FilterName, string>;
  const set = (name: string, value: string) => setParams((p) => { if (value) p.set(name, value); else p.delete(name); p.delete('page'); return p; }, { replace: true });
  const clear = () => setParams((p) => { names.forEach((n) => p.delete(n)); return p; }, { replace: true });
  return { values, set, clear, search: query(values), names };
}

export function FilterBar({ filters }: { filters: ReturnType<typeof useFilters> }) {
  const { user } = useAuth();
  const { values, set, clear, names } = filters;
  const meta = useMeta();
  const has = (n: FilterName) => names.includes(n);
  const entities = useGet<Row[]>(has('entity_id') && !user?.entity ? '/entities' : null).data ?? [];
  const periods = useGet<Row[]>(has('period_id') || has('financial_year') ? '/periods' : null).data ?? [];
  const suppliers = useGet(has('supplier_id') ? '/suppliers?size=200' : null).data?.items ?? [];
  const contracts = useGet(has('contract_id') ? `/contracts${query({ size: 500, supplier_id: values.supplier_id })}` : null).data?.items ?? [];
  const options: Record<string, [string | number, string][]> = {
    entity_id: entities.map((e) => [e.id, e.name]), supplier_id: suppliers.map((s: Row) => [s.id, s.name]), category: meta.categories.map((c: string) => [c, c]),
    contract_id: contracts.map((c: Row) => [c.id, c.reference]), financial_year: [...new Set(periods.map((p) => p.financial_year))].map((y) => [y, y]),
    period_id: periods.filter((p) => !values.financial_year || p.financial_year === values.financial_year).map((p) => [p.id, p.name]),
  };
  const shown = names.filter((n) => n !== 'entity_id' || !user?.entity);
  return (
    <div className="no-print flex flex-wrap items-end gap-3 rounded-lg border border-line bg-white px-5 py-4">
      {user?.entity && has('entity_id') && <p className="mr-2 max-w-52 self-center text-sm"><span className="block text-soft">Institution</span><span className="font-semibold">{user.entity.name}</span></p>}
      {shown.map((n) => (
        <label key={n} className="min-w-36 flex-1 text-sm font-semibold">{LABEL[n]}
          {n.startsWith('date') ? <input type="date" className="field mt-1 font-normal" value={values[n]} onChange={(e) => set(n, e.target.value)} />
            : <select className="field mt-1 font-normal" value={values[n]} onChange={(e) => { if (n === 'financial_year') set('period_id', ''); set(n, e.target.value); }}><option value="">All</option>{options[n].map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}
        </label>
      ))}
      {names.some((n) => values[n]) && <Button kind="quiet" onClick={clear}>Clear filters</Button>}
    </div>
  );
}
