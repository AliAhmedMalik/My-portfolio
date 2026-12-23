import { api, type Row } from '../lib/api';
import { useMeta } from '../lib/auth';
import { today } from '../lib/format';
import { FormModal } from './FormModal';

export function SupplierForm({ supplier, onClose, onDone }: { supplier?: Row; onClose: () => void; onDone?: (r: Row) => void }) {
  const meta = useMeta();
  const s = supplier ?? {};
  return (
    <FormModal title={supplier ? 'Edit supplier' : 'Register a supplier'} action={supplier ? 'Save changes' : 'Register supplier'} done={supplier ? 'Supplier saved' : 'Supplier registered'} onClose={onClose} onDone={onDone}
      about={supplier ? 'Every change is kept in the audit trail.' : 'The system gives the supplier a unique ID.'}
      fields={[
        { name: 'name', label: 'Supplier name', value: s.name, full: true },
        { name: 'registration_number', label: 'Business registration number', value: s.registration_number },
        { name: 'tin', label: 'Tax identification number (TIN)', value: s.tin, hint: 'Nine digits' },
        { name: 'category', label: 'Category', type: 'select', options: meta.categories.map((c: string) => [c, c]), value: s.category },
        { name: 'registration_date', label: 'Registration date', type: 'date', value: s.registration_date ?? today(), max: today() },
        { name: 'goods_services', label: 'Goods or services supplied', type: 'textarea', value: s.goods_services },
        { name: 'contact_person', label: 'Contact person', value: s.contact_person },
        { name: 'phone', label: 'Telephone', value: s.phone, hint: 'For example +250 788 000 000' },
        { name: 'email', label: 'Email', type: 'email', value: s.email },
        { name: 'address', label: 'Business address', value: s.address },
        { name: 'province', label: 'Province', type: 'select', options: Object.keys(meta.provinces).map((p) => [p, p]), value: s.province },
        { name: 'district', label: 'District', type: 'select', options: (v) => (meta.provinces[v.province] ?? []).map((d: string) => [d, d]), value: s.district },
        { name: 'sector', label: 'Sector', value: s.sector },
      ]}
      send={(v) => (supplier ? api('PUT', `/suppliers/${supplier.id}`, v) : api('POST', '/suppliers', v))} />
  );
}
