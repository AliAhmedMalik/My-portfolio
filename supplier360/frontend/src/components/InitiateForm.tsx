import { useNavigate } from 'react-router-dom';
import { api, useGet, type Row } from '../lib/api';
import { date, inDays, today } from '../lib/format';
import { FormModal } from './FormModal';
import { Loading, Modal } from './ui';

export function InitiateForm({ contract, onClose }: { contract?: Row; onClose: () => void }) {
  const navigate = useNavigate();
  const contracts = useGet(contract ? null : '/contracts?size=500');
  const periods = useGet<Row[]>('/periods');
  const staff = useGet<Row[]>(`/staff?permission=evaluations.score${contract ? `&entity_id=${contract.entity_id}` : ''}`);
  if (!periods.data || !staff.data || (!contract && !contracts.data)) return <Modal title="Open an evaluation" onClose={onClose}><Loading /></Modal>;
  const started = periods.data.filter((p) => p.start_date <= today()).sort((a, b) => b.start_date.localeCompare(a.start_date));
  const last = started.find((p) => p.end_date < today()) ?? started[0];
  return (
    <FormModal title="Open an evaluation" about="Each evaluator scores separately. Their approved scores are averaged into one result for the contract and period." action="Open evaluation" done="Evaluation opened and evaluators notified" onClose={onClose}
      onDone={(r) => (r.ids.length === 1 ? navigate(`/evaluations/${r.ids[0]}`) : navigate('/evaluations'))}
      fields={[...(contract ? [] : [{ name: 'contract_id', label: 'Contract', type: 'select' as const, full: true, options: contracts.data!.items.filter((c: Row) => c.status !== 'draft').map((c: Row) => [c.id, `${c.reference}, ${c.supplier}`]) }]),
        { name: 'period_id', label: 'Evaluation period', type: 'select', value: last?.id, options: started.map((p) => [p.id, `${p.name} (${date(p.start_date)} to ${date(p.end_date)})`]), full: true },
        { name: 'evaluator_ids', label: 'Evaluators', type: 'multi', options: staff.data.map((s) => [s.id, s.full_name]) }, { name: 'due_date', label: 'Due date', type: 'date', value: inDays(14), min: today() }]}
      send={(v) => api('POST', '/evaluations', { ...v, contract_id: contract?.id ?? v.contract_id })} />
  );
}
