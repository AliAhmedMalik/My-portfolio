import { useState, type ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import type { Row } from '../lib/api';
import { DIMENSIONS, score, shortMoney } from '../lib/format';
import { Button, Card, Empty, Table, type Column } from './ui';

const AXIS = { fontSize: 12, fill: '#55627a' };
const GRID = '#e3e8f0';
const Tip = ({ title, rows }: { title: ReactNode; rows: [string, ReactNode, string?][] }) => (
  <div className="rounded-md border border-line bg-white px-3 py-2 text-sm shadow-md"><p className="mb-1 font-semibold">{title}</p>{rows.map(([k, v, c]) => <p key={k} className="flex items-center gap-2">{c && <span className="size-2.5 rounded-full" style={{ background: c }} />}<span className="text-soft">{k}</span><span className="ml-auto pl-4 font-semibold tabular-nums">{v}</span></p>)}</div>
);
const Legend = ({ items }: { items: [string, string][] }) => (
  <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">{items.map(([label, color]) => <li key={label} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: color }} />{label}</li>)}</ul>
);

/** A chart with a table view of the same figures. */
export function ChartCard({ title, about, rows, columns, children, className, height = 270, legend }: { title: string; about?: string; rows: Row[]; columns: Column[]; children: ReactNode; className?: string; height?: number; legend?: [string, string][] }) {
  const [table, setTable] = useState(false);
  return (
    <Card title={title} about={about} className={className} actions={rows.length > 0 && <Button small kind="quiet" className="-mx-2.5" aria-pressed={table} onClick={() => setTable(!table)}>{table ? 'View chart' : 'View table'}</Button>}>
      {!rows.length ? <Empty title="No data for these filters">Widen the period or clear a filter.</Empty>
        : table ? <div className="-mx-5"><Table columns={columns} rows={rows} rowKey="_" empty={null} caption={title} /></div>
          : <>{legend && <Legend items={legend} />}<div style={{ height }} role="img" aria-label={`${title}. Use View table to read the figures.`}>{children}</div></>}
    </Card>
  );
}

const SCORE_COLUMNS: Column[] = [{ key: 'overall', label: 'Overall', right: true, render: (r) => score(r.overall) }, ...DIMENSIONS.map((d) => ({ key: d.key, label: d.label, right: true, render: (r: Row) => score(r[d.key]) }))];

export function TrendChart({ rows, title = 'Performance trend', about, className }: { rows: Row[]; title?: string; about?: string; className?: string }) {
  const lines = [{ key: 'overall', label: 'Overall', color: '#12284c' }, ...DIMENSIONS];
  return (
    <ChartCard title={title} about={about} className={className} rows={rows} columns={[{ key: 'period', label: 'Period' }, ...SCORE_COLUMNS]} legend={lines.map((l) => [l.label, l.color])}>
      <ResponsiveContainer><LineChart data={rows} margin={{ top: 8, right: 16, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="period" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} tickFormatter={(v) => String(v).replace('FY', '')} padding={{ left: 16, right: 16 }} />
        <YAxis domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} tick={AXIS} tickLine={false} axisLine={false} />
        <Tooltip cursor={{ stroke: '#b9c3d3' }} content={({ active, payload }) => active && payload?.length ? <Tip title={payload[0].payload.period} rows={lines.map((l) => [l.label, score(payload[0].payload[l.key]), l.color])} /> : null} />
        {lines.map((l) => <Line key={l.key} dataKey={l.key} stroke={l.color} strokeWidth={l.key === 'overall' ? 3 : 2} dot={{ r: 4, fill: l.color, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} />)}
      </LineChart></ResponsiveContainer>
    </ChartCard>
  );
}

export function DistributionChart({ rows }: { rows: Row[] }) {
  const total = rows.reduce((n, r) => n + r.count, 0);
  return (
    <ChartCard title="Suppliers by classification" about="Thresholds are set in this system. They are not official government classes." rows={total ? rows : []} columns={[{ key: 'label', label: 'Classification' }, { key: 'count', label: 'Suppliers', right: true }]}>
      <ResponsiveContainer><BarChart data={rows} layout="vertical" margin={{ top: 0, right: 32, left: 10, bottom: 0 }} barCategoryGap="32%">
        <XAxis type="number" hide /><YAxis type="category" dataKey="label" width={128} tick={{ ...AXIS, fontSize: 13, fill: '#16202e' }} tickLine={false} axisLine={false} />
        <Tooltip cursor={{ fill: '#f4f6f9' }} content={({ active, payload }) => active && payload?.length ? <Tip title={payload[0].payload.label} rows={[['Suppliers', payload[0].value as number], ['Share', `${Math.round((100 * (payload[0].value as number)) / total)}%`]]} /> : null} />
        <Bar dataKey="count" fill="#2457d6" radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false}><LabelList dataKey="count" position="right" style={{ fill: '#16202e', fontWeight: 700, fontSize: 13 }} /></Bar>
      </BarChart></ResponsiveContainer>
    </ChartCard>
  );
}

const month = (v: string) => new Date(`${v}-01T00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
export function DeliveriesChart({ rows, className }: { rows: Row[]; className?: string }) {
  return (
    <ChartCard title="Deliveries due each month" className={className} rows={rows} legend={[['On time', '#9db7f0'], ['Late', '#b3261e']]} columns={[{ key: 'month', label: 'Month', render: (r) => month(r.month) }, { key: 'on_time', label: 'On time', right: true }, { key: 'late', label: 'Late', right: true }]}>
      <ResponsiveContainer><BarChart data={rows} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} tickFormatter={month} minTickGap={12} /><YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
        <Tooltip cursor={{ fill: '#f4f6f9' }} content={({ active, payload }) => active && payload?.length ? <Tip title={month(payload[0].payload.month)} rows={[['On time', payload[0].payload.on_time, '#9db7f0'], ['Late', payload[0].payload.late, '#b3261e']]} /> : null} />
        <Bar dataKey="on_time" stackId="a" fill="#9db7f0" stroke="#fff" strokeWidth={1} maxBarSize={26} isAnimationActive={false} /><Bar dataKey="late" stackId="a" fill="#b3261e" stroke="#fff" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
      </BarChart></ResponsiveContainer>
    </ChartCard>
  );
}

export function CompareChart({ items }: { items: Row[] }) {
  const colors = ['#2457d6', '#12a878', '#e08a1e', '#12284c'];
  const rows = [{ key: 'overall', label: 'Overall' }, ...DIMENSIONS].map((d) => ({ label: d.label, ...Object.fromEntries(items.map((i) => [`s${i.supplier_id}`, i.scores[d.key]])) }));
  return (
    <ChartCard title="Average scores in the shared periods" rows={items.every((i) => i.shared_results) ? rows : []} legend={items.map((i, n) => [i.supplier, colors[n]])} columns={[{ key: 'label', label: 'Dimension' }, ...items.map((i) => ({ key: `s${i.supplier_id}`, label: i.supplier, right: true, render: (r: Row) => score(r[`s${i.supplier_id}`]) }))]}>
      <ResponsiveContainer><BarChart data={rows} margin={{ top: 18, right: 8, left: -18, bottom: 0 }} barGap={2} barCategoryGap="24%">
        <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="label" tick={{ ...AXIS, fontSize: 13 }} tickLine={false} axisLine={{ stroke: GRID }} /><YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={AXIS} tickLine={false} axisLine={false} />
        <Tooltip cursor={{ fill: '#f4f6f9' }} content={({ active, payload, label }) => active && payload?.length ? <Tip title={label} rows={items.map((i, n) => [i.supplier, score(payload[0].payload[`s${i.supplier_id}`]), colors[n]])} /> : null} />
        {items.map((i, n) => <Bar key={i.supplier_id} dataKey={`s${i.supplier_id}`} fill={colors[n]} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false}><LabelList position="top" style={{ fill: '#16202e', fontSize: 12, fontWeight: 600 }} formatter={(v: any) => score(v)} /></Bar>)}
      </BarChart></ResponsiveContainer>
    </ChartCard>
  );
}

export function CostScatter({ rows }: { rows: Row[] }) {
  const data = rows.filter((r) => r.overall != null);
  return (
    <ChartCard title="Supplier score and documented added cost" about="Each point is a contract. The two measures are shown together so they can be questioned, not merged." rows={data} height={300}
      columns={[{ key: 'reference', label: 'Contract' }, { key: 'overall', label: 'Average score', right: true, render: (r) => score(r.overall) }, { key: 'additional_cost_rate', label: 'Added cost share', right: true, render: (r) => `${r.additional_cost_rate}%` }]}>
      <ResponsiveContainer><ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 22 }}>
        <CartesianGrid stroke={GRID} /><XAxis type="number" dataKey="overall" domain={[40, 100]} tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} label={{ value: 'Average supplier score', position: 'insideBottom', offset: -14, ...AXIS }} />
        <YAxis type="number" dataKey="additional_cost_rate" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} label={{ value: 'Added cost, % of contract value', angle: -90, position: 'insideLeft', style: { textAnchor: 'middle' }, offset: 12, ...AXIS }} />
        <Tooltip cursor={false} content={({ active, payload }) => active && payload?.length ? <Tip title={payload[0].payload.reference} rows={[['Supplier', payload[0].payload.supplier], ['Average score', score(payload[0].payload.overall)], ['Added cost', shortMoney(payload[0].payload.additional_cost)]]} /> : null} />
        <Scatter data={data} isAnimationActive={false}>{data.map((r) => <Cell key={r.contract_id} fill="#2457d6" stroke="#fff" strokeWidth={2} r={7} />)}</Scatter>
      </ScatterChart></ResponsiveContainer>
    </ChartCard>
  );
}
