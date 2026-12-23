import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ClassBadge, DimensionBars } from '../components/domain';
import { Button, Card, Load, Page, Table } from '../components/ui';
import { useGet } from '../lib/api';
import { date, DIMENSIONS, score } from '../lib/format';
import { MessageForm } from './Portal';

export default function PortalEvaluation() {
  const data = useGet(`/portal/evaluations/${useParams().id}`);
  const [open, setOpen] = useState(false);
  return (
    <Load of={data} rows={8}>{(e) => (
      <Page back={['/portal', 'My performance']} title={`${e.contract}, ${e.period}`} about={`${e.contract_title}. Published ${date(e.published_at)}.`} actions={<Button kind="primary" onClick={() => setOpen(true)}>Ask or dispute</Button>}>
        <div className="grid gap-5 md:grid-cols-2"><Card title="Score"><p className="mb-2 flex items-baseline gap-2"><span className="text-5xl font-extrabold tracking-tight text-navy">{score(e.overall_score)}</span><span className="text-soft">out of 100</span></p><div className="mb-4"><ClassBadge label={e.classification} /></div><DimensionBars scores={{ delivery: e.delivery_score, quality: e.quality_score, compliance: e.compliance_score }} weights={e.weights} /></Card>
          <Card title="Feedback from the institution"><p className="max-w-[70ch]">{e.feedback || 'No written feedback was given.'}</p></Card></div>
        {DIMENSIONS.map((d) => <Card key={d.key} title={d.label} flush><Table caption={d.label} rowKey="name" rows={e.criteria.filter((c: any) => c.dimension === d.key)} empty={null} columns={[{ key: 'name', label: 'Criterion' }, { key: 'rating', label: 'Rating', render: (c) => c.not_applicable ? 'Does not apply' : <b className="whitespace-nowrap">{c.rating} of 5</b> }, { key: 'finding', label: 'What the records show', render: (c) => c.finding ?? 'No records' }]} /></Card>)}
        {open && <MessageForm about={e} onClose={() => setOpen(false)} />}
      </Page>)}</Load>
  );
}
