import { AlertTriangle, Info } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type Row } from '../lib/api';
import { useAuth } from '../lib/auth';
import { date, dateTime } from '../lib/format';
import { Status } from './domain';
import { FormModal } from './FormModal';
import { Badge, Button, Card, Empty } from './ui';

const BASIS: Record<string, string> = { statistical: 'Calculated from records', rule: 'Rule on recorded facts', language_model: 'Written by an AI language model' };
export function InsightList({ items, empty }: { items: Row[]; empty: string }) {
  const { can } = useAuth();
  const [open, setOpen] = useState<[Row, 'accepted' | 'dismissed'] | null>(null);
  if (!items.length) return <Card><Empty title={empty} /></Card>;
  return (
    <>
      <ul className="space-y-3">{items.map((i) => { const Icon = i.severity === 'info' ? Info : AlertTriangle; const review = can(i.kind === 'scoring_pattern' ? 'consistency.view' : 'insights.review'); return (
        <li key={i.id} className="rounded-lg border border-line bg-white px-5 py-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 gap-3"><Icon size={20} className={`mt-0.5 shrink-0 ${i.severity === 'high' ? 'text-danger' : i.severity === 'moderate' ? 'text-amber' : 'text-royal'}`} aria-hidden />
            <div><h3 className="font-semibold">{i.title}</h3>{i.supplier && <Link to={`/suppliers/${i.supplier_id}`} className="text-sm font-medium text-royal hover:underline">{i.supplier}</Link>}</div></div>
            <span className="flex flex-wrap gap-1.5"><Badge tone={i.is_prediction ? 'amber' : 'neutral'}>{i.is_prediction ? 'Prediction' : i.basis === 'language_model' ? 'AI text' : 'Fact from records'}</Badge><Status value={i.status} /></span></div>
          <p className="mt-2 max-w-[80ch] whitespace-pre-line">{i.explanation}</p>
          {i.recommendation && <p className="mt-2 max-w-[80ch]"><b>Suggested step:</b> {i.recommendation}</p>}
          {!!i.evidence?.evaluation_ids?.length && <p className="mt-2 text-sm">Evidence: {i.evidence.evaluation_ids.slice(0, 12).map((n: number) => <Link key={n} to={`/evaluations/${n}`} className="mr-2 text-royal underline">evaluation {n}</Link>)}</p>}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-soft"><span>{BASIS[i.basis] ?? i.basis}, {date(i.created_at)}.{i.reviewed_by && ` Reviewed by ${i.reviewed_by} on ${dateTime(i.reviewed_at)}.`}{i.review_note && ` Note: ${i.review_note}`}</span>
            {i.status === 'new' && review && <span className="flex gap-2"><Button small onClick={() => setOpen([i, 'dismissed'])}>Dismiss</Button><Button small kind="primary" onClick={() => setOpen([i, 'accepted'])}>Mark as reviewed</Button></span>}</div>
        </li>); })}</ul>
      {open && <FormModal title={open[1] === 'accepted' ? 'Mark as reviewed' : 'Dismiss this finding'} about={`${open[0].title}. Your decision is recorded in the audit trail. No sanction follows from it.`} action={open[1] === 'accepted' ? 'Mark as reviewed' : 'Dismiss'} done="Decision recorded" onClose={() => setOpen(null)} fields={[{ name: 'note', label: open[1] === 'accepted' ? 'What will be done' : 'Why it is dismissed', type: 'textarea' }]} send={(v) => api('POST', `/insights/${open[0].id}/review`, { ...v, status: open[1] })} />}
    </>
  );
}
