import { lazy, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { Empty, Loading, Page } from './components/ui';
import { useAuth } from './lib/auth';
import { ChangePassword, Login } from './pages/Access';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Suppliers = lazy(() => import('./pages/Suppliers'));
const Supplier = lazy(() => import('./pages/Supplier'));
const Contracts = lazy(() => import('./pages/Contracts'));
const Contract = lazy(() => import('./pages/Contract'));
const Evaluations = lazy(() => import('./pages/Evaluations'));
const Evaluation = lazy(() => import('./pages/Evaluation'));
const FollowUp = lazy(() => import('./pages/FollowUp'));
const Ranking = lazy(() => import('./pages/Ranking'));
const Value = lazy(() => import('./pages/Value'));
const Insights = lazy(() => import('./pages/Insights'));
const Reports = lazy(() => import('./pages/Reports'));
const Audit = lazy(() => import('./pages/Audit'));
const Users = lazy(() => import('./pages/Users'));
const Settings = lazy(() => import('./pages/Settings'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Account = lazy(() => import('./pages/Account'));
const Portal = lazy(() => import('./pages/Portal'));
const PortalEvaluation = lazy(() => import('./pages/PortalEvaluation'));

function Need({ to, children }: { to: string; children: ReactNode }) {
  const { can } = useAuth();
  return can(to) ? children : <Page title="No access"><Empty title="Your role does not allow this page">Ask a system administrator if you need it. <Link className="font-semibold text-royal underline" to="/">Go to the start page</Link></Empty></Page>;
}
const page = (path: string, permission: string, element: ReactNode) => <Route key={path} path={path} element={<Need to={permission}>{element}</Need>} />;

export default function App() {
  const { user, ready, can } = useAuth();
  if (!ready) return <Loading rows={6} />;
  if (!user) return <Login />;
  if (user.must_change_password) return <ChangePassword />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={can('analytics.view') ? <Dashboard /> : can('portal.access') ? <Navigate to="/portal" replace /> : <Navigate to="/notifications" replace />} />
        {page('/suppliers', 'suppliers.view', <Suppliers />)}
        {page('/suppliers/:id', 'suppliers.view', <Supplier />)}
        {page('/contracts', 'contracts.view', <Contracts />)}
        {page('/contracts/:id', 'contracts.view', <Contract />)}
        {page('/evaluations', 'evaluations.view', <Evaluations />)}
        {page('/evaluations/:id', 'evaluations.view', <Evaluation />)}
        {page('/follow-up', 'evaluations.view', <FollowUp />)}
        {page('/ranking', 'analytics.view', <Ranking />)}
        {page('/value-for-money', 'analytics.view', <Value />)}
        {page('/insights', 'insights.view', <Insights />)}
        {page('/reports', 'reports.generate', <Reports />)}
        {page('/audit', 'audit.view', <Audit />)}
        {page('/users', 'users.manage', <Users />)}
        {page('/settings', 'settings.manage', <Settings />)}
        {page('/portal', 'portal.access', <Portal />)}
        {page('/portal/evaluations/:id', 'portal.access', <PortalEvaluation />)}
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/account" element={<Account />} />
        <Route path="*" element={<Page title="Page not found"><Empty title="There is no page at this address"><Link className="font-semibold text-royal underline" to="/">Go to the start page</Link></Empty></Page>} />
      </Route>
    </Routes>
  );
}
