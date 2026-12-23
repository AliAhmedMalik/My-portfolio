import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Demo, RiskBadge } from '../components/domain';
import { InsightList } from '../components/InsightList';
import { Prediction, RiskFactors } from '../components/Scorecard';
import { Button, Card, Empty, Load, Modal, Page, Problem, Table, Tabs, useToast } from '../components/ui';
import { api, useGet, useSend, type Row } from '../lib/api';
import { useAuth } from '../lib/auth';

export default function Insights() {
  const { can } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'findings';
  const [status, setStatus] = useState('new');
  const [open, setOpen] = useState<Row | null>(null);
  const findings = useGet<Row[]>(tab === 'findings' ? `/insights?status=${status}` : null);
  const overview = useGet('/insights/overview');
  const scoring = useGet<Row[]>(tab === 'scoring' ? '/insights/scoring-consistency' : null);
  const write = useSend((id: number) => api('POST', `/insights/narrative/${id}`), () => { toast('Summary added to findings'); setOpen(null); });
  const check = overview.data?.prediction_check;
  return (
    <Page title="Insights" about="Statistical findings that explain themselves. A person decides what to do: the system never blacklists, excludes, sanctions or awards.">
      {overview.data && !overview.data.ai_connected && <p className="rounded-md border border-line bg-white px-4 py-3">The AI writing service is <b>not connected</b>. Everything on this page is statistical analysis done inside this system.</p>}
      <Tabs value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} tabs={[['findings', 'Findings'], ['risk', 'Supplier risk'], ...(can('consistency.view') ? [['scoring', 'Scoring consistency'] as [string, string]] : [])]} />
      {tab === 'findings' && <><label className="flex items-center gap-3 font-medium">Show<select className="field w-auto!" value={status} onChange={(e) => setStatus(e.target.value)}><option value="new">Needs review</option><option value="accepted">Reviewed</option><option value="dismissed">Dismissed</option><option value="">All findings</option></select></label><Load of={findings}>{(rows) => <InsightList items={rows} empty="No findings here" />}</Load></>}
      {tab === 'risk' && <>
        <Card flush><Load of={overview}>{(o) => <Table caption="Supplier risk" rowKey="supplier_id" rows={o.items} empty={<Empty title="No suppliers yet" />} columns={[
          { key: 'supplier', label: 'Supplier', render: (r) => <span className="flex items-center gap-2"><Link className="font-semibold text-royal hover:underline" to={`/suppliers/${r.supplier_id}`}>{r.supplier}</Link><Demo show={r.is_demo} /></span> }, { key: 'level', label: 'Risk level', render: (r) => <RiskBadge level={r.risk.level} /> }, { key: 'score', label: 'Risk points', right: true, render: (r) => r.risk.level === 'not_rated' ? '–' : r.risk.score },
          { key: 'top', label: 'Largest factor', render: (r) => { const f = [...r.risk.factors].sort((a: Row, b: Row) => b.points - a.points)[0]; return f?.points > 0 && r.risk.level !== 'not_rated' ? f.label : <span className="text-soft">None</span>; } }, { key: 'prediction', label: 'Chance next delivery is late', right: true, render: (r) => r.prediction?.probability != null ? `${r.prediction.probability}%` : 'Not enough data' }, { key: 'x', label: '', right: true, render: (r) => <Button small onClick={() => setOpen(r)}>Explain</Button> }]} />}</Load></Card>
        {check && <Card title="How good are the late-delivery estimates?">{check.available ? <p className="max-w-[80ch]">Checked against {check.predictions} past deliveries, using only what was known before each one. The average squared error was {check.model_error}, compared with {check.baseline_error} for simply using the overall late rate: {check.improvement > 0 ? `${check.improvement}% better` : 'no better'}. {check.improvement < 5 && <b>This is a small gain or none, so treat the estimates as a weak signal.</b>}</p> : <p className="text-soft">There are not enough past deliveries to check the estimates.</p>}</Card>}
      </>}
      {tab === 'scoring' && <><p className="max-w-[80ch] text-soft">Compares each evaluator’s ratings with what the records suggest. A pattern is a reason to read the comments and evidence. It is not proof of bias.</p><Load of={scoring}>{(rows) => <InsightList items={rows} empty="No unusual scoring pattern found" />}</Load></>}
      {open && <Modal wide title={open.supplier} onClose={() => setOpen(null)}><div className="space-y-6"><RiskFactors risk={open.risk} /><Prediction prediction={open.prediction} /><Problem error={write.error} />{overview.data.ai_connected && can('insights.review') && <Button busy={write.isPending} onClick={() => write.mutate(open.supplier_id)}>Write a summary with AI</Button>}</div></Modal>}
    </Page>
  );
}
