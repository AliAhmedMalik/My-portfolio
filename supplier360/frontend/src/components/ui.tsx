import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Loader2, X } from 'lucide-react';
import {
  createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import type { ApiError, Row } from '../lib/api';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

const KIND = {
  primary: 'bg-royal text-white hover:bg-royal-dark',
  approve: 'bg-emerald text-white hover:bg-emerald-dark',
  plain: 'border border-[#b9c3d3] bg-white text-ink hover:bg-page',
  quiet: 'text-royal hover:bg-royal-tint',
  danger: 'border border-danger/40 bg-white text-danger hover:bg-danger-tint',
};
export function Button({ kind = 'plain', busy, small, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: keyof typeof KIND; busy?: boolean; small?: boolean }) {
  return (
    <button type="button" {...rest} disabled={rest.disabled || busy}
      className={cx('inline-flex items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition-colors disabled:opacity-55', small ? 'px-2.5 py-1.5 text-sm' : 'px-4 py-2', KIND[kind], className)}>
      {busy && <Loader2 size={16} className="animate-spin" aria-hidden />}{children}
    </button>
  );
}

export function Page({ title, about, actions, back, children }: { title: ReactNode; about?: ReactNode; actions?: ReactNode; back?: [string, string]; children: ReactNode }) {
  useEffect(() => { if (typeof title === 'string') document.title = `${title} | Supplier360 Rwanda`; }, [title]);
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
      {back && <Link to={back[0]} className="no-print mb-2 inline-flex items-center gap-1 text-sm font-medium text-royal hover:underline"><ChevronLeft size={16} aria-hidden />{back[1]}</Link>}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h1 className="text-2xl font-bold tracking-tight text-navy">{title}</h1>{about && <div className="mt-1 max-w-[75ch] text-soft">{about}</div>}</div>
        {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className="space-y-5">{children}</div>
    </div>
  );
}

export function Card({ title, about, actions, children, flush, className }: { title?: ReactNode; about?: ReactNode; actions?: ReactNode; children: ReactNode; flush?: boolean; className?: string }) {
  return (
    <section className={cx('min-w-0 rounded-lg border border-line bg-white', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-2 px-5 pt-4 pb-3">
          <div className="min-w-0">{title && <h2 className="font-bold text-navy">{title}</h2>}{about && <p className="mt-0.5 max-w-[75ch] text-sm text-soft">{about}</p>}</div>{actions}
        </div>
      )}
      <div className={cx(!flush && 'px-5 pb-5', !flush && !title && 'pt-5')}>{children}</div>
    </section>
  );
}

const TONE = {
  neutral: 'bg-page text-soft ring-line', blue: 'bg-royal-tint text-royal-dark ring-royal/20', green: 'bg-emerald-tint text-emerald-dark ring-emerald/20',
  amber: 'bg-amber-tint text-amber ring-amber/20', red: 'bg-danger-tint text-danger ring-danger/20', navy: 'bg-navy text-white ring-navy',
};
export type Tone = keyof typeof TONE;
export const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) => (
  <span className={cx('inline-flex items-center gap-1 rounded px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap ring-1 ring-inset', TONE[tone])}>{children}</span>
);

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="flex flex-col items-center px-6 py-10 text-center"><Inbox className="mb-2 text-[#8d9ab0]" size={28} aria-hidden /><p className="font-semibold">{title}</p>{children && <div className="mt-1 max-w-md text-sm text-soft">{children}</div>}</div>
);
export const Loading = ({ rows = 4 }: { rows?: number }) => (
  <div role="status" className="space-y-3 p-5"><span className="sr-only">Loading</span>{Array.from({ length: rows }, (_, i) => <div key={i} className="h-5 animate-pulse rounded bg-[#e6ebf2]" style={{ width: `${95 - (i % 3) * 14}%` }} />)}</div>
);
export function Problem({ error, retry }: { error: ApiError | null | undefined; retry?: () => void }) {
  if (!error) return null;
  return (
    <div role="alert" className="flex gap-3 rounded-md border border-danger/30 bg-danger-tint px-4 py-3 text-danger">
      <AlertTriangle size={20} className="mt-0.5 shrink-0" aria-hidden />
      <div><p className="font-semibold">{error.message}</p>{!!error.problems?.length && <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">{error.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
        {retry && <button type="button" onClick={retry} className="mt-1 text-sm font-semibold underline">Try again</button>}</div>
    </div>
  );
}
/** Loading, error and data states for a query, in one place. */
export function Load<T>({ of, children, rows }: { of: { data?: T; error: ApiError | null; refetch: () => unknown }; children: (data: T) => ReactNode; rows?: number }) {
  if (of.data !== undefined) return <>{children(of.data)}</>;
  if (of.error) return <div className="p-4"><Problem error={of.error} retry={() => of.refetch()} /></div>;
  return <Loading rows={rows} />;
}

export interface Column { key: string; label: ReactNode; right?: boolean; render?: (row: Row) => ReactNode; hide?: string }
export function Table({ columns, rows, empty, rowKey = 'id', caption }: { columns: Column[]; rows: Row[]; empty: ReactNode; rowKey?: string; caption?: string }) {
  if (!rows.length) return <>{empty}</>;
  return (
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={caption ?? 'Table'}>
      <table className="w-full border-collapse text-left text-sm">
        <thead><tr className="border-y border-line bg-page text-soft">{columns.map((c) => <th key={c.key} scope="col" className={cx('px-4 py-2.5 font-semibold whitespace-nowrap', c.right && 'text-right', c.hide)}>{c.label}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={r[rowKey] ?? i} className="border-b border-line last:border-0 hover:bg-[#f8fafc]">
            {columns.map((c) => <td key={c.key} className={cx('px-4 py-2.5 align-middle', c.right && 'text-right whitespace-nowrap', c.hide)}>{c.render ? c.render(r) : r[c.key]}</td>)}
          </tr>))}</tbody>
      </table>
    </div>
  );
}
export function Pager({ page, size, total, go }: { page: number; size: number; total: number; go: (p: number) => void }) {
  if (total <= size) return total ? <p className="border-t border-line px-5 py-3 text-sm text-soft">{total} {total === 1 ? 'record' : 'records'}</p> : null;
  return (
    <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm text-soft">
      <span>{(page - 1) * size + 1} to {Math.min(page * size, total)} of {total}</span>
      <span className="flex gap-2"><Button small disabled={page === 1} onClick={() => go(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></Button><Button small disabled={page * size >= total} onClick={() => go(page + 1)} aria-label="Next page"><ChevronRight size={16} /></Button></span>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: [string, ReactNode][]; value: string; onChange: (v: string) => void }) {
  const move = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = (tabs.findIndex(([k]) => k === value) + step + tabs.length) % tabs.length;
    onChange(tabs[next][0]);
    (e.currentTarget.children[next] as HTMLElement).focus();
  };
  return (
    <div role="tablist" onKeyDown={move} className="no-print flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map(([k, label]) => (
        <button key={k} role="tab" type="button" aria-selected={k === value} tabIndex={k === value ? 0 : -1} onClick={() => onChange(k)}
          className={cx('-mb-px border-b-[3px] px-4 py-2.5 font-semibold whitespace-nowrap focus-visible:-outline-offset-2', k === value ? 'border-royal text-royal' : 'border-transparent text-soft hover:text-ink')}>{label}</button>
      ))}
    </div>
  );
}

