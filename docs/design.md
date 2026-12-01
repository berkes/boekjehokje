# Design guidelines

The visual identity of boekjehokje, written down so humans and agents can follow
it without Figma or Photoshop (issue #42). Form follows function: usability and
clarity win over decoration.

Everything below is implemented in `src/theme.ts` and nowhere else. The app uses
MUI (Material UI) as its component library; there is no UI-library migration.
Components style themselves through the theme — do not scatter ad-hoc `sx`
overrides over components.

## Color modes: follow the OS

- The app has **no dark/light toggle and no setting**. The mode follows the
  device's `prefers-color-scheme` and is watched for changes (`App.tsx` +
  `createAppTheme(mode)`).
- Do use the palette: `theme.palette.primary.main`, `text.secondary`,
  `background.paper`, `success.main`, `error.main`, ... — never hardcoded hex
  colors in components.
- Don't invent one-off colors for a single component. If a color is needed more
  than once, it belongs in the palette in `src/theme.ts`.
- The calendar board maps the MUI palette onto super-calendar's theme tokens
  (`toDomTheme` in `src/components/calendar/board.ts`), so both modes reach the
  board without custom CSS. Booking/slot colors are translucent rgba constants
  in `board.ts` that read on both light and dark surfaces — keep them
  translucent, don't replace them with solid per-mode hexes.

## Palette

- Brand primary (light mode `#6170a3`, dark mode the lighter `#a9b6e4`) for the
  app bar and primary actions; brand secondary (`#c70d70` / `#ef7bb4`) for
  accents such as the "now" indicator on the board.
- Dark-mode variants are lighter on purpose: enough contrast on dark surfaces
  (`#131418` background, `#1d1f26` paper).
- Semantic colors (success / warning / error / info) come from the palette per
  mode; the board's green "bookable" slots and red conflict marks are
  translucent overlays of those hues.

## Typography

- System font stack (`-apple-system`, Segoe UI, Roboto, ...): no webfont
  download. Set once in `typography.fontFamily` in the theme.
- Headings are bold (700), section titles 600; body text is the default size —
  don't shrink text below the default to fit more on screen.
- Buttons and labels are **not** uppercased and are semibold:
  `typography.button` in the theme sets `textTransform: "none"`.

## Shape and components

- Corner radius 10 (`shape.borderRadius`), applied consistently: buttons,
  alerts, paper, inputs, tooltips all follow it through the theme.
- Buttons are flat (`disableElevation`) with the theme radius; the primary
  action is a contained button, secondary actions outlined.
- Paper, app bar: no elevation gradient overlay (`backgroundImage: "none"`),
  also in dark mode — surfaces are told apart by the palette, not shadows.

## Layout

- One design basis for mobile and desktop; as few view-specific exceptions as
  possible. Use MUI's responsive props (`sx` breakpoints, `useMediaQuery`) only
  where the board genuinely needs it (e.g. the narrower time gutter on mobile).
- Keep layouts simple: no cards around content, no zebra striping, no decorative
  elements. The board is the app; everything else is plain text and standard
  controls.
- UI text is Dutch, inline in the component JSX: instructive form for actions
  and buttons ("Log in", "Boeking aanmaken"), present/past tense for states, one
  term per concept.

## Do / Don't examples

| Do                                                            | Don't                                          |
| ------------------------------------------------------------- | ---------------------------------------------- |
| `<Button variant="contained">Boeking aanmaken</Button>`       | `<Button sx={{ textTransform: "uppercase" }}>` |
| `color="text.secondary"` / `sx={{ color: "text.secondary" }}` | `sx={{ color: "#5d5d72" }}` (hardcoded hex)    |
| `<Alert severity="warning">` from the palette                 | custom-styled warning box with its own colors  |
| Theme-driven radius on all controls                           | `borderRadius: 4` on one button, 10 on another |
| Palette-aware board colors via `toDomTheme`                   | per-mode custom CSS for the calendar grid      |
| Follow `prefers-color-scheme` automatically                   | a dark-mode toggle in Settings                 |

## Verifying a visual change

The landing page shows screenshots of the calendar overview
(`src/assets/overview-desktop.png`, `overview-mobile.png`). On **every visible
change** to the app, retake them — never leave stale ones behind. See the
"Landing Page Screenshots" section in `AGENTS.md` for the exact steps (seed a
fake session, fix the clock to `FIXED_NOW`, screenshot `/demo` at 1440x900 and
430x932, device scale factor 2).
