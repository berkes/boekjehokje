import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import CssBaseline from "@mui/material/CssBaseline";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { ThemeProvider } from "@mui/material/styles";
import { GoogleOAuthProvider } from "@react-oauth/google";
import type { ReactNode } from "react";
import React, { useMemo } from "react";
import {
  BrowserRouter as Router,
  Link as RouterLink,
  Route,
  Routes,
} from "react-router-dom";
import "./App.scss";
import { AppHeader } from "./components/AppHeader.tsx";
import { ProtectedRoute } from "./components/ProtectedRoute.tsx";
import { CalendarView } from "./components/calendar/index.ts";
import {
  DemoCalendar,
  Faq,
  Landing,
  Privacy,
  Settings,
  Terms,
} from "./components/pages/index.ts";
import { ServicesProvider } from "./hooks/ServicesProvider.tsx";
import { useGoogleLoginFlow } from "./hooks/index.ts";
import { SessionProvider, useSession } from "./hooks/useSession.tsx";
import {
  AuthenticationService,
  CALENDAR_ID,
  CalendarService,
  ClockService,
  EventFormatService,
  GoogleAuthenticationAdapter,
  GoogleCalendarRepositoryAdapter,
  LocalSessionStorageAdapter,
  LocalStorageAdapter,
  OverlapsService,
  PendingActionsService,
  PermissionService,
  PreferencesService,
  RoomsService,
  type Services,
  SystemTimerAdapter,
} from "./services/index.ts";
import { appTheme } from "./theme.ts";

/**
 * Main application component
 *
 * The composition root: below Google's OAuth provider, AppServices builds
 * the entire tree of services and their repositories once, and provides it
 * through ServicesProvider; every underlying component reaches the
 * services only through the hooks.
 */
function App(): React.JSX.Element {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline enableColorScheme />
      <GoogleOAuthProvider clientId={clientId}>
        <AppServices>
          <Router basename={import.meta.env.BASE_URL}>
            <AppHeader />
            <Container maxWidth="lg">
              <Routes>
                <Route path="/" element={<AppContent />} />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute>
                      <Settings />
                    </ProtectedRoute>
                  }
                />
                <Route path="/faq" element={<Faq />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/demo" element={<DemoCalendar />} />
              </Routes>
            </Container>
          </Router>
        </AppServices>
      </GoogleOAuthProvider>
    </ThemeProvider>
  );
}

/**
 * Composition root for the service tree: builds every service and its
 * repositories once, with all dependencies injected at creation, and
 * provides the tree through ServicesProvider (with the session state on
 * top, via SessionProvider).
 */
function AppServices({ children }: { children: ReactNode }): React.JSX.Element {
  const { initiateLogin, requestAccessToken } = useGoogleLoginFlow();

  const services = useMemo<Services>(() => {
    const clock = new ClockService();
    const sessionStorage = new LocalSessionStorageAdapter();
    const authentication = new AuthenticationService({
      provider: new GoogleAuthenticationAdapter({
        initiateLogin,
        requestAccessToken,
      }),
      sessionStorage,
    });
    const permissions = new PermissionService({ authentication });
    const events = new GoogleCalendarRepositoryAdapter({
      calendarId: CALENDAR_ID,
      authentication,
    });
    const rooms = new RoomsService();
    const eventFormat = new EventFormatService({ rooms });
    const overlaps = new OverlapsService();
    const preferences = new PreferencesService({
      store: new LocalStorageAdapter(),
    });
    const calendar = new CalendarService({
      events,
      agendaList: events,
      preferences,
      authentication,
      permissions,
      clock,
      eventFormat,
      rooms,
    });
    const pendingActions = new PendingActionsService({
      calendar,
      rooms,
      timer: new SystemTimerAdapter(),
    });
    return {
      authentication,
      calendar,
      eventFormat,
      overlaps,
      permissions,
      rooms,
      clock,
      preferences,
      pendingActions,
    };
  }, [initiateLogin, requestAccessToken]);

  return (
    <ServicesProvider services={services}>
      <SessionProvider>{children}</SessionProvider>
    </ServicesProvider>
  );
}

/**
 * Application content component
 * Uses the useSession hook to access the session state
 */
function AppContent(): React.JSX.Element {
  const { isLoggedIn, isLoading } = useSession();

  if (isLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          gap: 2,
        }}
      >
        <CircularProgress />
        <Typography>Laden...</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Box component="main">
        {isLoggedIn ? <MainContent /> : <Landing />}
      </Box>

      <Box component="footer" sx={{ mt: 8 }}>
        <Stack direction="row" spacing={3} sx={{ flexWrap: "wrap" }}>
          <Link component={RouterLink} to="/privacy">
            Privacyverklaring
          </Link>
          <Link component={RouterLink} to="/terms">
            Algemene voorwaarden
          </Link>
        </Stack>
      </Box>
    </Box>
  );
}

/**
 * Main content shown when the user is authenticated: the calendar board,
 * served by the calendar service from the service tree
 */
function MainContent(): React.JSX.Element {
  return (
    <Box>
      <Box component="section" sx={{ mb: 4 }}>
        <CalendarView />
      </Box>
    </Box>
  );
}

export default App;
