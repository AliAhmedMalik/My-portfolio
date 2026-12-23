import { AlertTriangle, CalendarClock } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Row } from '../lib/api';
import { date, money } from '../lib/format';
import { Demo, Status } from './domain';
import { Badge, Empty, Table } from './ui';

export const Flag = ({ value }: { value: string | null }) => value === 'overdue' ? <Badge tone="red"><AlertTriangle size={13} aria-hidden />Overdue</Badge> : value ? <Badge tone="amber"><CalendarClock size={13} aria-hidden />Ending soon</Badge> : null;
export const ContractTable = ({ rows, filtered }: { rows: Row[]; filtered?: boolean }) => (
  <Table caption="Contracts" rows={rows} empty={<Empty title={filtered ? 'No contract matches' : 'No contracts yet'}>{filtered && 'Change the search or filters.'}</Empty>} columns={[
    { key: 'reference', label: 'Contract', render: (c) => <div className="min-w-52"><span className="flex flex-wrap items-center gap-2"><Link to={`/contracts/${c.id}`} className="font-semibold text-royal hover:underline">{c.reference}</Link><Demo show={c.is_demo} /></span><span className="text-soft">{c.title}</span></div> },
    { key: 'supplier', label: 'Supplier', render: (c) => <Link className="hover:underline" to={`/suppliers/${c.supplier_id}`}>{c.supplier}</Link> }, { key: 'entity', label: 'Institution' }, { key: 'amount', label: 'Value', right: true, render: (c) => money(c.amount) },
    { key: 'expected_end_date', label: 'Expected end', render: (c) => <span className="whitespace-nowrap">{date(c.expected_end_date)}</span> }, { key: 'status', label: 'Status', render: (c) => <span className="flex flex-wrap gap-1.5"><Status value={c.status} /><Flag value={c.flag} /></span> }]} />
);
