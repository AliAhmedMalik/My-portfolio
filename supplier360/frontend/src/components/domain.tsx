import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Download, FlaskConical, Minus, ShieldAlert, ShieldCheck, ShieldQuestion, Upload } from 'lucide-react';
import { useState } from 'react';
import { api, download, useGet, useSend, type Row } from '../lib/api';
import { useMeta } from '../lib/auth';
import { date, DIMENSIONS, score, size, words } from '../lib/format';
import { FormModal } from './FormModal';
import { Badge, Button, Card, cx, Empty, Load, Problem, type Tone } from './ui';

export const Demo = ({ show }: { show?: boolean }) => (show ? <Badge tone="amber"><FlaskConical size={13} aria-hidden />Demo data</Badge> : null);

/** Tone comes from the band's position, so renamed or changed bands still colour correctly. */
export function ClassBadge({ label }: { label?: string | null }) {
  const bands = useMeta().bands as Row[];
  if (!label) return <Badge>Not evaluated</Badge>;
  const i = bands.findIndex((b) => b.label === label), last = bands.length - 1;
  return <Badge tone={i < 0 ? 'neutral' : i <= 1 ? 'green' : i === last ? 'red' : i === last - 1 ? 'amber' : 'blue'}>{label}</Badge>;
}
const STATUS: Record<string, Tone> = {
  active: 'green', approved: 'green', completed: 'blue', submitted: 'blue', draft: 'neutral', returned: 'amber', superseded: 'neutral', on_hold: 'amber', terminated: 'red', inactive: 'neutral',
  pending: 'amber', open: 'amber', responded: 'blue', closed: 'green', answered: 'green', upheld: 'green', rejected: 'neutral', compliant: 'green', partial: 'amber', non_compliant: 'red', new: 'blue',
  accepted: 'green', dismissed: 'neutral',
};
const NAMES: Record<string, string> = { submitted: 'Awaiting review', superseded: 'Replaced', non_compliant: 'Not compliant', partial: 'Partly compliant', new: 'Needs review', accepted: 'Reviewed' };
export const Status = ({ value }: { value: string }) => <Badge tone={STATUS[value]}>{NAMES[value] ?? words(value)}</Badge>;

const RISK: Record<string, [Tone, typeof ShieldCheck, string]> = { low: ['green', ShieldCheck, 'Low risk'], moderate: ['amber', ShieldAlert, 'Moderate risk'], high: ['red', AlertTriangle, 'High risk'], not_rated: ['neutral', ShieldQuestion, 'Not rated'] };
export function RiskBadge({ level }: { level: string }) { const [tone, Icon, label] = RISK[level]; return <Badge tone={tone}><Icon size={14} aria-hidden />{label}</Badge>; }

export function Change({ value }: { value?: number | null }) {
  if (value == null) return <span className="text-soft">No earlier score</span>;
  const Icon = value > 0.05 ? ArrowUp : value < -0.05 ? ArrowDown : Minus;
  return <span className={cx('inline-flex items-center gap-0.5 font-semibold', value > 0.05 ? 'text-emerald' : value < -0.05 ? 'text-danger' : 'text-soft')}><Icon size={14} aria-hidden /><span className="sr-only">{value > 0 ? 'Up' : 'Down'}</span>{Math.abs(value).toFixed(1)}</span>;
}

export const DimensionBars = ({ scores, weights }: { scores: Row; weights?: Row | null }) => (
  <div className="space-y-3">{DIMENSIONS.map((d) => (
    <div key={d.key}><div className="mb-1 flex justify-between text-sm"><span className="font-medium">{d.label}{weights && <span className="text-soft"> {weights[d.key]}% of the score</span>}</span><span className="font-bold tabular-nums">{score(scores[d.key])}</span></div>
      <div className="h-2 rounded-full bg-[#e6ebf2]"><div className="h-2 rounded-full" style={{ width: `${scores[d.key] ?? 0}%`, background: d.color }} /></div></div>))}</div>
);

