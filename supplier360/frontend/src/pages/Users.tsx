import { Copy, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Demo } from '../components/domain';
import { FormModal, type Field } from '../components/FormModal';
import { ListTools, useList } from '../components/ListTools';
import { Badge, Button, Card, Empty, Load, Modal, Page, Problem, Table, Tabs, useToast } from '../components/ui';
import { api, query, useGet, useSend, type Row } from '../lib/api';
import { useAuth } from '../lib/auth';
import { dateTime } from '../lib/format';

export default function Users() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'users';
  const roles = useGet('/roles');
  return (
    <Page title="Users" about="Accounts, and what each role may do.">
      <Tabs value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} tabs={[['users', 'Accounts'], ['roles', 'Roles and permissions']]} />
      <Load of={roles}>{(r) => (tab === 'users' ? <Accounts roles={r.roles} /> : <Roles key={JSON.stringify(r.roles.map((x: Row) => x.permissions))} data={r} />)}</Load>
    </Page>
  );
}

function Accounts({ roles }: { roles: Row[] }) {
  const { user } = useAuth();
  const toast = useToast();
  const list = useList(['role']);
  const users = useGet<Row[]>(`/users${query({ q: list.values.q, role: list.values.role })}`, true);
  const entities = useGet<Row[]>('/entities').data ?? [];
  const suppliers = useGet('/suppliers?size=200').data?.items ?? [];
  const [form, setForm] = useState<Row | 'new' | null>(null);
  const [password, setPassword] = useState<{ email: string; value: string } | null>(null);
  const reset = useSend((u: Row) => api('POST', `/users/${u.id}/reset-password`).then((r) => ({ email: u.email, value: r.temporary_password })), setPassword);
  const active = useSend((u: Row) => api('PATCH', `/users/${u.id}`, { is_active: !u.is_active }), (u) => toast(u.is_active ? 'Account activated' : 'Account deactivated'));
  const u = form && form !== 'new' ? form : {};
  const fields: Field[] = [{ name: 'full_name', label: 'Full name', value: u.full_name, full: true }, ...(form === 'new' ? [{ name: 'email', label: 'Email', type: 'email', full: true } as Field] : []),
    { name: 'role', label: 'Role', type: 'select', value: u.role, options: roles.map((r) => [r.code, r.name]), full: true, hint: 'Give each person only the role they need.' },
    { name: 'entity_id', label: 'Institution', type: 'select', value: u.entity_id, optional: true, full: true, options: entities.map((e) => [e.id, e.name]), hint: 'Leave empty for access to all institutions.', show: (v) => v.role !== 'supplier' },
    { name: 'supplier_id', label: 'Supplier', type: 'select', value: u.supplier_id, full: true, options: suppliers.map((s: Row) => [s.id, s.name]), show: (v) => v.role === 'supplier' }];
  return (
    <>
      <Problem error={reset.error ?? active.error} />
      <Card flush title="Accounts" actions={<Button kind="primary" onClick={() => setForm('new')}><Plus size={17} aria-hidden />Create account</Button>}><ListTools list={list} placeholder="Search by name or email" selects={[['role', 'Role', roles.map((r) => [r.code, r.name])]]} />
        <Load of={users}>{(rows) => <Table caption="Accounts" rows={rows} empty={<Empty title="No account matches" />} columns={[{ key: 'full_name', label: 'Name', render: (x) => <div><span className="flex items-center gap-2 font-semibold">{x.full_name}<Demo show={x.is_demo} /></span><span className="text-soft">{x.email}</span></div> }, { key: 'role_name', label: 'Role' }, { key: 'entity', label: 'Institution or supplier', render: (x) => x.supplier ?? x.entity ?? 'All institutions' }, { key: 'last_login_at', label: 'Last sign-in', render: (x) => dateTime(x.last_login_at) }, { key: 'is_active', label: 'Status', render: (x) => !x.is_active ? <Badge>Inactive</Badge> : x.locked_until && new Date(x.locked_until) > new Date() ? <Badge tone="red">Locked</Badge> : <Badge tone="green">Active</Badge> },
          { key: 'x', label: '', right: true, render: (x) => <span className="flex justify-end gap-2"><Button small onClick={() => setForm(x)}>Edit</Button>{x.id !== user!.id && <><Button small busy={reset.isPending && reset.variables?.id === x.id} onClick={() => reset.mutate(x)}>Reset password</Button><Button small kind={x.is_active ? 'danger' : 'plain'} busy={active.isPending && active.variables?.id === x.id} onClick={() => active.mutate(x)}>{x.is_active ? 'Deactivate' : 'Activate'}</Button></>}</span> }]} />}</Load></Card>
      {form && <FormModal title={form === 'new' ? 'Create an account' : 'Edit account'} action={form === 'new' ? 'Create account' : 'Save changes'} done={form === 'new' ? 'Account created' : 'Account saved'} onClose={() => setForm(null)} fields={fields} onDone={(r) => { if (r?.temporary_password) setPassword({ email: r.email, value: r.temporary_password }); }}
        send={(v) => { const b = { ...v, entity_id: v.role === 'supplier' ? null : v.entity_id, supplier_id: v.role === 'supplier' ? v.supplier_id : null }; return form === 'new' ? api('POST', '/users', b) : api('PATCH', `/users/${u.id}`, b); }} />}
      {password && <Modal title="Temporary password" about={`Give this to ${password.email} in person or by phone. It is shown only once, and they must change it when they sign in.`} onClose={() => setPassword(null)}><p className="flex items-center justify-between gap-3 rounded-md border border-line bg-page px-4 py-3"><code className="text-lg font-bold break-all">{password.value}</code><Button small onClick={() => navigator.clipboard.writeText(password.value).then(() => toast('Copied'), () => toast('Copy failed. Select the text instead.'))}><Copy size={15} aria-hidden />Copy</Button></p></Modal>}
    </>
  );
}

