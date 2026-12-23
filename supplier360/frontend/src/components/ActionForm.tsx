import { api } from '../lib/api';
import { inDays } from '../lib/format';
import { FormModal } from './FormModal';

export const ActionForm = ({ supplierId, evaluationId, onClose }: { supplierId: number; evaluationId?: number; onClose: () => void }) => (
  <FormModal title="Request a corrective action" about="The supplier sees this request in their portal and can respond." action="Send request" done="Corrective action requested" onClose={onClose}
    fields={[{ name: 'title', label: 'What must be corrected', full: true }, { name: 'description', label: 'Details and expected evidence', type: 'textarea' }, { name: 'due_date', label: 'Due date', type: 'date', value: inDays(30), min: inDays(0) }]}
    send={(v) => api('POST', '/corrective-actions', { ...v, supplier_id: supplierId, evaluation_id: evaluationId ?? null })} />
);
