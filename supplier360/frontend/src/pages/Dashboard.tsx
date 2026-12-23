import { AlertTriangle, ClipboardList, Clock } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DeliveriesChart, DistributionChart, TrendChart } from '../components/charts';
import { Change, ClassBadge, Demo, DimensionBars } from '../components/domain';
import { FilterBar, useFilters } from '../components/FilterBar';
import { Card, Empty, Load, Page, Table } from '../components/ui';
import { useGet, type Row } from '../lib/api';
import { useAuth } from '../lib/auth';
import { date, percent, score } from '../lib/format';

const Figure = ({ label, value, note, to }: { label: string; value: ReactNode; note?: ReactNode; to?: string }) => {
  const body = <><dt className="text-sm text-soft">{label}</dt><dd className="mt-0.5 text-2xl font-bold tracking-tight text-navy">{value}</dd>{note && <dd className="text-sm text-soft">{note}</dd>}</>;
  return <div className="border-line bg-white px-5 py-4">{to ? <Link to={to} className="block hover:underline">{body}</Link> : body}</div>;
};

export default function Dashboard() {
  const { user } = useAuth();
  const filters = useFilters(['entity_id', 'supplier_id', 'category', 'contract_id', 'financial_year', 'period_id', 'date_from', 'date_to']);
  const data = useGet(`/dashboard${filters.search}`, true);
  const alerts = useGet('/notifications?unread=true&size=5').data?.items ?? [];
  return (
    <Page title="Dashboard" about={user!.entity ? `Contracts and results of ${user!.entity.name}.` : 'Contracts and results of all institutions.'}>
      <FilterBar filters={filters} />
      <Load of={data} rows={8}>{(d) => (
        <div className={`space-y-5 ${data.isPlaceholderData ? 'opacity-60' : ''}`}>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
            <Card title="Average supplier score"><p className="mb-4 flex items-baseline gap-2"><span className="text-5xl font-extrabold tracking-tight text-navy">{score(d.totals.average_score)}</span><span className="text-soft">out of 100, {d.totals.evaluated} suppliers</span></p>
              <DimensionBars scores={d.totals.average_by_dimension} /></Card>
            <dl className="grid grid-cols-2 content-stretch gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-4">
              <Figure label="Suppliers" value={d.totals.suppliers} note={`${d.totals.active_suppliers} active`} to="/suppliers" />
              <Figure label="Active contracts" value={d.totals.active_contracts} note={`of ${d.totals.contracts}`} to="/contracts?status=active" />
              <Figure label="High performing" value={d.totals.high_performing} note={`${d.flags.high_performer_min} or above`} />
              <Figure label="Need improvement" value={d.totals.needs_improvement} note={`below ${d.flags.needs_improvement_below}`} />
              <Figure label="Outstanding evaluations" value={d.totals.outstanding_evaluations} to="/evaluations" />
              <Figure label="Late deliveries" value={percent(d.totals.late_rate)} note={`${d.totals.late_deliveries} of ${d.totals.deliveries_due} due`} />
              <Figure label="Inspections passed" value={percent(d.totals.quality_rate)} note={`${d.totals.inspections} inspections`} />
              <Figure label="Contract compliance" value={percent(d.totals.compliance_rate)} note={`${d.totals.compliance_checks} checks`} />
            </dl>
          </div>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"><TrendChart rows={d.trend} about="Average of approved results in each evaluation period." /><DistributionChart rows={d.distribution} /></div>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <DeliveriesChart rows={d.monthly_deliveries} />
            <Card title="Needs attention" flush>
              {!alerts.length && !d.outstanding.length ? <Empty title="Nothing needs attention" /> : (
                <ul className="divide-y divide-line border-t border-line">
                  {alerts.map((n: Row) => <li key={n.id}><Link to={n.link ?? '/notifications'} className="flex gap-3 px-5 py-2.5 hover:bg-page"><AlertTriangle size={18} className={`mt-0.5 shrink-0 ${n.severity === 'high' ? 'text-danger' : 'text-amber'}`} aria-hidden /><span><span className="block font-medium">{n.title}</span><span className="text-sm text-soft">{n.body}</span></span></Link></li>)}
                  {d.outstanding.slice(0, 5).map((o: Row) => <li key={`${o.contract_id}-${o.period_id}`}><Link to={`/contracts/${o.contract_id}`} className="flex gap-3 px-5 py-2.5 hover:bg-page"><ClipboardList size={18} className="mt-0.5 shrink-0 text-royal" aria-hidden /><span><span className="block font-medium">{o.reference} has no approved evaluation</span><span className="text-sm text-soft">{o.supplier}, {o.period}</span></span></Link></li>)}
                </ul>)}
            </Card>
          </div>
          <Card title="Highest-ranked suppliers" about="Averages of approved results." flush actions={<Link to="/ranking" className="font-semibold text-royal hover:underline">Rank and compare</Link>}>
            <Table caption="Supplier results" rowKey="supplier_id" rows={d.ranking} empty={<Empty title="No approved results for these filters">Approve an evaluation, or widen the filters.</Empty>} columns={[
              { key: 'rank', label: 'Rank', render: (r) => r.rank ?? <span className="text-soft">Too few</span> },
              { key: 'supplier', label: 'Supplier', render: (r) => <span className="flex items-center gap-2"><Link className="font-semibold text-royal hover:underline" to={`/suppliers/${r.supplier_id}`}>{r.supplier}</Link><Demo show={r.is_demo} /></span> },
              { key: 'delivery', label: 'Delivery', right: true, render: (r) => score(r.delivery) }, { key: 'quality', label: 'Quality', right: true, render: (r) => score(r.quality) }, { key: 'compliance', label: 'Compliance', right: true, render: (r) => score(r.compliance) },
              { key: 'overall', label: 'Overall', right: true, render: (r) => <b>{score(r.overall)}</b> }, { key: 'classification', label: 'Classification', render: (r) => <ClassBadge label={r.classification} /> }, { key: 'change', label: 'Change', render: (r) => <Change value={r.change} /> }]} />
          </Card>
          <Card title="Results by financial year" flush><Table caption="Results by financial year" rowKey="financial_year" rows={d.annual} empty={<Empty title="No annual results yet" />} columns={[{ key: 'financial_year', label: 'Financial year' }, { key: 'results', label: 'Approved results', right: true }, ...['delivery', 'quality', 'compliance', 'overall'].map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1), right: true, render: (r: Row) => score(r[k]) }))]} /></Card>
          <p className="flex items-center gap-2 text-sm text-soft"><Clock size={15} aria-hidden />Figures calculated from records on {date(new Date().toISOString())}.</p>
        </div>)}</Load>
    </Page>
  );
}
