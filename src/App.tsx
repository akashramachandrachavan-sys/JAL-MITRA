import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Spinner } from './components/ui';
import { I18nProvider, useI18n } from './i18n';
import { MetaProvider } from './lib/meta';
import { SessionProvider } from './lib/session';
import Gateway from './pages/Gateway';
import DistrictStatus from './pages/resident/DistrictStatus';
import HowItWorks from './pages/resident/HowItWorks';
import ReportIssue from './pages/resident/ReportIssue';
import ResidentHome from './pages/resident/ResidentHome';
import { ResidentLayout } from './pages/resident/ResidentLayout';
import TrackReport from './pages/resident/TrackReport';

// Department screens load as separate chunks only when switching to Department Portal.
const DepartmentLogin = lazy(() => import('./pages/department/DepartmentLogin'));
const DepartmentLayout = lazy(() => import('./pages/department/DepartmentLayout'));
const DepartmentOverview = lazy(() => import('./pages/department/DepartmentOverview'));
const DepartmentQueue = lazy(() => import('./pages/department/DepartmentQueue'));
const DepartmentMapView = lazy(() => import('./pages/department/DepartmentMapView'));
const DepartmentStaff = lazy(() => import('./pages/department/DepartmentStaff'));

function Loading() {
  const { t } = useI18n();
  return <Spinner label={t('common.loading')} />;
}

/** Preserve query parameters when redirecting legacy `/resident/*` URLs to root Resident Portal. */
function LegacyResidentRedirect({ to }: { to: string }) {
  const { search } = useLocation();
  const { ticket } = useParams();
  const path = ticket ? `${to}/${ticket}` : to;
  return <Navigate to={`${path}${search}`} replace />;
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
                  {/* Main Portal: Resident Portal directly at `/` */}
                  <Route path="/" element={<ResidentLayout />}>
                    <Route index element={<ResidentHome />} />
                    <Route path="report" element={<ReportIssue />} />
                    <Route path="track/:ticket?" element={<TrackReport />} />
                    <Route path="status" element={<DistrictStatus />} />
                    <Route path="help" element={<HowItWorks />} />
                  </Route>

                  {/* Legacy /resident/* bookmarks redirect cleanly to root Resident Portal */}
                  <Route path="/resident" element={<LegacyResidentRedirect to="/" />} />
                  <Route path="/resident/report" element={<LegacyResidentRedirect to="/report" />} />
                  <Route path="/resident/track/:ticket?" element={<LegacyResidentRedirect to="/track" />} />

                  {/* Optional Role Switcher Gateway */}
                  <Route path="/portal" element={<Gateway />} />

                  {/* Department Portal (with dedicated Field Workers section) */}
                  <Route path="/department/login" element={<DepartmentLogin />} />
                  <Route path="/department" element={<DepartmentLayout />}>
                    <Route index element={<DepartmentOverview />} />
                    <Route path="queue" element={<DepartmentQueue />} />
                    <Route path="map" element={<DepartmentMapView />} />
                    <Route path="staff" element={<DepartmentStaff />} />
                    <Route path="field-workers" element={<DepartmentStaff />} />
                    <Route path="advisories" element={<Navigate to="/department" replace />} />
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
