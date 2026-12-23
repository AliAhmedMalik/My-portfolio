import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { LanguagePicker, Logo } from '../components/Layout';
import { Button, Problem, useToast } from '../components/ui';
import { api, useGet, useSend, type Row } from '../lib/api';
import { useAuth, type User } from '../lib/auth';
import { useText } from '../lib/i18n';

/** A sample of the rating scale used everywhere in the system: the marker is what the records suggest, the filled box is the judgement. */
const Sample = ({ name, rating, record }: { name: string; rating: number; record: number }) => (
  <div><p className="mb-1.5 text-[#d3def3]">{name}</p>
    <div className="grid grid-cols-5 gap-1.5">{[1, 2, 3, 4, 5].map((n) => <span key={n} className={`rounded border py-1.5 text-center font-bold ${n === rating ? 'border-white bg-white text-navy' : 'border-navy-line text-[#8fa5cc]'}`}>{n}</span>)}</div>
    <div className="grid h-3 grid-cols-5 gap-1.5">{[1, 2, 3, 4, 5].map((n) => <span key={n} className="flex justify-center">{n === record && <span className="mt-1 size-0 border-x-[6px] border-b-[8px] border-x-transparent border-b-[#2fc48d]" />}</span>)}</div></div>
);

export function Login() {
  const { setUser, ended } = useAuth();
  const { t } = useText();
  const navigate = useNavigate();
  const info = useGet('/public-info').data;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  useEffect(() => { document.title = 'Sign in | Supplier360 Rwanda'; }, []);
  const signIn = useSend((v: Row) => api<User>('POST', '/auth/login', v), (u) => { setUser(u); if (u.role === 'supplier') navigate('/portal'); });
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="flex flex-col justify-between gap-10 bg-navy px-6 py-8 text-white sm:px-12 lg:py-12">
        <Logo />
        <div className="max-w-md"><p className="text-2xl leading-snug font-bold text-balance sm:text-3xl">{t('Supplier performance evaluation for public procurement')}</p>
          <div className="mt-8 hidden space-y-4 lg:block" aria-hidden><Sample name="Timeliness of delivery" rating={4} record={4} /><Sample name="Conformity with specifications" rating={3} record={4} /><Sample name="Submission of required documentation" rating={5} record={5} />
            <p className="flex items-center gap-2 text-sm text-[#a9bbdc]"><span className="size-0 border-x-[6px] border-b-[8px] border-x-transparent border-b-[#2fc48d]" />What the delivery and inspection records suggest</p></div></div>
        <p className="hidden max-w-md text-sm text-[#a9bbdc] lg:block">An independent research system. It is not connected to Umucyo or RPPA, and its scores are not official government classifications.</p>
      </section>
      <main className="flex items-center justify-center bg-white px-6 py-10 sm:px-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-between"><h1 className="text-2xl font-bold text-navy">{t('Sign in')}</h1><LanguagePicker /></div>
          {ended && <p role="status" className="mb-4 rounded-md bg-amber-tint px-4 py-3 text-amber">Your session has ended. Sign in again to continue.</p>}
          <form className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); signIn.mutate({ email, password }); }}>
            <div><label htmlFor="email" className="mb-1 block font-semibold">{t('Email')}</label><input id="email" type="email" autoComplete="username" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div><label htmlFor="password" className="mb-1 block font-semibold">{t('Password')}</label><input id="password" type="password" autoComplete="current-password" required className="field" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <Problem error={signIn.error} />
            <Button type="submit" kind="primary" className="w-full" busy={signIn.isPending}>{t('Sign in')}</Button>
          </form>
          <p className="mt-4 text-sm text-soft">Forgotten your password? Ask your system administrator for a temporary one.</p>
          {!!info?.demo_accounts?.length && (
            <section className="mt-8 rounded-lg border border-line p-4"><h2 className="font-semibold">Try a demo account</h2><p className="mt-0.5 mb-3 text-sm text-soft">All demo suppliers, contracts and results are invented.</p>
              <div className="grid grid-cols-2 gap-2">{info.demo_accounts.map((a: Row) => <Button key={a.email} small className="whitespace-normal!" disabled={signIn.isPending} onClick={() => signIn.mutate({ email: a.email, password: info.demo_password })}>{a.role}</Button>)}</div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export function PasswordForm() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [v, setV] = useState({ current_password: '', new_password: '', again: '' });
  const [differ, setDiffer] = useState(false);
  const save = useSend((x: typeof v) => api<User>('POST', '/auth/change-password', { current_password: x.current_password, new_password: x.new_password }), (u) => { toast('Password changed'); setV({ current_password: '', new_password: '', again: '' }); setUser(u); });
  const field = (k: keyof typeof v, label: string, auto: string, hint?: string) => (
    <div><label htmlFor={k} className="mb-1 block font-semibold">{label}</label><input id={k} type="password" required minLength={k === 'current_password' ? 1 : 10} autoComplete={auto} className="field" value={v[k]} onChange={(e) => { setV({ ...v, [k]: e.target.value }); setDiffer(false); }} />{hint && <p className="mt-1 text-sm text-soft">{hint}</p>}</div>
  );
  return (
    <form className="max-w-md space-y-4" onSubmit={(e) => { e.preventDefault(); if (v.new_password !== v.again) setDiffer(true); else save.mutate(v); }}>
      <input type="hidden" autoComplete="username" value={user!.email} readOnly />
      {field('current_password', 'Current password', 'current-password')}
      {field('new_password', 'New password', 'new-password', 'At least 10 characters, with letters and numbers.')}
      {field('again', 'New password again', 'new-password')}
      {differ && <p role="alert" className="text-danger">The two new passwords are different.</p>}
      <Problem error={save.error} />
      <Button type="submit" kind="primary" busy={save.isPending}>Change password</Button>
    </form>
  );
}

export function ChangePassword() {
  const { signOut } = useAuth();
  return (
    <main className="mx-auto max-w-lg px-6 py-16"><h1 className="mb-1 text-2xl font-bold text-navy">Choose your own password</h1><p className="mb-6 text-soft">You signed in with a temporary password. Replace it to continue.</p><PasswordForm /><Button kind="quiet" className="mt-4 -ml-4" onClick={signOut}>Sign out</Button></main>
  );
}
