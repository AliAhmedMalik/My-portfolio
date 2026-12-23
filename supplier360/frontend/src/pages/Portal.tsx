import { AlertTriangle, MessageSquarePlus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { TrendChart } from '../components/charts';
import { ClassBadge, Demo, Documents, Status } from '../components/domain';
import { FormModal } from '../components/FormModal';
import { Button, Card, Empty, Facts, Load, Page, Table } from '../components/ui';
import { api, useGet, type Row } from '../lib/api';
import { date, dateTime, score, words } from '../lib/format';

export const MessageForm = ({ evaluations, about, onClose }: { evaluations?: Row[]; about?: Row; onClose: () => void }) => (
  <FormModal title={about ? `Message about ${about.contract}, ${about.period}` : 'Send a message'} action="Send message" done="Message sent" onClose={onClose} fields={[
    { name: 'kind', label: 'Type of message', type: 'select', full: true, options: [['feedback', 'Feedback'], ['clarification', 'Request for clarification'], ['dispute', 'Dispute a result'], ['complaint', 'Complaint']] },
    ...(about ? [] : [{ name: 'evaluation_id', label: 'About evaluation', type: 'select' as const, full: true, optional: true, options: (evaluations ?? []).map((e): [number, string] => [e.id, `${e.contract}, ${e.period}`]) }]),
    { name: 'subject', label: 'Subject', full: true }, { name: 'message', label: 'Message', type: 'textarea' }]} send={(v) => api('POST', '/portal/messages', { ...v, evaluation_id: about?.id ?? v.evaluation_id ?? null })} />
);

export default function Portal() {
  const data = useGet('/portal/overview');
  const [open, setOpen] = useState<'' | 'message' | 'profile' | Row>('');
  return (
    <Load of={data} rows={8}>{(d) => { const s = d.supplier; return (
      <Page title={s.name} about={<span className="flex flex-wrap items-center gap-2">{s.supplier_no}, {s.category}<Demo show={s.is_demo} /></span>} actions={<Button kind="primary" onClick={() => setOpen('message')}><MessageSquarePlus size={17} aria-hidden />Send a message</Button>}>
        {d.missing_documents.length > 0 && <p className="flex gap-2 rounded-md bg-amber-tint px-4 py-3 text-amber"><AlertTriangle size={19} className="mt-0.5 shrink-0" aria-hidden /><span>Please upload: {d.missing_documents.join(', ')}.</span></p>}
        <TrendChart rows={d.trend} title="Your performance by period" about="Average of the evaluations published to you." />
        <Card title="Published evaluations" flush><Table caption="Published evaluations" rows={d.evaluations} empty={<Empty title="Nothing published yet">Your results appear here after the institution approves and publishes them.</Empty>} columns={[{ key: 'contract', label: 'Contract', render: (e) => <div><Link className="font-semibold text-royal hover:underline" to={`/portal/evaluations/${e.id}`}>{e.contract}</Link><p className="text-soft">{e.contract_title}</p></div> }, { key: 'period', label: 'Period' }, ...['delivery', 'quality', 'compliance', 'overall'].map((k) => ({ key: k, label: words(k), right: true, render: (e: Row) => k === 'overall' ? <b>{score(e.overall_score)}</b> : score(e[`${k}_score`]) })), { key: 'classification', label: 'Classification', render: (e) => <ClassBadge label={e.classification} /> }, { key: 'published_at', label: 'Published', render: (e) => date(e.published_at) }]} /></Card>
        <Card title="Corrective actions requested">{d.actions.length ? <ul className="divide-y divide-line">{d.actions.map((a: Row) => <li key={a.id} className="py-3 first:pt-0 last:pb-0"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{a.title}</h3><Status value={a.status} /></div><p className="mt-1 max-w-[75ch]">{a.description}</p>{a.supplier_response && <p className="mt-2 rounded-md bg-page px-4 py-2"><b>Your response:</b> {a.supplier_response}</p>}<div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm"><span className={a.overdue ? 'font-semibold text-danger' : 'text-soft'}>Due {date(a.due_date)}{a.overdue && ', overdue'}</span>{a.status !== 'closed' && <Button small onClick={() => setOpen(a)}>{a.supplier_response ? 'Update response' : 'Respond'}</Button>}</div></li>)}</ul> : <Empty title="No corrective actions" />}</Card>
        <Card title="Your messages">{d.messages.length ? <ul className="divide-y divide-line">{d.messages.map((m: Row) => <li key={m.id} className="py-3 first:pt-0 last:pb-0"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{m.subject}</h3><Status value={m.status} /></div><p className="text-sm text-soft">{words(m.kind)}, {dateTime(m.created_at)}{m.contract && `, about ${m.contract}, ${m.period}`}</p><p className="mt-1 max-w-[75ch]">{m.message}</p>{m.response && <p className="mt-2 rounded-md bg-page px-4 py-2"><b>Reply, {dateTime(m.responded_at)}:</b> {m.response}</p>}</li>)}</ul> : <Empty title="No messages yet" />}</Card>
        <Card title="Your details" actions={<Button small onClick={() => setOpen('profile')}>Edit contact details</Button>} about="Ask the procurement officer to change the name, registration number or TIN."><Facts items={[['Registration number', s.registration_number], ['TIN', s.tin], ['Contact person', s.contact_person], ['Email', s.email], ['Telephone', s.phone], ['Address', `${s.address}, ${s.sector}, ${s.district}`], ['Goods or services', s.goods_services]]} /></Card>
        <Documents owner="supplier" id={s.id} canUpload title="Your documents" />
        {open === 'message' && <MessageForm evaluations={d.evaluations} onClose={() => setOpen('')} />}
        {open === 'profile' && <FormModal title="Edit contact details" action="Save changes" done="Details saved" onClose={() => setOpen('')} fields={[{ name: 'contact_person', label: 'Contact person', value: s.contact_person }, { name: 'phone', label: 'Telephone', value: s.phone }, { name: 'email', label: 'Email', type: 'email', value: s.email }, { name: 'address', label: 'Address', value: s.address }, { name: 'goods_services', label: 'Goods or services', type: 'textarea', value: s.goods_services }]} send={(v) => api('PUT', '/portal/profile', v)} />}
        {typeof open === 'object' && <FormModal title={open.title} about={open.description} action="Send response" done="Response sent" onClose={() => setOpen('')} fields={[{ name: 'response', label: 'What you have done or will do', type: 'textarea', value: open.supplier_response }]} send={(v) => api('POST', `/portal/actions/${open.id}/respond`, v)} />}
      </Page>); }}</Load>
  );
}