export function Modal({ title, about, onClose, children, wide }: { title: string; about?: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }}
      className={cx('max-h-[92dvh] w-[calc(100vw-2rem)] overflow-y-auto rounded-lg bg-white p-0 text-ink shadow-2xl', wide ? 'max-w-3xl' : 'max-w-xl')}>
      <div className="flex items-start justify-between gap-4 px-6 pt-5"><div><h2 id={id} className="text-lg font-bold text-navy">{title}</h2>{about && <div className="mt-1 text-sm text-soft">{about}</div>}</div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-soft hover:bg-page"><X size={20} /></button></div>
      <div className="px-6 pt-4 pb-6">{children}</div>
    </dialog>
  );
}

const Toasts = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(Toasts);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; message: string }[]>([]);
  const show = useCallback((message: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, message }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 5000);
  }, []);
  return (
    <Toasts.Provider value={show}>{children}
      <div aria-live="polite" className="fixed right-4 bottom-4 z-50 space-y-2">{items.map((i) => <div key={i.id} className="max-w-sm rounded-md bg-navy px-4 py-3 font-medium text-white shadow-lg">{i.message}</div>)}</div>
    </Toasts.Provider>
  );
}
export const Facts = ({ items }: { items: [string, ReactNode][] }) => (
  <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">{items.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-soft">{k}</dt><dd className="font-medium break-words">{v ?? 'Not set'}</dd></div>)}</dl>
);
