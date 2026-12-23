import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Change, ClassBadge, Demo, Status } from '../components/domain';
import { ListTools, useList } from '../components/ListTools';
import { SupplierForm } from '../components/SupplierForm';
import { Button, Card, Empty, Load, Page, Pager, Table } from '../components/ui';
import { useGet } from '../lib/api';
import { useAuth, useMeta } from '../lib/auth';
import { score } from '../lib/format';

export default function Suppliers() {
  const { can } = useAuth();
  const meta = useMeta();
  const navigate = useNavigate();
  const list = useList(['category', 'province', 'status']);
  const data = useGet(`/suppliers${list.search}`, true);
  const [open, setOpen] = useState(false);
  return (
    <Page title="Suppliers" about="Registered suppliers with the average of their approved results." actions={can('suppliers.manage') && <Button kind="primary" onClick={() => setOpen(true)}><Plus size={18} aria-hidden />Register supplier</Button>}>
      <Card flush><ListTools list={list} placeholder="Search by name, ID or registration number" selects={[['category', 'Category', meta.categories.map((c: string) => [c, c])], ['province', 'Province', Object.keys(meta.provinces).map((p) => [p, p])], ['status', 'Status', [['active', 'Active'], ['pending', 'Pending'], ['inactive', 'Inactive']]]]} />
        <Load of={data} rows={8}>{(d) => <><Table caption="Suppliers" rows={d.items} empty={<Empty title={list.active ? 'No supplier matches' : 'No suppliers yet'}>{list.active ? 'Change the search or filters.' : 'Register the first supplier to begin.'}</Empty>} columns={[
          { key: 'name', label: 'Supplier', render: (s) => <div><span className="flex flex-wrap items-center gap-2"><Link to={`/suppliers/${s.id}`} className="font-semibold text-royal hover:underline">{s.name}</Link><Demo show={s.is_demo} /></span><span className="text-soft">{s.supplier_no}</span></div> },
          { key: 'category', label: 'Category' }, { key: 'district', label: 'District' }, { key: 'contracts', label: 'Contracts', right: true },
          { key: 'overall', label: 'Score', right: true, render: (s) => <b>{score(s.overall)}</b> }, { key: 'classification', label: 'Classification', render: (s) => <ClassBadge label={s.classification} /> },
          { key: 'change', label: 'Change', render: (s) => <Change value={s.change} /> }, { key: 'status', label: 'Status', render: (s) => <Status value={s.status} /> }]} /><Pager page={list.page} size={list.size} total={d.total} go={list.go} /></>}</Load></Card>
      {open && <SupplierForm onClose={() => setOpen(false)} onDone={(s) => navigate(`/suppliers/${s.id}`)} />}
    </Page>
  );
}
