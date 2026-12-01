/**
 * The app's MUI theme (issue #42)
 *
 * One design basis for every viewport, in two palette modes. The mode is
 * not chosen in the app: `App` detects the OS `prefers-color-scheme` and
 * watches it for changes, and passes the mode here. There is no toggle.
 *
 * The visual identity lives in this file and nowhere else: palette,
 * typography, shape and component defaults are customized here, so
 * components style themselves through the theme instead of ad-hoc `sx`
 * overrides (see docs/design.md for the guidelines). The calendar board
 * maps the palette onto super-calendar's theme tokens (toDomTheme,
 * ADR-0005), so both modes propagate to the board.
 */
import {
  createTheme,
  type PaletteMode,
  type Theme,
} from "@mui/material/styles";

/**
 * The system font stack: no webfont download, the app uses the fonts the
 * device already has
 */
const FONT_FAMILY = [
  "-apple-system",
  "BlinkMacSystemFont",
  '"Segoe UI"',
  "Roboto",
  '"Helvetica Neue"',
  "Arial",
  "sans-serif",
].join(", ");

/**
 * The brand colors, per palette mode. The dark variants are lighter, so
 * text and controls keep enough contrast on dark surfaces
 */
const PALETTES: Record<PaletteMode, {
  primary: string;
  secondary: string;
  background: string;
  paper: string;
  textPrimary: string;
  textSecondary: string;
}> = {
  light: {
    primary: "#6170a3",
    secondary: "#c70d70",
    background: "#f5f5f8",
    paper: "#ffffff",
    textPrimary: "#1d1d2b",
    textSecondary: "#5d5d72",
  },
  dark: {
    primary: "#a9b6e4",
    secondary: "#ef7bb4",
    background: "#131418",
    paper: "#1d1f26",
    textPrimary: "#f1f2f7",
    textSecondary: "#a8aec2",
  },
};

/**
 * Create the app theme for the given palette mode ("light" or "dark")
 */
export function createAppTheme(mode: PaletteMode): Theme {
  const palette = PALETTES[mode];

  return createTheme({
    palette: {
      mode,
      primary: { main: palette.primary },
      secondary: { main: palette.secondary },
      background: {
        default: palette.background,
        paper: palette.paper,
      },
      text: {
        primary: palette.textPrimary,
        secondary: palette.textSecondary,
      },
      success: { main: mode === "light" ? "#2e7d32" : "#66bb6a" },
      warning: { main: mode === "light" ? "#ed6c02" : "#ffa726" },
      error: { main: mode === "light" ? "#d32f2f" : "#ef5350" },
      info: { main: mode === "light" ? "#0288d1" : "#29b6f6" },
    },
    typography: {
      fontFamily: FONT_FAMILY,
      h1: { fontWeight: 700 },
      h2: { fontWeight: 700 },
      h3: { fontWeight: 700 },
      h4: { fontWeight: 600 },
      h5: { fontWeight: 600 },
      h6: { fontWeight: 600 },
      button: { textTransform: "none", fontWeight: 600 },
    },
    shape: {
      borderRadius: 10,
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { textTransform: "none", fontWeight: 600 },
        },
      },
      MuiPaper: {
        styleOverrides: {
          // No elevation gradient overlay, also not in dark mode
          root: { backgroundImage: "none" },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: { borderRadius: 10 },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: { backgroundImage: "none" },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: { borderRadius: 8 },
        },
      },
    },
  });
}

/**
 * The light-mode theme, as a ready-made default for places that render
 * outside the mode detection (tests, previews)
 */
export const appTheme = createAppTheme("light");
