import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { ClerkProvider, useAuth, useUser } from '@clerk/clerk-react'
import './index.css'
const App = lazy(() => import('./App'))
import {ThemeProvider} from './context/ThemeContext';
import ThemeRouteSync from './components/ThemeRouteSync';
import ErrorBoundary, { RouteErrorBoundary } from './components/ErrorBoundary';
const LoginPage = lazy(() => import('./pages/LoginPage'))
const BookingFlow = lazy(() => import('./pages/BookingFlow'))
const SignUpPage = lazy(() => import('./pages/SignUpPage'))
import ProtectedRoute from './components/ProtectedRoute';
const TrackingPage = lazy(() => import('./pages/TrackingPage'))
const SharedTrip = lazy(() => import('./pages/SharedTrip'))
const ManageAccount = lazy(() => import('./pages/ManageAccount'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const SafetyPage = lazy(() => import('./pages/SafetyPage'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const ResponsibilityCase = lazy(() => import('./pages/ResponsibilityCase'))
const HelpPage = lazy(() => import('./pages/HelpPage'))
const Outstation = lazy(() => import('./pages/Outstation'))
import RideCancelledToast from './components/ui/RideCancelledToast';
import RefreshNotice from './components/ui/RefreshNotice';
const DevPreview = import.meta.env.DEV ? lazy(() => import('./pages/DevPreview')) : null
import PageMeta from './components/PageMeta';
import NotFound from './pages/NotFound';
const OpenDriverApp = lazy(() => import('./pages/OpenDriverApp'))
const CaptainAccountDeletion = lazy(() => import('./pages/CaptainAccountDeletion'))
const LegalPage = lazy(() => import('./pages/LegalPage'))
import { legalPaths } from './constants/legal';
import LoadingScreen, { LoadingOverlay } from './components/LoadingScreen';
import './i18n';
import { initCustomScrollbars } from './lib/customScrollbars';

// One custom scrollbar for every scrolling area, on every device.
initCustomScrollbars();

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

if (!PUBLISHABLE_KEY) {
  throw new Error('Missing Clerk Publishable Key')
}

// Keep the application behind the existing branded loading screen until Clerk
// has restored both the session and its user. Without this gate, auth-dependent
// UI mounts with an indeterminate session, briefly paints the signed-out state,
// and then swaps to the signed-in navbar once Clerk finishes loading.
function AuthLoadingGate({ children }) {
  const { isLoaded: authLoaded } = useAuth();
  const { isLoaded: userLoaded } = useUser();

  // /dev is an existing local preview harness for auth-gated and isolated UI.
  // Let it render even when Clerk cannot restore a session in a local/headless
  // browser. This branch is compiled only for Vite dev mode.
  const isDevPreview = import.meta.env.DEV && window.location.pathname.startsWith('/dev');
  if (isDevPreview) return <>{children}</>;

  if (!authLoaded || !userLoaded) return <LoadingScreen />;

  return <>{children}</>;
}

// Pathless layout route: PageMeta renders every page through an <Outlet/> and
// sets that route's title/description from constants/pageMeta.js.
const router = createBrowserRouter([{
  element: <><ThemeRouteSync /><PageMeta /></>,
  // A data router swallows throws from its own routes and renders React
  // Router's built-in "Unexpected Application Error!" page, which never reaches
  // the <ErrorBoundary> below. Since every page is inside the router, this is
  // the boundary that actually fires.
  errorElement: <RouteErrorBoundary />,
  children: [
  {
    path: "/",
    element: <App />,
  },
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/signup",
    element: <SignUpPage />,
  },
  {
    path: "/book",
    // Route entry stays public, like the former home-page form: a rider can
    // complete their route before we ask them to sign in. OnBoarding checks the
    // account at the moment it advances to prices and sends unauthenticated
    // riders through the existing login flow.
    element: <BookingFlow />,
  },
  {
    // The id in the URL is what makes a ride reachable from a link, from ride
    // history, or after a reload — the store's bookingId is not persisted, so it
    // is gone by the time either of those lands. TrackingPage takes the param as
    // its source of truth and falls back to the store only where there is no
    // param (the /dev previews).
    path: "/booking/:id",
    element: <ProtectedRoute><TrackingPage /></ProtectedRoute>,
  },
  // Public, and the only page that is public WITHOUT being for everyone: the
  // token in the path is the whole of the authorisation, so there is no
  // ProtectedRoute here by design — the person following a shared ride has no
  // account. Short path because it is pasted into chat messages by hand.
  {
    path: "/t/:token",
    element: <SharedTrip />,
  },
  {
    // WhatsApp template buttons require an HTTPS URL. This public hand-off page
    // opens the installed Captains app through its custom scheme; it contains no
    // ride data, and the driver API still authenticates access to the booking.
    path: "/captains/rides/:id",
    element: <OpenDriverApp />,
  },
  {
    path: "/captains/delete-account",
    element: <CaptainAccountDeletion />,
  },
  {
    path: "/manage-account",
    element: <ProtectedRoute><ManageAccount /></ProtectedRoute>,
  },
  {
    path: "/settings",
    element: <ProtectedRoute><SettingsPage /></ProtectedRoute>,
  },
  {
    path: "/help",
    element: <HelpPage />,
  },
  // Public and indexable: it's the only page describing a product that isn't in
  // the booking form, so search is the main way anyone finds it.
  {
    path: "/outstation",
    element: <Outstation />,
  },
  {
    path: "/safety",
    element: <ProtectedRoute><SafetyPage /></ProtectedRoute>,
  },
  // Public, and deliberately one route per document rather than tabs behind a
  // single /legal: each has to be linkable on its own — from the signup consent
  // line, from a support reply, from a payment gateway's onboarding form. The
  // paths come from constants/legal.js so the footer links, the tab rail and the
  // routes can't drift apart.
  ...legalPaths.map(path => ({ path, element: <LegalPage /> })),
  {
    path: "/dashboard",
    element: <ProtectedRoute requireAdmin><AdminDashboard/></ProtectedRoute>
  },
  {
    path: "/dashboard/responsibility",
    element: <ProtectedRoute requireAdmin><ResponsibilityCase /></ProtectedRoute>
  },
  // Dev-only preview routes for auth-gated UI (see DevPreview.jsx); /dev lists them all.
  ...(import.meta.env.DEV
    ? [
        { path: "/dev", element: <DevPreview /> },
        { path: "/dev/:view", element: <DevPreview /> },
      ]
    : []),
  // Catch-all. Without it an unmatched URL hits the router's default error
  // screen, which sits outside PageMeta and so keeps index.html's home-page
  // metadata — telling Google that every typo is the home page.
  {
    path: "*",
    element: <NotFound />,
  },
  ],
}]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ClerkProvider publishableKey={PUBLISHABLE_KEY}>
      <ThemeProvider>
        <ErrorBoundary>
          <AuthLoadingGate>
            <Suspense fallback={<LoadingScreen />}>
              <RouterProvider router={router} />
            </Suspense>
            <RideCancelledToast />
            {/* Global, like the toast above: any page can raise a stale-data
                notice through the useRefreshNotice store without threading props */}
            <RefreshNotice />
          </AuthLoadingGate>
        </ErrorBoundary>
        {/* The one branded loading screen; every <LoadingScreen /> above only holds it open. */}
        <LoadingOverlay />
      </ThemeProvider>
    </ClerkProvider>
  </StrictMode>,
)
