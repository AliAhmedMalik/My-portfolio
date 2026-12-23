import { AlertTriangle, Bell, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useList } from '../components/ListTools';
import { Button, Card, cx, Empty, Load, Page, Pager } from '../components/ui';
import { api, useGet, useSend, type Row } from '../lib/api';
import { dateTime } from '../lib/format';

export default function Notifications() {
  const list = useList([]);
  const navigate = useNavigate();
  const data = useGet(`/notifications?page=${list.page}&size=20`, true);
  const read = useSend((id: number | null) => api('POST', `/notifications/read${id ? `?id=${id}` : ''}`));
  return (
    <Page title="Notifications" actions={!!data.data?.unread && <Button busy={read.isPending} onClick={() => read.mutate(null)}>Mark all as read</Button>}>
      <Card flush><Load of={data}>{(d) => d.items.length ? <><ul className="divide-y divide-line">{d.items.map((n: Row) => { const Icon = n.severity === 'high' || n.severity === 'moderate' ? AlertTriangle : n.read_at ? Info : Bell; return (
        <li key={n.id}><button type="button" onClick={() => { if (!n.read_at) read.mutate(n.id); if (n.link) navigate(n.link); }} className={cx('flex w-full gap-3 px-5 py-3.5 text-left hover:bg-page', !n.read_at && 'bg-royal-tint/50')}><Icon size={19} aria-hidden className={cx('mt-0.5 shrink-0', n.severity === 'high' ? 'text-danger' : n.severity === 'moderate' ? 'text-amber' : 'text-royal')} />
          <span className="min-w-0 flex-1"><span className={cx('block', n.read_at ? '' : 'font-semibold')}>{n.title}{!n.read_at && <span className="sr-only"> (unread)</span>}</span><span className="block text-sm text-soft">{n.body}</span></span><span className="text-sm whitespace-nowrap text-soft">{dateTime(n.created_at)}</span></button></li>); })}</ul><Pager page={list.page} size={20} total={d.total} go={list.go} /></>
        : <Empty title="No notifications">Deadlines, late deliveries and evaluation updates appear here.</Empty>}</Load></Card>
    </Page>
  );
}
