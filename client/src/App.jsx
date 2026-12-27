import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { AuthProvider } from './context/AuthProvider.jsx';
import { AppShell } from './layouts/AppShell.jsx';
import { RequireAuth, RequireRole } from './layouts/RequireAuth.jsx';
import { ActivityPage } from './pages/activity/ActivityPage.jsx';
import { CampaignsPage } from './pages/campaigns/CampaignsPage.jsx';
import { IntegrationsPage } from './pages/integrations/IntegrationsPage.jsx';
import { LoginPage } from './pages/login/LoginPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { NotificationsPage } from './pages/notifications/NotificationsPage.jsx';
import { SettingsPage } from './pages/settings/SettingsPage.jsx';
import { SourcesPage } from './pages/sources/SourcesPage.jsx';
import { SystemStatusPage } from './pages/SystemStatusPage.jsx';
import { TeamPage } from './pages/team/TeamPage.jsx';

/** The chart library is big, so the browser downloads it only for pages with charts. */
function lazyPage(load, name) {
  const Page = lazy(async () => ({ default: (await load())[name] }));
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  );
}

const overview = lazyPage(
  () => import('./pages/overview/OverviewPage.jsx'),
  'OverviewPage',
);
const campaignDetails = lazyPage(
  () => import('./pages/details/CampaignDetailsPage.jsx'),
  'CampaignDetailsPage',
);
const analytics = lazyPage(
  () => import('./pages/analytics/AnalyticsPage.jsx'),
  'AnalyticsPage',
);
const member = lazyPage(() => import('./pages/team/MemberPage.jsx'), 'MemberPage');
const reports = lazyPage(() => import('./pages/reports/ReportsPage.jsx'), 'ReportsPage');

export function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route index element={overview} />
            <Route path="campaigns" element={<CampaignsPage />} />
            <Route path="campaigns/:campaignId" element={campaignDetails} />
            <Route path="analytics" element={analytics} />
            <Route path="reports" element={reports} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="system" element={<SystemStatusPage />} />
            {/* The same pages have adminOnly in constants/navigation.js */}
            <Route element={<RequireRole role="admin" />}>
              <Route path="traffic-sources" element={<SourcesPage />} />
              <Route path="integrations" element={<IntegrationsPage />} />
              <Route path="team" element={<TeamPage />} />
              <Route path="team/:userId" element={member} />
              <Route path="activity-logs" element={<ActivityPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  );
}
