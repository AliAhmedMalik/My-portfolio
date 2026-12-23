import { FileDown, Pencil } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ActionForm } from '../components/ActionForm';
import { ContractTable } from '../components/ContractTable';
import { Demo, Documents, Status } from '../components/domain';
import { FormModal } from '../components/FormModal';
import { InsightList } from '../components/InsightList';
import { Scorecard } from '../components/Scorecard';
import { SupplierForm } from '../components/SupplierForm';
import { Button, Card, Empty, Facts, Load, Page, Problem, Table, Tabs } from '../components/ui';
import { api, download, useGet, useSend, type Row } from '../lib/api';
import { useAuth } from '../lib/auth';
import { date } from '../lib/format';

export default function Supplier() {
  const { id } = useParams();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'scorecard';
  const supplier = useGet(`/suppliers/${id}`);
  const card = useGet(`/suppliers/${id}/scorecard`);
  const contracts = useGet(tab === 'contracts' ? `/contracts?supplier_id=${id}&size=100` : null);
  const actions = useGet<Row[]>(tab === 'actions' && can('evaluations.view') ? `/corrective-actions?supplier_id=${id}` : null);
  const [form, setForm] = useState<'' | 'edit' | 'status' | 'action'>('');
  const pdf = useSend(() => download(`/suppliers/${id}/scorecard.pdf`));
  return (
    <Load of={supplier} rows={8}>{(s) => (
      <Page back={['/suppliers', 'Suppliers']} title={s.name} about={<span className="flex flex-wrap items-center gap-2">{s.supplier_no}, {s.category}<Status value={s.status} /><Demo show={s.is_demo} /></span>}
        actions={<><Button busy={pdf.isPending} disabled={!card.data?.scores} onClick={() => pdf.mutate(undefined)}><FileDown size={17} aria-hidden />Scorecard PDF</Button>{can('actions.manage') && <Button onClick={() => setForm('action')}>Request corrective action</Button>}{can('suppliers.manage') && <><Button onClick={() => setForm('status')}>Change status</Button><Button onClick={() => setForm('edit')}><Pencil size={16} aria-hidden />Edit</Button></>}</>}>
        <Problem error={pdf.error} />
        <Tabs value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} tabs={[['scorecard', 'Scorecard'], ['profile', 'Profile'], ['contracts', 'Contracts'], ['insights', 'Insights'], ['actions', 'Corrective actions'], ['documents', 'Documents']]} />
        {tab === 'scorecard' && <Load of={card} rows={8}>{(c) => <Scorecard card={c} />}</Load>}
        {tab === 'profile' && <Card title="Supplier profile" about={s.sensitive_hidden ? 'Registration and contact details are hidden for your role.' : undefined}><Facts items={[
          ['Supplier ID', s.supplier_no], ['Category', s.category], ['Goods or services', s.goods_services], ['Registration date', date(s.registration_date)], ['Province', s.province], ['District', s.district], ['Sector', s.sector],
          ...(s.sensitive_hidden ? [] : [['Business registration number', s.registration_number], ['TIN', s.tin], ['Contact person', s.contact_person], ['Email', s.email], ['Telephone', s.phone], ['Address', s.address]] as [string, string][])]} /></Card>}
        {tab === 'contracts' && <Card flush><Load of={contracts}>{(d) => <ContractTable rows={d.items} />}</Load></Card>}
        {tab === 'insights' && <Load of={card}>{(c) => <InsightList items={c.insights} empty="No open findings for this supplier" />}</Load>}
        {tab === 'actions' && <Card flush><Load of={actions}>{(rows) => <Table caption="Corrective actions" rows={rows} empty={<Empty title="No corrective actions">Request one when an evaluation or inspection shows a problem to fix.</Empty>} columns={[{ key: 'title', label: 'Action', render: (a) => <div><p className="font-medium">{a.title}</p><p className="text-soft">{a.description}</p></div> }, { key: 'due_date', label: 'Due', render: (a) => <span className={a.overdue ? 'font-semibold text-danger' : ''}>{date(a.due_date)}{a.overdue && ', overdue'}</span> }, { key: 'status', label: 'Status', render: (a) => <Status value={a.status} /> }, { key: 'x', label: '', render: () => <Link className="font-semibold text-royal hover:underline" to="/follow-up">Open follow-up</Link> }]} />}</Load></Card>}
        {tab === 'documents' && (can('suppliers.view_sensitive') ? <Documents owner="supplier" id={s.id} canUpload={can('documents.upload')} title="Registration documents" /> : <Card><Empty title="Hidden for your role">Registration documents contain sensitive supplier information.</Empty></Card>)}
        {form === 'edit' && <SupplierForm supplier={s} onClose={() => setForm('')} />}
        {form === 'action' && <ActionForm supplierId={s.id} onClose={() => setForm('')} />}
        {form === 'status' && <FormModal title="Change supplier status" about="This changes the record in this system only. It is not a debarment or an eligibility decision." action="Change status" done="Status changed" onClose={() => setForm('')}
          fields={[{ name: 'status', label: 'New status', type: 'select', options: ([['active', 'Active'], ['pending', 'Pending'], ['inactive', 'Inactive']] as [string, string][]).filter(([k]) => k !== s.status), full: true }, { name: 'reason', label: 'Reason', type: 'textarea' }]} send={(v) => api('POST', `/suppliers/${s.id}/status`, v)} />}
      </Page>)}</Load>
  );
}
