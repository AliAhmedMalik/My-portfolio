import { Link } from 'react-router-dom';
import { CostScatter } from '../components/charts';
import { Demo } from '../components/domain';
import { FilterBar, useFilters } from '../components/FilterBar';
import { Card, Empty, Facts, Load, Page, Table } from '../components/ui';
import { useGet } from '../lib/api';
import { money, percent, score, shortMoney } from '../lib/format';

export default function Value() {
  const filters = useFilters(['entity_id', 'supplier_id', 'category', 'financial_year', 'date_from', 'date_to']);
  const data = useGet(`/value-for-money${filters.search}`, true);
  return (
    <Page title="Value for money" about="Separate indicators of cost, time, quality and compliance. They are never merged into one score.">
      <FilterBar filters={filters} />
      <Load of={data} rows={8}>{(d) => { const s = d.summary; return <>
        <p className="rounded-md bg-royal-tint px-4 py-3 text-royal-dark">{d.note}</p>
        <div className="grid gap-5 md:grid-cols-2"><Card title="Cost"><Facts items={[['Contracts', s.contracts], ['Contract value', shortMoney(s.contract_value)], ['Growth over original value', percent(s.cost_growth)], ['Cost of delays', money(s.delay_cost)], ['Cost of rework and replacement', money(s.rework_cost)], ['Added cost, share of value', s.additional_cost_rate == null ? 'No data' : `${s.additional_cost_rate}%`]]} /></Card>
          <Card title="Time, quality and compliance"><Facts items={[['Delivered on time', percent(s.on_time_rate)], ['Completed on schedule', `${s.completed_on_schedule} of ${s.completed} finished`], ['Inspections passed', percent(s.quality_rate)], ['Defective quantity', percent(s.defect_rate)], ['Rejected quantity', percent(s.rejection_rate)], ['Compliance', percent(s.compliance_rate)]]} /></Card></div>
        <CostScatter rows={d.contracts} />
        <Card title="Contracts" flush><Table caption="Value for money by contract" rowKey="contract_id" rows={d.contracts} empty={<Empty title="No contracts for these filters" />} columns={[{ key: 'reference', label: 'Contract', render: (c) => <div className="min-w-48"><span className="flex items-center gap-2"><Link className="font-semibold text-royal hover:underline" to={`/contracts/${c.contract_id}`}>{c.reference}</Link><Demo show={c.is_demo} /></span><span className="text-soft">{c.supplier}</span></div> },
          { key: 'amount', label: 'Value', right: true, render: (c) => shortMoney(c.amount) }, { key: 'cost_growth', label: 'Value growth', right: true, render: (c) => percent(c.cost_growth) }, { key: 'additional_cost', label: 'Added cost', right: true, render: (c) => money(c.additional_cost) }, { key: 'schedule_slip_days', label: 'End date moved', right: true, render: (c) => `${c.schedule_slip_days} days` }, { key: 'on_time_rate', label: 'On time', right: true, render: (c) => percent(c.on_time_rate) }, { key: 'defect_rate', label: 'Defective', right: true, render: (c) => percent(c.defect_rate) }, { key: 'compliance', label: 'Compliance score', right: true, render: (c) => score(c.compliance) }, { key: 'overall', label: 'Supplier score', right: true, render: (c) => score(c.overall) }]} /></Card>
      </>; }}</Load>
    </Page>
  );
}
