import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ContractTable } from '../components/ContractTable';
import { FormModal } from '../components/FormModal';
import { ListTools, useList } from '../components/ListTools';
import { Button, Card, Load, Page, Pager } from '../components/ui';
import { api, useGet, type Row } from '../lib/api';
import { useAuth, useMeta } from '../lib/auth';
import { today } from '../lib/format';

function NewContract({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const meta = useMeta();
  const navigate = useNavigate();
  const suppliers = useGet('/suppliers?size=200&status=active').data?.items ?? [];
  const entities = (useGet<Row[]>('/entities').data ?? []).filter((e) => e.is_active);
  const staff = useGet<Row[]>('/staff?permission=contracts.monitor').data ?? [];
  return (
    <FormModal title="Create a contract" action="Create contract" done="Contract created" onClose={onClose} onDone={(c) => navigate(`/contracts/${c.id}`)} fields={[
      { name: 'reference', label: 'Contract reference number' }, { name: 'procurement_type', label: 'Procurement type', type: 'select', options: [['goods', 'Goods'], ['works', 'Works'], ['services', 'Services']] },
      { name: 'title', label: 'Title', full: true }, { name: 'description', label: 'Description', type: 'textarea', optional: true },
      { name: 'supplier_id', label: 'Supplier', type: 'select', options: suppliers.map((s: Row) => [s.id, s.name]) }, { name: 'entity_id', label: 'Procuring institution', type: 'select', value: user!.entity?.id, options: user!.entity ? [[user!.entity.id, user!.entity.name]] : entities.map((e) => [e.id, e.name]) },
      { name: 'category', label: 'Category', type: 'select', options: meta.categories.map((c: string) => [c, c]) }, { name: 'amount', label: 'Contract value (RWF)', type: 'number', min: 1 },
      { name: 'award_date', label: 'Award date', type: 'date', value: today() }, { name: 'start_date', label: 'Start date', type: 'date', value: today() }, { name: 'expected_end_date', label: 'Expected completion', type: 'date' },
      { name: 'manager_id', label: 'Contract manager', type: 'select', optional: true, options: staff.map((s) => [s.id, `${s.full_name}, ${s.role}`]) }, { name: 'status', label: 'Status', type: 'select', value: 'active', options: [['active', 'Active'], ['draft', 'Draft']] }]}
      send={(v) => api('POST', '/contracts', v)} />
  );
}

export default function Contracts() {
  const { can, user } = useAuth();
  const meta = useMeta();
  const list = useList(['status', 'category', 'flag', 'entity_id']);
  const data = useGet(`/contracts${list.search}`, true);
  const entities = useGet<Row[]>(user!.entity ? null : '/entities').data ?? [];
  const [open, setOpen] = useState(false);
  return (
    <Page title="Contracts" about="Deliveries, inspections and obligations recorded here are the evidence for evaluations." actions={can('contracts.manage') && <Button kind="primary" onClick={() => setOpen(true)}><Plus size={18} aria-hidden />Create contract</Button>}>
      <Card flush><ListTools list={list} placeholder="Search by reference, title or supplier" selects={[['status', 'Status', [['draft', 'Draft'], ['active', 'Active'], ['on_hold', 'On hold'], ['completed', 'Completed'], ['terminated', 'Terminated']]], ['category', 'Category', meta.categories.map((c: string) => [c, c])], ['flag', 'Deadline', [['overdue', 'Overdue'], ['ending_soon', 'Ending soon']]], ...(entities.length ? [['entity_id', 'Institution', entities.map((e) => [e.id, e.name])] as [string, string, [number, string][]]] : [])]} />
        <Load of={data} rows={8}>{(d) => <><ContractTable rows={d.items} filtered={list.active} /><Pager page={list.page} size={list.size} total={d.total} go={list.go} /></>}</Load></Card>
      {open && <NewContract onClose={() => setOpen(false)} />}
    </Page>
  );
}
