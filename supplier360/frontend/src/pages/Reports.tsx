import { FileDown } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { FilterBar, useFilters } from '../components/FilterBar';
import { Button, Card, cx, Empty, Load, Page, Problem, Table } from '../components/ui';
import { download, query, useGet, useSend, type Row } from '../lib/api';
import { date, money, score } from '../lib/format';

const show = (v: any, kind: string) => v == null || v === '' ? '–' : kind === 'money' ? money(v) : kind === 'date' ? date(v) : kind === 'percent' ? `${v}%` : kind === 'score' ? score(v) : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : typeof v === 'number' ? v.toLocaleString('en-US') : String(v);

export default function Reports() {
  const [params, setParams] = useSearchParams();
  const key = params.get('report') ?? 'evaluations';
  const filters = useFilters(['entity_id', 'supplier_id', 'category', 'contract_id', 'financial_year', 'period_id', 'date_from', 'date_to']);
  const list = useGet<Row[]>('/reports');
  const blocked = key === 'supplier' && !filters.values.supplier_id;
  const values = Object.fromEntries(filters.names.map((n) => [n, filters.values[n]]));
  const report = useGet(blocked ? null : `/reports/${key}${query({ ...values, format: 'json' })}`);
  const get = useSend((format: string) => download(`/reports/${key}${query({ ...values, format })}`));
  const formats = [['pdf', 'PDF'], ['xlsx', 'Excel'], ['csv', 'CSV']];
  return (
    <Page title="Reports" about="Check the preview, then download. Every download is recorded in the audit trail.">
      <div className="grid items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Reports" className="rounded-lg border border-line bg-white p-2"><Load of={list}>{(rows) => <>
          <select className="field lg:hidden" aria-label="Report" value={key} onChange={(e) => setParams((p) => { p.set('report', e.target.value); return p; })}>{rows.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}</select>
          <ul className="hidden lg:block">{rows.map((r) => <li key={r.key}><button type="button" aria-current={r.key === key} onClick={() => setParams((p) => { p.set('report', r.key); return p; })} className={cx('w-full rounded-md px-3 py-2 text-left', r.key === key ? 'bg-royal-tint font-semibold text-royal-dark' : 'hover:bg-page')}>{r.name}</button></li>)}</ul></>}</Load></nav>
        <div className="min-w-0 space-y-5"><FilterBar filters={filters} /><Problem error={get.error} />
          {blocked ? <Card><Empty title="Choose a supplier">This report covers one supplier. Pick it in the filters above.</Empty></Card> : <Load of={report} rows={8}>{(r) => (
            <Card title={r.title} about={list.data?.find((x) => x.key === key)?.description} flush actions={<div className="flex gap-2">{formats.map(([f, label]) => <Button key={f} small busy={get.isPending && get.variables === f} disabled={get.isPending || !r.rows.length} onClick={() => get.mutate(f)}><FileDown size={15} aria-hidden />{label}</Button>)}</div>}>
              {r.summary.length > 0 && <dl className="flex flex-wrap gap-x-10 gap-y-2 px-5 pb-4">{r.summary.map(([k, v]: [string, any]) => <div key={k}><dt className="text-sm text-soft">{k}</dt><dd className="text-lg font-bold text-navy">{typeof v === 'number' ? v.toLocaleString('en-US') : v ?? '–'}</dd></div>)}</dl>}
              <Table caption={r.title} rowKey="_" rows={r.rows.slice(0, 100)} empty={<Empty title="No records for these filters">Widen the period or clear a filter.</Empty>} columns={r.columns.map((c: Row) => ({ key: c.key, label: c.label, right: ['number', 'money', 'score', 'percent'].includes(c.kind), render: (x: Row) => show(x[c.key], c.kind) }))} />
              <div className="space-y-1 border-t border-line px-5 py-3 text-sm text-soft">{r.rows.length > 100 && <p>The preview shows 100 of {r.rows.length} rows. Downloads contain them all.</p>}{r.notes.map((n: string) => <p key={n}>{n}</p>)}</div>
            </Card>)}</Load>}
        </div>
      </div>
    </Page>
  );
}
