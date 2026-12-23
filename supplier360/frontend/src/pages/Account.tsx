import { Card, Facts, Page, Problem, useToast } from '../components/ui';
import { LanguagePicker } from '../components/Layout';
import { api, useSend } from '../lib/api';
import { useAuth, type User } from '../lib/auth';
import { PasswordForm } from './Access';

export default function Account() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const save = useSend((on: boolean) => api<User>('PATCH', '/auth/me', { email_notifications: on }), (u) => { setUser(u); toast('Preference saved'); });
  return (
    <Page title="Account">
      <Card title="Your details"><Facts items={[['Name', user!.full_name], ['Email', user!.email], ['Role', user!.role_name], [user!.supplier ? 'Supplier' : 'Institution', user!.supplier?.name ?? user!.entity?.name ?? 'All institutions']]} /></Card>
      <Card title="Preferences"><div className="space-y-4"><div className="flex items-center gap-3"><span className="font-medium">Language</span><LanguagePicker /></div>
        <label className="flex items-center gap-2.5 font-medium"><input type="checkbox" className="size-4 accent-royal" checked={user!.email_notifications} disabled={save.isPending} onChange={(e) => save.mutate(e.target.checked)} />Send me notifications by email</label>
        <p className="text-sm text-soft">Emails are sent only when an administrator has switched them on and connected a mail server.</p><Problem error={save.error} /></div></Card>
      <Card title="Password"><PasswordForm /></Card>
    </Page>
  );
}
