import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider } from './app/AppContext';
import { MainLayout } from './layouts/MainLayout';
import { LandingPage } from './pages/LandingPage';
import { analyticsClient } from './services/analyticsClient';

const MeasurePage = lazy(() =>
  import('./pages/MeasurePage').then((m) => ({ default: m.MeasurePage })),
);
const ToolsPage = lazy(() => import('./pages/ToolsPage').then((m) => ({ default: m.ToolsPage })));
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const PrivacyPage = lazy(() =>
  import('./pages/TransparencyPages').then((m) => ({ default: m.PrivacyPage })),
);
const TermsPage = lazy(() =>
  import('./pages/TransparencyPages').then((m) => ({ default: m.TermsPage })),
);
const AboutPage = lazy(() =>
  import('./pages/TransparencyPages').then((m) => ({ default: m.AboutPage })),
);
const CompatibilityPage = lazy(() =>
  import('./pages/TransparencyPages').then((m) => ({ default: m.CompatibilityPage })),
);
const HelpFeedbackPage = lazy(() =>
  import('./pages/TransparencyPages').then((m) => ({ default: m.HelpFeedbackPage })),
);

const RouteTracker: React.FC = () => {
  const location = useLocation();
  useEffect(() => {
    if (!location.pathname.startsWith('/admin')) {
      void analyticsClient.track('page_view', { path: location.pathname });
    }
  }, [location.pathname]);
  return null;
};

const PageLoader: React.FC = () => (
  <div className="py-16 text-center text-xs text-slate-500">Loading workspace…</div>
);

export const App: React.FC = () => {
  useEffect(() => {
    const stop = analyticsClient.startLifecycleTracking();
    return () => stop();
  }, []);

  return (
    <AppProvider>
      <BrowserRouter>
        <RouteTracker />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/measure" element={<MeasurePage />} />
              <Route path="/tools" element={<ToolsPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/compatibility" element={<CompatibilityPage />} />
              <Route path="/help" element={<HelpFeedbackPage />} />
              <Route path="/admin" element={<AdminPage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
