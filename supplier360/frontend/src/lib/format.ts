export const date = (v?: string | null) =>
  v ? new Date(v.length === 10 ? `${v}T00:00` : v).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not set';
export const dateTime = (v?: string | null) =>
  v ? new Date(v).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never';
export const money = (v: number) => `RWF ${Math.round(v).toLocaleString('en-US')}`;
export const shortMoney = (v: number) =>
  Math.abs(v) >= 1e9 ? `RWF ${(v / 1e9).toFixed(2)} bn` : Math.abs(v) >= 1e6 ? `RWF ${(v / 1e6).toFixed(1)} m` : money(v);
export const score = (v?: number | null) => (v == null ? '–' : v.toFixed(1));
export const percent = (v?: number | null) => (v == null ? 'No data' : `${v.toFixed(1)}%`);
export const words = (v: string) => { const s = v.replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };
export const size = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10); };
export const inDays = (n: number) => { const d = new Date(Date.now() + n * 86_400_000); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10); };
export const DIMENSIONS = [
  { key: 'delivery', label: 'Delivery', color: '#2457d6' },
  { key: 'quality', label: 'Quality', color: '#12a878' },
  { key: 'compliance', label: 'Compliance', color: '#e08a1e' },
] as const;
