import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ActionForm } from '../components/ActionForm';
import { ClassBadge, Demo, DimensionBars, Documents, RatingTrack, Status } from '../components/domain';
import { FormModal } from '../components/FormModal';
import { Badge, Button, Card, Facts, Load, Page, Problem, useToast } from '../components/ui';
import { api, useGet, useSend, type Row } from '../lib/api';
import { useAuth } from '../lib/auth';
import { date, dateTime, DIMENSIONS, score } from '../lib/format';

type Score = { rating: number | null; not_applicable: boolean; comment: string };

export default function Evaluation() {
  const { id } = useParams();
  const data = useGet(`/evaluations/${id}`);
  return <Load of={data} rows={10}>{(e) => <Sheet key={`${e.id}-${e.status}`} e={e} />}</Load>;
}

function Sheet({ e }: { e: Row }) {
  const { can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const editing: boolean = e.can.edit;
  const [scores, setScores] = useState<Record<number, Score>>(() => Object.fromEntries(e.criteria.map((c: Row) => [c.id, { rating: c.rating, not_applicable: c.not_applicable, comment: c.comment }])));
  const [comments, setComments] = useState<string>(e.comments);
  const [feedback, setFeedback] = useState<string>(e.supplier_feedback);
  const [dialog, setDialog] = useState<'' | 'approve' | 'return' | 'correct' | 'action'>('');
  const body = useMemo(() => ({ scores: Object.entries(scores).map(([k, s]) => ({ criterion_id: Number(k), ...s })), comments, supplier_feedback: feedback }), [scores, comments, feedback]);
  const text = JSON.stringify(body), [saved, setSaved] = useState(text), dirty = editing && text !== saved;

  const [live, setLive] = useState<Row | null>(null);
  const ratings = JSON.stringify(body.scores.map((s) => [s.criterion_id, s.rating, s.not_applicable]));
  const latest = useRef(body); latest.current = body;
  useEffect(() => {
    if (!editing) return;
    let current = true;
    const timer = setTimeout(() => api('POST', `/evaluations/${e.id}/preview`, latest.current).then((r) => current && setLive(r), () => {}), 250);
    return () => { current = false; clearTimeout(timer); };
  }, [ratings, editing, e.id]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (ev: BeforeUnloadEvent) => ev.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Leaving the page keeps unsaved work as a draft.
  const client = useQueryClient();
  const leaving = useRef(false); leaving.current = dirty;
  useEffect(() => () => { if (leaving.current) api('PUT', `/evaluations/${e.id}`, latest.current).then(() => client.invalidateQueries(), () => {}); }, [e.id, client]);

  const save = useSend((b: typeof body) => api('PUT', `/evaluations/${e.id}`, b), () => { setSaved(text); toast('Draft saved'); });
  const submit = useSend((b: typeof body) => api('POST', `/evaluations/${e.id}/submit`, b).then((r) => { setSaved(text); leaving.current = false; return r; }), () => toast('Evaluation submitted for review'));
  const publish = useSend(() => api('POST', `/evaluations/${e.id}/publish`), () => toast('Evaluation published to the supplier'));
  const change = (cid: number, v: Partial<Score>) => setScores((s) => ({ ...s, [cid]: { ...s[cid], ...v } }));

  const needsReason = (c: Row) => { const s = scores[c.id]; return s.not_applicable || (!!s.rating && (!c.evidence?.rating || Math.abs(s.rating - c.evidence.rating) >= e.justify_difference)); };
  const done = e.criteria.filter((c: Row) => scores[c.id].rating || scores[c.id].not_applicable).length;
  const result: Row | null = editing ? live?.result ?? null : e.overall_score == null ? null : { delivery: e.delivery_score, quality: e.quality_score, compliance: e.compliance_score, overall: e.overall_score, classification: e.classification };

  return (
    <Page back={['/evaluations', 'Evaluations']} title={`${e.contract}, ${e.period}`} about={<span className="flex flex-wrap items-center gap-2"><Link className="font-medium text-royal hover:underline" to={`/suppliers/${e.supplier_id}`}>{e.supplier}</Link><Status value={e.status} />{e.published_at && e.status === 'approved' && <Badge tone="blue">Published</Badge>}{e.version > 1 && <Badge>Version {e.version}</Badge>}<Demo show={e.is_demo} /></span>}
      actions={<>{e.can.review && <><Button onClick={() => setDialog('return')}>Return to evaluator</Button><Button kind="approve" onClick={() => setDialog('approve')}>Approve</Button></>}{e.can.publish && <Button kind="primary" busy={publish.isPending} onClick={() => publish.mutate(undefined)}>Publish to supplier</Button>}{e.status === 'approved' && can('actions.manage') && <Button onClick={() => setDialog('action')}>Request corrective action</Button>}{e.can.correct && <Button onClick={() => setDialog('correct')}>Correct this evaluation</Button>}</>}>
      <Problem error={publish.error} />
      {e.replaced_by_id && <p className="rounded-md bg-amber-tint px-4 py-3 text-amber">A newer version replaces this evaluation. <Link className="font-semibold underline" to={`/evaluations/${e.replaced_by_id}`}>Open the current version</Link></p>}
      {e.status === 'returned' && <p className="rounded-md bg-amber-tint px-4 py-3 text-amber"><b>Returned for changes.</b> {e.review_comment}</p>}
      {e.correction_reason && <p className="rounded-md bg-royal-tint px-4 py-3 text-royal-dark"><b>Reason for this version.</b> {e.correction_reason}</p>}
      {editing && e.period_open && <p className="rounded-md bg-amber-tint px-4 py-3 text-amber">This period ends on {date(e.period_end)}. You can save a draft now and submit after the period closes, when all records are in.</p>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="order-2 space-y-5 xl:order-1">
          {DIMENSIONS.map((d) => (
            <Card key={d.key} title={<span className="flex items-center gap-2.5"><span className="size-3 rounded-full" style={{ background: d.color }} aria-hidden />{d.label}</span>} about={`${e.weights[d.key]}% of the overall score`} flush>
              <ul className="divide-y divide-line border-t border-line">{e.criteria.filter((c: Row) => c.dimension === d.key).map((c: Row) => {
                const s = scores[c.id], reason = needsReason(c);
                return (
                  <li key={c.id} className="grid gap-x-8 gap-y-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
                    <div><h3 className="font-semibold">{c.name}</h3><p className="text-sm text-soft">{c.guidance} Weight {c.weight}% of {d.label.toLowerCase()}.</p>
                      <p className="mt-2 text-sm"><span className="font-semibold">Records:</span> {c.evidence?.finding ?? 'No finding for this period.'}</p></div>
                    <div><RatingTrack name={c.name} value={s.rating} suggested={c.evidence?.rating} disabled={s.not_applicable} onChange={editing ? (rating) => change(c.id, { rating }) : undefined} />
                      {editing ? <label className="mt-1.5 flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-royal" checked={s.not_applicable} onChange={(ev) => change(c.id, { not_applicable: ev.target.checked, rating: ev.target.checked ? null : s.rating })} />Does not apply to this contract</label> : s.not_applicable && <Badge>Does not apply</Badge>}</div>
                    {editing ? <div className="md:col-span-2"><label className="text-sm font-semibold" htmlFor={`c${c.id}`}>Comment {reason ? <span className="font-normal text-amber">(needed: {s.not_applicable ? 'say why this does not apply' : c.evidence?.rating ? 'your rating differs from the records' : 'there are no records to support the rating'})</span> : <span className="font-normal text-soft">(optional)</span>}</label><textarea id={`c${c.id}`} rows={reason || s.comment ? 2 : 1} className="field mt-1" value={s.comment} onChange={(ev) => change(c.id, { comment: ev.target.value })} /></div> : s.comment && <p className="text-sm md:col-span-2"><span className="font-semibold">Evaluator:</span> {s.comment}</p>}
                  </li>);
              })}</ul>
            </Card>))}
          <Card title="Overall comments">{editing ? <div className="space-y-4"><div><label htmlFor="comments" className="text-sm font-semibold">For the reviewer <span className="font-normal text-soft">(the supplier does not see this)</span></label><textarea id="comments" rows={3} className="field mt-1" value={comments} onChange={(ev) => setComments(ev.target.value)} /></div><div><label htmlFor="feedback" className="text-sm font-semibold">Feedback for the supplier <span className="font-normal text-soft">(shown after publishing)</span></label><textarea id="feedback" rows={3} className="field mt-1" value={feedback} onChange={(ev) => setFeedback(ev.target.value)} /></div></div>
            : <Facts items={[['For the reviewer', e.comments || 'None'], ['Feedback for the supplier', e.supplier_feedback || 'None'], ['Review comment', e.review_comment || 'None']]} />}</Card>
          <Documents owner="evaluation" id={e.id} canUpload={editing && can('documents.upload')} title="Supporting evidence" />
        </div>
        <aside className="order-1 space-y-5 xl:sticky xl:top-28 xl:order-2">
          <Card title={editing ? 'Score so far' : 'Score'}><p className="flex items-baseline gap-2"><span className="text-5xl font-extrabold tracking-tight text-navy">{score(result?.overall)}</span><span className="text-soft">out of 100</span></p>
            <div className="mt-2 mb-4">{result ? <ClassBadge label={result.classification} /> : <span className="text-soft">{editing ? 'Rate at least one criterion in each area to see a score.' : 'Shown after submission.'}</span>}</div><DimensionBars scores={result ?? {}} weights={e.weights} />
            {e.previous && <p className="mt-4 text-sm">Earlier result, {e.previous.period}: <b>{score(e.previous.overall)}</b></p>}
            <p className="mt-4 text-sm text-soft">Calculated by the system. It cannot be typed in or overridden.</p>
            {editing && <div className="mt-4 space-y-2 border-t border-line pt-4"><p className="font-medium">{done} of {e.criteria.length} criteria rated{dirty && <span className="text-amber">, not saved</span>}</p><Problem error={save.error ?? submit.error} /><Button className="w-full" busy={save.isPending} disabled={!dirty} onClick={() => { submit.reset(); save.mutate(body); }}>Save draft</Button><Button kind="primary" className="w-full" busy={submit.isPending} onClick={() => { save.reset(); submit.mutate(body); }}>Submit for review</Button><p className="text-sm text-soft">After submission the scores are locked.</p></div>}</Card>
          <Card title="Record"><dl className="space-y-2 text-sm">{([['Contract', <Link className="font-medium text-royal hover:underline" to={`/contracts/${e.contract_id}`}>{e.contract}</Link>], ['Period', `${date(e.period_start)} to ${date(e.period_end)}`], ['Evaluator', e.evaluator], ['Due', date(e.due_date)], ['Opened by', e.initiated_by], ['Submitted', e.submitted_at ? dateTime(e.submitted_at) : 'Not yet'], ['Reviewed', e.reviewed_at ? `${dateTime(e.reviewed_at)} by ${e.reviewed_by}` : 'Not yet']] as [string, React.ReactNode][]).map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-soft">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl></Card>
        </aside>
      </div>
      {dialog === 'approve' && <FormModal title="Approve this evaluation" about="Approval locks the result and adds it to the supplier's record." action="Approve" done="Evaluation approved" onClose={() => setDialog('')} fields={[{ name: 'comment', label: 'Comment', type: 'textarea', optional: true }, { name: 'publish', label: 'Publish to the supplier now', type: 'checkbox', value: true }]} send={(v) => api('POST', `/evaluations/${e.id}/approve`, v)} />}
      {dialog === 'return' && <FormModal title="Return to the evaluator" action="Return evaluation" done="Evaluation returned" onClose={() => setDialog('')} fields={[{ name: 'comment', label: 'What needs to change', type: 'textarea' }]} send={(v) => api('POST', `/evaluations/${e.id}/return`, v)} />}
      {dialog === 'correct' && <FormModal title="Correct this evaluation" about="The approved version stays on record. A new version opens for the evaluator and replaces it once approved." action="Open new version" done="New version opened" onClose={() => setDialog('')} onDone={(r) => navigate(`/evaluations/${r.id}`)} fields={[{ name: 'comment', label: 'Reason for the correction', type: 'textarea' }]} send={(v) => api('POST', `/evaluations/${e.id}/correct`, v)} />}
      {dialog === 'action' && <ActionForm supplierId={e.supplier_id} evaluationId={e.id} onClose={() => setDialog('')} />}
    </Page>
  );
}
