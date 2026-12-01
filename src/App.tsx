import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import CssBaseline from "@mui/material/CssBaseline";
import Typography from "@mui/material/Typography";
import { ThemeProvider } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { GoogleOAuthProvider } from "@react-oauth/google";
import React, { useMemo } from "react";
import type { ReactNode } from "react";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import "./App.scss";
import { AppHeader } from "./components/AppHeader.tsx";
import { CalendarView } from "./components/calendar/index.ts";
import { ProtectedRoute } from "./components/ProtectedRoute.tsx";
import {
  DemoCalendar,
  Faq,
  Landing,
  Settings,
} from "./components/pages/index.ts";
import { ServicesProvider } from "./hooks/ServicesProvider.tsx";
import { SessionProvider, useSession } from "./hooks/useSession.tsx";
import { createAppTheme } from "./theme.ts";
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
import { useGoogleLoginFlow } from "./hooks/index.ts";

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
  // Dark or light mode follows the OS preference and is watched for
  // changes; there is no in-app toggle (issue #42)
  const prefersDarkMode = useMediaQuery("(prefers-color-scheme: dark)");
  const theme = useMemo(
    () => createAppTheme(prefersDarkMode ? "dark" : "light"),
    [prefersDarkMode],
  );

  return (
    <ThemeProvider theme={theme}>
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
    const calendar = new CalendarService({
      events,
      authentication,
      permissions,
      clock,
      eventFormat,
      rooms,
    });
    const preferences = new PreferencesService({
      store: new LocalStorageAdapter(),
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