function Roles({ data }: { data: Row }) {
  const toast = useToast();
  const start = Object.fromEntries(data.roles.map((r: Row) => [r.code, r.permissions as string[]]));
  const [sets, setSets] = useState<Record<string, string[]>>(start);
  const changed = data.roles.filter((r: Row) => JSON.stringify([...sets[r.code]].sort()) !== JSON.stringify([...start[r.code]].sort()));
  useEffect(() => setSets(start), [data]); // eslint-disable-line
  const save = useSend(async () => { for (const r of changed) await api('PUT', `/roles/${r.code}/permissions`, { permissions: sets[r.code] }); }, () => toast('Permissions saved'));
  return (
    <Card title="Roles and permissions" about="Changes apply at once to everyone with the role." flush actions={<Button kind="primary" disabled={!changed.length} busy={save.isPending} onClick={() => save.mutate(undefined)}>Save permissions</Button>}>
      <div className="px-5"><Problem error={save.error} /></div>
      <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Permission matrix"><table className="w-full text-sm"><thead><tr className="border-y border-line bg-page text-soft"><th className="px-4 py-2.5 text-left">Permission</th>{data.roles.map((r: Row) => <th key={r.code} className="min-w-28 px-3 py-2.5">{r.name}</th>)}</tr></thead>
        <tbody>{data.permissions.map((p: Row) => <tr key={p.code} className="border-b border-line last:border-0"><th className="min-w-72 px-4 py-2 text-left font-normal">{p.description}</th>{data.roles.map((r: Row) => <td key={r.code} className="text-center"><input type="checkbox" className="size-4 accent-royal" aria-label={`${r.name}: ${p.description}`} checked={sets[r.code].includes(p.code)} onChange={(e) => setSets({ ...sets, [r.code]: e.target.checked ? [...sets[r.code], p.code] : sets[r.code].filter((x) => x !== p.code) })} /></td>)}</tr>)}</tbody></table></div>
    </Card>
  );
}
