import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClassBadge, Demo, Status } from '../components/domain';
import { InitiateForm } from '../components/InitiateForm';
import { ListTools, useList } from '../components/ListTools';
import { Badge, Button, Card, Empty, Load, Page, Pager, Table } from '../components/ui';
import { useGet, type Row } from '../lib/api';
import { useAuth } from '../lib/auth';
import { date, score } from '../lib/format';

export default function Evaluations() {
  const { can } = useAuth();
  const list = useList(['status', 'period_id', 'mine']);
  const data = useGet(`/evaluations${list.search}`, true);
  const periods = useGet<Row[]>('/periods').data ?? [];
  const [open, setOpen] = useState(false);
  return (
    <Page title="Evaluations" about="An evaluator scores, a different person approves, and the supplier sees the result only after it is published." actions={can('evaluations.initiate') && <Button kind="primary" onClick={() => setOpen(true)}><Plus size={18} aria-hidden />Open evaluation</Button>}>
      <Card flush><ListTools list={list} placeholder="Search by supplier or contract" selects={[['status', 'Status', [['draft', 'Draft'], ['submitted', 'Awaiting review'], ['returned', 'Returned'], ['approved', 'Approved'], ['superseded', 'Replaced']]], ['period_id', 'Period', periods.map((p) => [p.id, p.name])], ...(can('evaluations.score') ? [['mine', 'Evaluator', [['true', 'Assigned to me']]] as [string, string, [string, string][]]] : [])]} />
        <Load of={data} rows={8}>{(d) => <><Table caption="Evaluations" rows={d.items} empty={<Empty title={list.active ? 'No evaluation matches' : 'No evaluations yet'}>{list.active ? 'Change the search or filters.' : 'A procurement officer opens an evaluation from a contract.'}</Empty>} columns={[
          { key: 'contract', label: 'Contract', render: (e) => <div><span className="flex flex-wrap items-center gap-2"><Link className="font-semibold text-royal hover:underline" to={`/evaluations/${e.id}`}>{e.contract}</Link>{e.version > 1 && <Badge>Version {e.version}</Badge>}<Demo show={e.is_demo} /></span><span className="text-soft">{e.supplier}</span></div> },
          { key: 'period', label: 'Period' }, { key: 'evaluator', label: 'Evaluator' }, { key: 'due_date', label: 'Due', render: (e) => <span className={e.overdue ? 'font-semibold text-danger' : ''}>{date(e.due_date)}{e.overdue && ', overdue'}</span> },
          { key: 'status', label: 'Status', render: (e) => <span className="flex gap-1.5"><Status value={e.status} />{e.published_at && e.status === 'approved' && <Badge tone="blue">Published</Badge>}</span> }, { key: 'overall_score', label: 'Score', right: true, render: (e) => <b>{score(e.overall_score)}</b> }, { key: 'classification', label: 'Classification', render: (e) => e.classification ? <ClassBadge label={e.classification} /> : <span className="text-soft">Not scored</span> }]} /><Pager page={list.page} size={list.size} total={d.total} go={list.go} /></>}</Load></Card>
      {open && <InitiateForm onClose={() => setOpen(false)} />}
    </Page>
  );
}
