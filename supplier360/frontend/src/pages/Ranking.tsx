import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CompareChart, TrendChart } from '../components/charts';
import { Change, ClassBadge, Demo } from '../components/domain';
import { FilterBar, useFilters } from '../components/FilterBar';
import { Button, Card, Empty, Load, Page, Table } from '../components/ui';
import { query, useGet, type Row } from '../lib/api';
import { percent, score } from '../lib/format';

export default function Ranking() {
  const filters = useFilters(['entity_id', 'category', 'financial_year', 'period_id']);
  const [sort, setSort] = useState('overall');
  const [picked, setPicked] = useState<Row[]>([]);
  const [compare, setCompare] = useState(false);
  const scope = Object.fromEntries(filters.names.map((n) => [n, filters.values[n]]));
  const data = useGet(`/ranking${query({ ...scope, sort })}`, true);
  const comparison = useGet(compare && picked.length > 1 ? `/compare${query({ ...scope, supplier_ids: picked.map((p) => p.supplier_id) })}` : null, true);
  const loaded = compare && !!comparison.data && !comparison.isPlaceholderData;
  useEffect(() => { if (loaded) document.getElementById('comparison')?.scrollIntoView({ behavior: 'smooth' }); }, [loaded]);
  const toggle = (r: Row) => { setPicked((p) => (p.some((x) => x.supplier_id === r.supplier_id) ? p.filter((x) => x.supplier_id !== r.supplier_id) : [...p, r])); };
  return (
    <Page title="Ranking" about={data.data ? `Average of approved results, weighted delivery ${data.data.weights.delivery}%, quality ${data.data.weights.quality}%, compliance ${data.data.weights.compliance}%. A supplier needs at least ${data.data.minimum_results} results to be ranked.` : undefined}>
      <FilterBar filters={filters} />
      <Card flush title="Suppliers" about="Tick two to four suppliers to compare them." actions={<div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-sm font-semibold">Rank by<select className="field w-auto!" value={sort} onChange={(e) => setSort(e.target.value)}><option value="overall">Overall score</option><option value="delivery">Delivery</option><option value="quality">Quality</option><option value="compliance">Compliance</option></select></label><Button kind="primary" disabled={picked.length < 2} onClick={() => { setCompare(true); }}>Compare {picked.length || ''} selected</Button></div>}>
        <Load of={data} rows={8}>{(d) => <Table caption="Supplier ranking" rowKey="supplier_id" rows={d.items} empty={<Empty title="No approved results for these filters">Widen the filters or approve an evaluation.</Empty>} columns={[
          { key: 'pick', label: <span className="sr-only">Select</span>, render: (r) => { const on = picked.some((p) => p.supplier_id === r.supplier_id); return <input type="checkbox" className="size-4 accent-royal" aria-label={`Select ${r.supplier}`} checked={on} disabled={!on && picked.length >= 4} onChange={() => toggle(r)} />; } },
          { key: 'rank', label: 'Rank', render: (r) => r.rank ? <b>{r.rank}</b> : <span className="text-soft">Too few results</span> }, { key: 'supplier', label: 'Supplier', render: (r) => <div><span className="flex min-w-44 flex-wrap items-center gap-x-2"><Link className="font-semibold text-royal hover:underline" to={`/suppliers/${r.supplier_id}`}>{r.supplier}</Link><Demo show={r.is_demo} /></span><span className="text-soft">{r.category}</span></div> },
          ...['delivery', 'quality', 'compliance', 'overall'].map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1), right: true, render: (r: Row) => k === sort ? <b>{score(r[k])}</b> : score(r[k]) })), { key: 'classification', label: 'Classification', render: (r) => <ClassBadge label={r.classification} /> }, { key: 'results', label: 'Results', right: true }, { key: 'change', label: 'Change', render: (r) => <Change value={r.change} /> }]} />}</Load></Card>
      <div id="comparison" className="scroll-mt-28 space-y-5">{compare && picked.length > 1 && <Load of={comparison}>{(c) => <>
        <h2 className="text-xl font-bold text-navy">Comparison</h2>
        {c.warnings.map((w: string) => <p key={w} className="rounded-md bg-amber-tint px-4 py-3 text-amber">{w}</p>)}
        <p className="text-soft">{c.shared_periods.length ? `Based only on periods in which all of them have results: ${c.shared_periods.join(', ')}.` : 'These suppliers have no evaluation period in common, so their scores cannot be compared fairly.'}</p>
        <CompareChart items={c.items} />
        <Card title="Delivery and quality records" flush><Table caption="Delivery and quality records" rowKey="supplier_id" rows={c.items} empty={null} columns={[{ key: 'supplier', label: 'Supplier' }, { key: 'shared_results', label: 'Shared results', right: true }, { key: 'due', label: 'Deliveries due', right: true, render: (r) => r.deliveries.deliveries_due }, { key: 'late', label: 'Late', right: true, render: (r) => percent(r.deliveries.late_rate) }, { key: 'q', label: 'Inspections passed', right: true, render: (r) => percent(r.deliveries.quality_rate) }, { key: 'def', label: 'Defective', right: true, render: (r) => percent(r.deliveries.defect_rate) }, { key: 'rej', label: 'Rejected', right: true, render: (r) => percent(r.deliveries.rejection_rate) }]} /></Card>
        <div className="grid gap-5 lg:grid-cols-2">{c.items.map((i: Row) => <TrendChart key={i.supplier_id} rows={i.trend} title={i.supplier} about="Trend by period" />)}</div>
      </>}</Load>}</div>
    </Page>
  );
}
