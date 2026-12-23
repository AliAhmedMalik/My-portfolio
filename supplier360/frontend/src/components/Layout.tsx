import { Bell, Building2, ChartColumnBig, ClipboardCheck, Coins, FileChartColumn, FileText, FlaskConical, KeyRound, LayoutDashboard, ListOrdered, LogOut, Menu, MessagesSquare, ScanSearch, ScrollText, Search, Settings, UserRound, Users, X } from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { query, useGet, type Row } from '../lib/api';
import { useAuth, useMeta } from '../lib/auth';
import { LANGUAGES, useText, type Language } from '../lib/i18n';
import { cx, Loading } from './ui';

type Item = [string, string, typeof Bell, string];
const NAV: [string, Item[]][] = [
  ['Overview', [['/', 'Dashboard', LayoutDashboard, 'analytics.view'], ['/portal', 'My performance', ChartColumnBig, 'portal.access']]],
  ['Records', [['/suppliers', 'Suppliers', Building2, 'suppliers.view'], ['/contracts', 'Contracts', FileText, 'contracts.view'], ['/evaluations', 'Evaluations', ClipboardCheck, 'evaluations.view'], ['/follow-up', 'Follow-up', MessagesSquare, 'evaluations.view']]],
  ['Analysis', [['/ranking', 'Ranking', ListOrdered, 'analytics.view'], ['/value-for-money', 'Value for money', Coins, 'analytics.view'], ['/insights', 'Insights', ScanSearch, 'insights.view'], ['/reports', 'Reports', FileChartColumn, 'reports.generate']]],
  ['Administration', [['/audit', 'Audit trail', ScrollText, 'audit.view'], ['/users', 'Users', Users, 'users.manage'], ['/settings', 'Settings', Settings, 'settings.manage']]],
];

export const Logo = () => (
  <span className="flex items-center gap-2.5"><img src="/icon.svg" alt="" className="size-9 rounded-lg ring-1 ring-white/20" /><span className="leading-tight"><span className="block text-lg font-extrabold tracking-tight">Supplier360</span><span className="block text-sm text-[#a9bbdc]">Rwanda</span></span></span>
);

function GlobalSearch() {
  const { t } = useText();
  const { can } = useAuth();
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const id = setTimeout(() => setTerm(text.trim()), 250); return () => clearTimeout(id); }, [text]);
  const on = term.length >= 2;
  const suppliers = useGet(on && can('suppliers.view') ? `/suppliers${query({ q: term, size: 5 })}` : null);
  const contracts = useGet(on && can('contracts.view') ? `/contracts${query({ q: term, size: 5 })}` : null);
  if (!can('suppliers.view')) return <div />;
  const groups: [string, [string, string, string][]][] = [
    ['Suppliers', (suppliers.data?.items ?? []).map((s: Row) => [`/suppliers/${s.id}`, s.name, s.category])],
    ['Contracts', (contracts.data?.items ?? []).map((c: Row) => [`/contracts/${c.id}`, c.reference, c.title])],
  ];
  const nothing = suppliers.data && contracts.data && groups.every(([, r]) => !r.length);
  return (
    <div ref={box} className="relative w-full max-w-md" onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      <Search size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-soft" aria-hidden />
      <input type="search" className="field pl-9!" placeholder={t('Search suppliers and contracts')} aria-label={t('Search suppliers and contracts')} value={text} onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); setOpen(true); }} />
      {open && on && (suppliers.data || contracts.data) && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-96 overflow-y-auto rounded-lg border border-line bg-white py-2 shadow-xl">
          {nothing && <p className="px-4 py-2 text-soft">Nothing matches “{term}”.</p>}
          {groups.map(([name, rows]) => rows.length > 0 && <div key={name}><p className="px-4 pt-1 pb-0.5 text-sm font-semibold text-soft">{t(name)}</p>{rows.map(([to, a, b]) => <Link key={to} to={to} onClick={() => { setOpen(false); setText(''); }} className="block px-4 py-1.5 hover:bg-royal-tint focus-visible:bg-royal-tint"><span className="block truncate font-medium">{a}</span><span className="block truncate text-sm text-soft">{b}</span></Link>)}</div>)}
        </div>
      )}
    </div>
  );
}

