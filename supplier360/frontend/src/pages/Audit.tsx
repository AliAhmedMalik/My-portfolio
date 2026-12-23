import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { ListTools, useList } from '../components/ListTools';
import { Badge, Button, Card, Empty, Load, Modal, Page, Pager, Problem, Table } from '../components/ui';
import { api, useGet, useSend, type Row } from '../lib/api';
import { dateTime, words } from '../lib/format';

const Value = ({ v }: { v: any }) => <pre className="font-sans whitespace-pre-wrap break-words">{v === undefined ? 'Not recorded' : v === null ? 'Empty' : typeof v === 'object' ? JSON.stringify(v, null, 1) : String(v)}</pre>;
export default function Audit() {
  const list = useList(['action', 'date_from', 'date_to'], 30);
  const data = useGet(`/audit${list.search}`, true);
  const [open, setOpen] = useState<Row | null>(null);
  const verify = useSend(() => api('GET', '/audit/verify'));
  const v: Row | undefined = verify.data;
  const keys = open ? [...new Set([...Object.keys(open.old_values ?? {}), ...Object.keys(open.new_values ?? {})])] : [];
  return (
    <Page title="Audit trail" about="Who did what, and when. Entries cannot be edited or deleted, and each is chained to the one before it." actions={<Button kind="primary" busy={verify.isPending} onClick={() => verify.mutate(undefined)}><ShieldCheck size={17} aria-hidden />Verify the trail</Button>}>
      <Problem error={verify.error} />
      {v && <p role="status" className={`flex items-center gap-2 rounded-md px-4 py-3 font-medium ${v.intact ? 'bg-emerald-tint text-emerald-dark' : 'bg-danger-tint text-danger'}`}>{v.intact ? <><ShieldCheck size={19} aria-hidden />All {v.checked} entries are intact.</> : <><ShieldAlert size={19} aria-hidden />The trail was altered. The first problem is entry {v.first_problem_id}.</>}</p>}
      <Card flush><ListTools list={list} placeholder="Search by person or summary" selects={[['action', 'Action', (data.data?.actions ?? []).map((a: string) => [a, words(a)])]]} />
        <div className="flex flex-wrap gap-3 px-5 pb-4 text-sm font-semibold"><label>From <input type="date" className="field ml-1 w-auto! font-normal" value={list.values.date_from} onChange={(e) => list.set('date_from', e.target.value)} /></label><label>To <input type="date" className="field ml-1 w-auto! font-normal" value={list.values.date_to} onChange={(e) => list.set('date_to', e.target.value)} /></label></div>
        <Load of={data} rows={10}>{(d) => <><Table caption="Audit trail" rows={d.items} empty={<Empty title="No entry matches">Change the search or filters.</Empty>} columns={[{ key: 'at', label: 'Time', render: (a) => <span className="whitespace-nowrap">{dateTime(a.at)}</span> }, { key: 'user_label', label: 'Person' }, { key: 'action', label: 'Action', render: (a) => <Badge>{words(a.action)}</Badge> }, { key: 'summary', label: 'Summary' }, { key: 'x', label: '', right: true, render: (a) => <Button small onClick={() => setOpen(a)}>Details</Button> }]} /><Pager page={list.page} size={list.size} total={d.total} go={list.go} /></>}</Load></Card>
      {open && <Modal wide title={words(open.action)} about={`${open.user_label}, ${dateTime(open.at)}${open.ip_address ? `, from ${open.ip_address}` : ''}`} onClose={() => setOpen(null)}><p className="mb-4">{open.summary}</p>{keys.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-line text-soft"><th className="py-2 pr-4">Field</th><th className="py-2 pr-4">Before</th><th className="py-2">After</th></tr></thead><tbody>{keys.map((k) => <tr key={k} className="border-b border-line align-top"><th className="py-2 pr-4 font-semibold">{words(k)}</th><td className="py-2 pr-4 text-soft"><Value v={open.old_values?.[k]} /></td><td className="py-2"><Value v={open.new_values?.[k]} /></td></tr>)}</tbody></table></div> : <p className="text-soft">No field values were changed.</p>}<p className="mt-4 text-sm break-all text-soft">Entry {open.id}, hash {open.hash}</p></Modal>}
    </Page>
  );
}
