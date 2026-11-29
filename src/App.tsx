import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Spinner } from './components/ui';
import { I18nProvider, useI18n } from './i18n';
import { MetaProvider } from './lib/meta';
import { SessionProvider } from './lib/session';
import Gateway from './pages/Gateway';
import Landing from './pages/Landing';
import ReportIssue from './pages/resident/ReportIssue';
import ResidentHome from './pages/resident/ResidentHome';
import { ResidentLayout } from './pages/resident/ResidentLayout';
import TrackReport from './pages/resident/TrackReport';

// Department screens are only needed by staff, so they load as separate chunks.
const DepartmentLogin = lazy(() => import('./pages/department/DepartmentLogin'));
const DepartmentLayout = lazy(() => import('./pages/department/DepartmentLayout'));
const DepartmentOverview = lazy(() => import('./pages/department/DepartmentOverview'));
const DepartmentQueue = lazy(() => import('./pages/department/DepartmentQueue'));
const DepartmentMapView = lazy(() => import('./pages/department/DepartmentMapView'));
const DepartmentAdvisories = lazy(() => import('./pages/department/DepartmentAdvisories'));
const DepartmentStaff = lazy(() => import('./pages/department/DepartmentStaff'));

function Loading() {
  const { t } = useI18n();
  return <Spinner label={t('common.loading')} />;
}

/** Scroll to top only when switching page paths (never when toggling query filters or drawers). */
function ScrollManager() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <I18nProvider>
      <ErrorBoundary>
        <MetaProvider>
          <SessionProvider>
            <BrowserRouter>
              <ScrollManager />
              <Suspense fallback={<Loading />}>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/portal" element={<Gateway />} />
                  <Route path="/resident" element={<ResidentLayout />}>
                    <Route index element={<ResidentHome />} />
                    <Route path="report" element={<ReportIssue />} />
                    <Route path="track/:ticket?" element={<TrackReport />} />
                  </Route>
                  <Route path="/department/login" element={<DepartmentLogin />} />
                  <Route path="/department" element={<DepartmentLayout />}>
                    <Route index element={<DepartmentOverview />} />
                    <Route path="queue" element={<DepartmentQueue />} />
                    <Route path="map" element={<DepartmentMapView />} />
                    <Route path="advisories" element={<DepartmentAdvisories />} />
                    <Route path="staff" element={<DepartmentStaff />} />
                  </Route>
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </SessionProvider>
        </MetaProvider>
      </ErrorBoundary>
    </I18nProvider>
  );
}