export function LanguagePicker({ dark }: { dark?: boolean }) {
  const { language, setLanguage, t } = useText();
  return <select aria-label={t('Language')} value={language} onChange={(e) => setLanguage(e.target.value as Language)} className={cx('rounded-md px-2 py-1.5 text-sm font-medium', dark ? 'border border-navy-line bg-navy-deep text-white' : 'border border-line bg-white')}>{Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>;
}

export default function Layout() {
  const { user, can, signOut } = useAuth();
  const { t } = useText();
  const meta = useMeta();
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const unread = useGet('/notifications?size=1').data?.unread ?? 0;
  useEffect(() => { setMenu(false); window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="lg:pl-60">
      <a href="#content" className="sr-only z-50 rounded bg-white px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      {menu && <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-navy-deep/50 lg:hidden" onClick={() => setMenu(false)} />}
      <aside className={cx('fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-navy text-white transition-transform lg:visible lg:translate-x-0', menu ? 'translate-x-0' : 'invisible -translate-x-full')}>
        <div className="flex items-center justify-between px-5 pt-5 pb-4"><Logo /><button type="button" aria-label="Close menu" onClick={() => setMenu(false)} className="lg:hidden"><X /></button></div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
          {NAV.map(([group, items]) => { const allowed = items.filter((i) => can(i[3])); return allowed.length > 0 && (
            <div key={group} className="mt-3"><p className="px-3 pb-1 text-sm text-[#8fa5cc]">{t(group)}</p>
              {allowed.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx('flex items-center gap-3 rounded-md px-3 py-2 font-medium focus-visible:outline-white', isActive ? 'bg-royal text-white' : 'text-[#d3def3] hover:bg-navy-line')}><Icon size={18} aria-hidden />{t(label)}</NavLink>)}
            </div>); })}
        </nav>
        <div className="border-t border-navy-line px-3 py-3">
          <div className="flex items-center gap-3 px-3 pb-2"><UserRound size={20} className="shrink-0 text-[#a9bbdc]" aria-hidden /><div className="min-w-0"><p className="truncate font-semibold">{user!.full_name}</p><p className="truncate text-sm text-[#a9bbdc]">{user!.role_name}</p></div></div>
          <Link to="/account" className="flex items-center gap-3 rounded-md px-3 py-1.5 text-sm text-[#d3def3] hover:bg-navy-line"><KeyRound size={16} aria-hidden />Account</Link>
          <button type="button" onClick={async () => { await signOut(); navigate('/'); }} className="flex w-full items-center gap-3 rounded-md px-3 py-1.5 text-sm text-[#d3def3] hover:bg-navy-line"><LogOut size={16} aria-hidden />{t('Sign out')}</button>
        </div>
      </aside>
      <header className="topbar sticky top-0 z-20 border-b border-line bg-white">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
          <button type="button" aria-label="Open menu" onClick={() => setMenu(true)} className="rounded p-1.5 hover:bg-page lg:hidden"><Menu /></button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-2"><span className="hidden sm:block"><LanguagePicker /></span>
            <Link to="/notifications" aria-label={`${t('Notifications')}, ${unread} unread`} className="relative rounded-md p-2 hover:bg-page"><Bell size={21} />{unread > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-danger px-1 text-center text-xs leading-5 font-bold text-white">{unread > 99 ? '99+' : unread}</span>}</Link></div>
        </div>
        {meta.demo_data && <p className="flex items-center gap-2 border-t border-amber/20 bg-amber-tint px-4 py-1.5 text-sm font-medium text-amber sm:px-6 lg:px-8"><FlaskConical size={15} className="shrink-0" aria-hidden /><span className="sm:hidden">Demo data, not government records.</span><span className="hidden sm:inline">Demo data. The suppliers, contracts and results marked as demo are invented and are not government records.</span></p>}
      </header>
      <main id="content" tabIndex={-1} className="outline-none"><Suspense fallback={<Loading rows={6} />}><Outlet /></Suspense></main>
    </div>
  );
}
