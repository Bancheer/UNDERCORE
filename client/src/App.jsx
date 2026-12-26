import { Route, Routes } from 'react-router';
import { BaseLayout } from './layouts/BaseLayout.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { SystemStatusPage } from './pages/SystemStatusPage.jsx';

export function App() {
  return (
    <Routes>
      <Route element={<BaseLayout />}>
        <Route index element={<SystemStatusPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