const RATING = ['Very poor', 'Poor', 'Fair', 'Good', 'Excellent'];
/** The five-point scale with a marker showing what the records suggest, so a gap between judgement and evidence is visible. */
export function RatingTrack({ name, value, suggested, onChange, disabled }: { name: string; value: number | null; suggested?: number | null; onChange?: (v: number) => void; disabled?: boolean }) {
  return (
    <div className="w-full max-w-sm">
      <div role="radiogroup" aria-label={`Rating for ${name}`} className="grid grid-cols-5 gap-1">
        {RATING.map((label, i) => {
          const n = i + 1, on = value === n;
          return (
            <label key={n} title={label} className={cx('relative rounded border text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-royal', on ? 'border-navy bg-navy text-white' : 'border-[#b9c3d3] bg-white', onChange && !disabled && !on && 'cursor-pointer hover:bg-royal-tint', disabled && !on && 'opacity-50')}>
              <input type="radio" name={name} className="sr-only" checked={on} disabled={disabled || !onChange} onChange={() => onChange?.(n)} aria-label={`${n}, ${label}${suggested === n ? ', suggested by the records' : ''}`} />
              <span className="block py-1.5 text-base font-bold">{n}</span>
            </label>
          );
        })}
      </div>
      <div className="grid h-4 grid-cols-5 gap-1" aria-hidden>{RATING.map((_, i) => <span key={i} className="flex justify-center">{suggested === i + 1 && <span className="mt-1 size-0 border-x-[7px] border-b-[9px] border-x-transparent border-b-quality" />}</span>)}</div>
      <p className="text-sm text-soft">{value ? RATING[value - 1] : 'Not rated'}{suggested ? `. Records suggest ${suggested}.` : '. No records to suggest a rating.'}</p>
    </div>
  );
}

export function Documents({ owner, id, canUpload, title = 'Documents', about }: { owner: string; id: number; canUpload?: boolean; title?: string; about?: string }) {
  const list = useGet<Row[]>(`/documents?owner=${owner}&owner_id=${id}`);
  const types = useMeta().document_types as string[];
  const [open, setOpen] = useState(false);
  const get = useSend((d: Row) => download(`/documents/${d.id}/download`));
  return (
    <Card title={title} about={about} actions={canUpload && <Button small onClick={() => setOpen(true)}><Upload size={15} aria-hidden />Upload</Button>}>
      <Problem error={get.error} />
      <Load of={list} rows={2}>{(rows) => rows.length ? (
        <ul className="divide-y divide-line">{rows.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 py-2.5"><div className="min-w-0"><p className="truncate font-medium">{d.filename}</p><p className="text-sm text-soft">{d.document_type}, {size(d.size)}, {date(d.created_at)}, {d.uploaded_by}</p></div>
            <Button small kind="quiet" onClick={() => get.mutate(d)} aria-label={`Download ${d.filename}`}><Download size={16} /></Button></li>))}</ul>
      ) : <Empty title="No documents yet" />}</Load>
      {open && <FormModal title="Upload a document" about="PDF, PNG, JPG, DOCX or XLSX, up to 10 MB. Documents cannot be removed once uploaded." action="Upload" done="Document uploaded" onClose={() => setOpen(false)}
        fields={[{ name: 'document_type', label: 'Document type', type: 'select', options: types.map((t) => [t, t]), full: true }, { name: 'file', label: 'File', type: 'file', full: true }]}
        send={(v) => { const f = new FormData(); f.set('owner', owner); f.set('owner_id', String(id)); f.set('document_type', v.document_type); f.set('file', v.file); return api('POST', '/documents', f); }} />}
    </Card>
  );
}
export const Done = ({ children }: { children: React.ReactNode }) => <p className="flex items-center gap-2 text-emerald"><CheckCircle2 size={18} aria-hidden />{children}</p>;
