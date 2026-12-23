import { Link } from 'react-router-dom';
import type { Row } from '../lib/api';
import { score } from '../lib/format';
import { TrendChart } from './charts';
import { Change, ClassBadge, DimensionBars, RiskBadge } from './domain';
import { Badge, Card, Empty, Table } from './ui';

const Points = ({ items, none }: { items: Row[]; none: string }) => items.length ? <ul className="space-y-1.5">{items.map((c) => <li key={c.code} className="flex justify-between gap-3"><span>{c.name}</span><b className="whitespace-nowrap">{c.rating} of 5</b></li>)}</ul> : <p className="text-soft">{none}</p>;

export function RiskFactors({ risk }: { risk: Row }) {
  return (
    <div><p className="mb-3 flex flex-wrap items-center gap-3"><RiskBadge level={risk.level} />{risk.level === 'not_rated' ? <span className="text-soft">At least {risk.minimum_deliveries} deliveries are needed. There are {risk.deliveries}.</span> : <span><b>{risk.score}</b> of 100 risk points. Moderate from {risk.thresholds.moderate_from}, high from {risk.thresholds.high_from}.</span>}</p>
      <ul className="space-y-2.5">{risk.factors.map((f: Row) => (
        <li key={f.key}><div className="flex justify-between gap-3 text-sm"><span><span className="font-medium">{f.label}</span> <span className="text-soft">{f.detail}</span></span><span className="whitespace-nowrap tabular-nums"><b>{f.points}</b> of {f.max_points}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-[#e6ebf2]"><div className="h-1.5 rounded-full bg-navy" style={{ width: `${f.max_points ? (100 * f.points) / f.max_points : 0}%` }} /></div></li>))}</ul>
      <p className="mt-3 text-sm text-soft">Calculated from records of the last {risk.window_months} months.</p></div>
  );
}
export const Prediction = ({ prediction }: { prediction: Row | null }) => prediction?.probability != null ? (
  <div><Badge tone="amber">Prediction</Badge><p className="mt-2"><b className="text-2xl text-navy">{prediction.probability}%</b> estimated chance that the next delivery is late.</p>
    <p className="mt-1 text-sm text-soft">Based on {prediction.deliveries} past deliveries, {prediction.late} of them late. The rate for all suppliers is {prediction.all_supplier_rate}%. This is an estimate, not a fact about future conduct.</p></div>
) : <p className="text-soft">There are not enough past deliveries for an estimate.</p>;

export function Scorecard({ card }: { card: Row }) {
  if (!card.scores) return <Card><Empty title="No approved results yet">The scorecard appears after the first evaluation is approved.</Empty></Card>;
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card title="Average score"><p className="flex items-baseline gap-2"><span className="text-5xl font-extrabold tracking-tight text-navy">{score(card.scores.overall)}</span><span className="text-soft">out of 100</span></p>
          <div className="mt-2 mb-5 flex flex-wrap items-center gap-3"><ClassBadge label={card.classification} /><span className="text-sm">Latest period <Change value={card.change} /></span></div><DimensionBars scores={card.scores} />
          <p className="mt-4 text-sm text-soft">{card.results} approved results on {card.contracts_evaluated} {card.contracts_evaluated === 1 ? 'contract' : 'contracts'}. System thresholds, not an official government classification.</p></Card>
        <TrendChart rows={card.trend} title="Trend by period" />
      </div>
      <Card title="Summary"><p className="max-w-[80ch]">{card.summary}</p><div className="mt-5 grid gap-6 md:grid-cols-2"><div><h3 className="mb-2 font-semibold text-emerald">Strengths</h3><Points items={card.strengths} none="No criterion averages 4 or above." /></div><div><h3 className="mb-2 font-semibold text-danger">Areas to improve</h3><Points items={card.weaknesses} none="No criterion averages below 3." /></div></div></Card>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"><Card title="Risk factors" about="Shown as a prompt for review. It does not decide eligibility or awards."><RiskFactors risk={card.risk} /></Card><Card title="Next delivery"><Prediction prediction={card.prediction} /></Card></div>
      <Card title="Evaluation history" flush><Table caption="Evaluation history" rows={card.evaluations} empty={<Empty title="No approved evaluations" />} columns={[
        { key: 'period', label: 'Period' }, { key: 'contract', label: 'Contract', render: (e) => <Link className="font-medium text-royal hover:underline" to={`/evaluations/${e.id}`}>{e.contract}</Link> },
        ...['delivery', 'quality', 'compliance'].map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1), right: true, render: (r: Row) => score(r[k]) })), { key: 'overall', label: 'Overall', right: true, render: (r) => <b>{score(r.overall)}</b> }, { key: 'classification', label: 'Classification', render: (r) => <ClassBadge label={r.classification} /> }]} /></Card>
    </div>
  );
}
