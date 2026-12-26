import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { NAVIGATION } from './constants/navigation.js';
import { AppShell } from './layouts/AppShell.jsx';
import { CampaignsPage } from './pages/campaigns/CampaignsPage.jsx';
import { LoginPage } from './pages/login/LoginPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { PlannedPage } from './pages/PlannedPage.jsx';
import { SystemStatusPage } from './pages/SystemStatusPage.jsx';

// The chart library is big, so the browser downloads it only for this page.
const OverviewPage = lazy(async () => {
  const module = await import('./pages/overview/OverviewPage.jsx');
  return { default: module.OverviewPage };
});

const plannedPages = NAVIGATION.flatMap((group) => group.items).filter(
  (item) => item.plannedPhase,
);

export function App() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      {/* Pages open without login until Phase 4 adds real sessions. */}
      <Route element={<AppShell />}>
        <Route
          index
          element={
            <Suspense fallback={null}>
              <OverviewPage />
            </Suspense>
          }
        />
        <Route path="campaigns" element={<CampaignsPage />} />
        <Route path="system" element={<SystemStatusPage />} />
        {plannedPages.map(({ path, number, label, plannedPhase }) => (
          <Route
            key={path}
            path={path}
            element={<PlannedPage number={number} label={label} phase={plannedPhase} />}
          />
        ))}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
