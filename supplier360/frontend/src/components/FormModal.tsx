import { useId, useState, type FormEvent } from 'react';
import { useSend, type Row } from '../lib/api';
import { useText } from '../lib/i18n';
import { Button, cx, Modal, Problem, useToast } from './ui';

type Option = [string | number, string];
export interface Field {
  name: string; label: string; type?: 'text' | 'email' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox' | 'multi' | 'file';
  options?: Option[] | ((v: Row) => Option[]); value?: any; optional?: boolean; hint?: string; full?: boolean; min?: string | number; max?: string | number;
  step?: string; show?: (v: Row) => boolean; integer?: boolean;
}
interface Props { title: string; about?: React.ReactNode; fields: Field[]; action: string; done?: string; onClose: () => void; send: (v: Row) => Promise<any>; onDone?: (r: any) => void }

/** Every create and edit form uses this one component, so labels, errors and keyboard use stay the same. */
export function FormModal({ title, about, fields, action, done, onClose, send, onDone }: Props) {
  const { t } = useText();
  const id = useId();
  const toast = useToast();
  const [v, setV] = useState<Row>(() => Object.fromEntries(fields.map((f) => [f.name, f.value ?? (f.type === 'checkbox' ? false : f.type === 'multi' ? [] : '')])));
  const mutation = useSend(send, (r) => { if (done) toast(done); onClose(); onDone?.(r); });
  const set = (name: string, value: any) => setV((x) => ({ ...x, [name]: value }));
  const shown = fields.filter((f) => !f.show || f.show(v));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const out: Row = {};
    for (const f of shown) {
      const value = v[f.name];
      if (value === '' && f.optional) { if (f.type !== 'textarea') out[f.name] = null; else out[f.name] = ''; }
      else out[f.name] = f.integer ? Number(value) : value;
    }
    mutation.mutate(out);
  };
  return (
    <Modal title={title} about={about} onClose={onClose} wide={shown.length > 5}>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {shown.map((f) => {
            const fid = `${id}${f.name}`;
            const options = typeof f.options === 'function' ? f.options(v) : (f.options ?? []);
            const common = { id: fid, required: !f.optional, 'aria-describedby': f.hint ? `${fid}h` : undefined, className: 'field' };
            const wide = f.full || f.type === 'textarea' || f.type === 'multi' || f.type === 'checkbox';
            return (
              <div key={f.name} className={cx(wide && 'sm:col-span-2')}>
                {f.type === 'checkbox' ? (
                  <label className="flex items-start gap-2.5 font-medium"><input type="checkbox" className="mt-1 size-4 accent-royal" checked={v[f.name]} onChange={(e) => set(f.name, e.target.checked)} />{f.label}</label>
                ) : f.type === 'multi' ? (
                  <fieldset><legend className="mb-1 text-sm font-semibold">{f.label}</legend>
                    {options.length ? <div className="max-h-44 space-y-1 overflow-y-auto rounded-md border border-line p-2">{options.map(([k, label]) => (
                      <label key={k} className="flex items-center gap-2.5 rounded px-1.5 py-1 hover:bg-page"><input type="checkbox" className="size-4 accent-royal" checked={v[f.name].includes(k)} onChange={(e) => set(f.name, e.target.checked ? [...v[f.name], k] : v[f.name].filter((x: any) => x !== k))} />{label}</label>))}</div>
                      : <p className="text-sm text-soft">Nobody is available. Ask an administrator to create an account.</p>}
                  </fieldset>
                ) : (
                  <><label htmlFor={fid} className="mb-1 block text-sm font-semibold">{f.label}{f.optional && <span className="font-normal text-soft"> (optional)</span>}</label>
                    {f.type === 'select' ? <select {...common} value={v[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)}><option value="">{f.optional ? 'None' : 'Choose'}</option>{options.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
                      : f.type === 'textarea' ? <textarea {...common} rows={3} value={v[f.name]} onChange={(e) => set(f.name, e.target.value)} />
                        : f.type === 'file' ? <input {...common} type="file" accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx" onChange={(e) => set(f.name, e.target.files?.[0] ?? '')} />
                          : <input {...common} type={f.type ?? 'text'} min={f.min} max={f.max} step={f.step ?? (f.type === 'number' ? 'any' : undefined)} value={v[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />}
                  </>
                )}
                {f.hint && <p id={`${fid}h`} className="mt-1 text-sm text-soft">{f.hint}</p>}
              </div>
            );
          })}
        </div>
        <Problem error={mutation.error} />
        <div className="flex justify-end gap-2"><Button onClick={onClose}>{t('Cancel')}</Button><Button kind="primary" type="submit" busy={mutation.isPending}>{action}</Button></div>
      </form>
    </Modal>
  );
}
