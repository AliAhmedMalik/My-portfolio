import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Status } from '../components/domain';
import { FormModal } from '../components/FormModal';
import { Button, Card, Empty, Load, Page, Problem, Tabs, useToast } from '../components/ui';
import { api, useGet, useSend, type Row } from '../lib/api';
import { useAuth } from '../lib/auth';
import { date, dateTime, words } from '../lib/format';

export default function FollowUp() {
  const { can } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'actions';
  const actions = useGet<Row[]>('/corrective-actions');
  const disputes = useGet<Row[]>('/disputes');
  const [reply, setReply] = useState<Row | null>(null);
  const close = useSend((id: number) => api('POST', `/corrective-actions/${id}/close`), () => toast('Corrective action closed'));
  const waiting = (disputes.data ?? []).filter((d) => d.status === 'open').length, open = (actions.data ?? []).filter((a) => a.status !== 'closed').length;
  return (
    <Page title="Follow-up" about="Corrective actions sent to suppliers, and the messages suppliers send about their results.">
      <Tabs value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} tabs={[['actions', `Corrective actions (${open} open)`], ['messages', `Supplier messages (${waiting} open)`]]} />
      <Problem error={close.error} />
      {tab === 'actions' && <Load of={actions}>{(rows) => rows.length ? <ul className="space-y-3">{rows.map((a) => (
        <li key={a.id} className="rounded-lg border border-line bg-white px-5 py-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{a.title}</h2><p className="text-sm text-soft"><Link className="font-medium text-royal hover:underline" to={`/suppliers/${a.supplier_id}`}>{a.supplier}</Link>{a.contract && <>, <Link className="hover:underline" to={`/contracts/${a.contract_id}`}>{a.contract}</Link></>}</p></div><Status value={a.status} /></div>
          <p className="mt-2 max-w-[80ch]">{a.description}</p>{a.supplier_response && <p className="mt-2 max-w-[80ch] rounded-md bg-page px-4 py-2.5"><b>Supplier, {dateTime(a.responded_at)}:</b> {a.supplier_response}</p>}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm"><span className={a.overdue ? 'font-semibold text-danger' : 'text-soft'}>Due {date(a.due_date)}{a.overdue && ', overdue'}. Requested by {a.created_by}.{a.closed_on && ` Closed ${date(a.closed_on)}.`}</span>{can('actions.manage') && a.status !== 'closed' && <Button small busy={close.isPending && close.variables === a.id} onClick={() => close.mutate(a.id)}>Close action</Button>}</div></li>))}</ul>
        : <Card><Empty title="No corrective actions">Request one from a supplier or an approved evaluation.</Empty></Card>}</Load>}
      {tab === 'messages' && <Load of={disputes}>{(rows) => rows.length ? <ul className="space-y-3">{rows.map((d) => (
        <li key={d.id} className="rounded-lg border border-line bg-white px-5 py-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{d.subject}</h2><p className="text-sm text-soft">{words(d.kind)} from <Link className="font-medium text-royal hover:underline" to={`/suppliers/${d.supplier_id}`}>{d.supplier}</Link>, {dateTime(d.created_at)}{d.evaluation_id && <>, about <Link className="text-royal hover:underline" to={`/evaluations/${d.evaluation_id}`}>{d.contract}, {d.period}</Link></>}</p></div><Status value={d.status} /></div>
          <p className="mt-2 max-w-[80ch]">{d.message}</p>{d.response && <p className="mt-2 max-w-[80ch] rounded-md bg-page px-4 py-2.5"><b>{d.responded_by}, {dateTime(d.responded_at)}:</b> {d.response}</p>}
          {can('disputes.respond') && d.status === 'open' && <div className="mt-3 text-right"><Button small kind="primary" onClick={() => setReply(d)}>Reply</Button></div>}</li>))}</ul>
        : <Card><Empty title="No supplier messages" /></Card>}</Load>}
      {reply && <FormModal title={`Reply to “${reply.subject}”`} action="Send reply" done="Reply sent" onClose={() => setReply(null)} about="If a dispute is upheld, open a correction from the evaluation. The score does not change by itself." fields={[{ name: 'status', label: 'Outcome', type: 'select', full: true, options: [['answered', 'Answered'], ...(['dispute', 'complaint'].includes(reply.kind) ? [['upheld', 'Upheld, the supplier is right'], ['rejected', 'Not upheld']] as [string, string][] : [])] as [string, string][] }, { name: 'response', label: 'Reply to the supplier', type: 'textarea' }]} send={(v) => api('POST', `/disputes/${reply.id}/reply`, v)} />}
    </Page>
  );
}
