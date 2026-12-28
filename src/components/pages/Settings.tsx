import React, { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useCalendarAgendas, usePreferences } from "../../hooks/index.ts";
import { useSession } from "../../hooks/useSession.tsx";
import { MissingCalendarScopeError } from "../../services/index.ts";

/**
 * Settings page component
 *
 * Shows the read-only Google profile of the signed-in user and, below it,
 * the editable booking details (issue #18): the booker name and contact
 * the app puts on bookings, plus the self-declared Digitale Werkplaats
 * membership (issue #43) that lifts the Tuinkamer warning. Those are user
 * preferences, stored in localStorage through the preferences service -
 * never business data. They are pre-filled from the Google profile until
 * changed here, and take effect for the next booking without re-login.
 */
export function Settings(): React.JSX.Element {
  const { user, logout, login } = useSession();
  const preferences = usePreferences();
  const {
    agendas,
    isLoading: agendasLoading,
    error: agendasError,
    reload: reloadAgendas,
  } = useCalendarAgendas();

  const [bookerName, setBookerName] = useState(() =>
    preferences.getBookerName() || user!.name
  );
  const [contact, setContact] = useState(() =>
    preferences.getBookerContact() || user!.email
  );
  const [inDigitaleWerkplaats, setInDigitaleWerkplaats] = useState(() =>
    preferences.getInDigitaleWerkplaats()
  );
  const [personalAgendaId, setPersonalAgendaId] = useState(() =>
    preferences.getPersonalAgendaId() ?? ""
  );
  const [saved, setSaved] = useState(false);

  const handleSave = (event: React.FormEvent): void => {
    event.preventDefault();
    preferences.saveBookerName(bookerName.trim());
    preferences.saveBookerContact(contact.trim());
    preferences.saveInDigitaleWerkplaats(inDigitaleWerkplaats);
    preferences.savePersonalAgendaId(personalAgendaId || null);
    setSaved(true);
  };

  const handleReLogin = async (): Promise<void> => {
    await login();
    await reloadAgendas();
  };
  const needsAgendaReLogin = agendasError instanceof
    MissingCalendarScopeError;

  return (
    <Box sx={{ py: 4 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 4 }}>
        <Typography variant="h2" component="h1">
          Ingelogd als {user!.name}
        </Typography>
        <Button variant="contained" onClick={logout}>
          Uitloggen
        </Button>
      </Box>

      <Box
        sx={{ display: "flex", flexDirection: "column", gap: 2, maxWidth: 600 }}
      >
        <Avatar
          alt={user!.name}
          src={user!.picture}
          sx={{ width: 64, height: 64 }}
          slotProps={{
            img: {
              crossOrigin: "anonymous",
            },
          }}
        >
          {user!.name.charAt(0).toUpperCase()}
        </Avatar>

        <Typography variant="h3" component="h2">
          Google-profiel
        </Typography>
        <Box
          component="dl"
          sx={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 1 }}
        >
          <Typography component="dt" sx={{ fontWeight: "bold" }}>
            Naam
          </Typography>
          <Typography component="dd">
            {user!.name}
          </Typography>

          <Typography component="dt" sx={{ fontWeight: "bold" }}>
            E-mail
          </Typography>
          <Typography component="dd">
            {user!.email}
          </Typography>
        </Box>

        <Typography variant="h3" component="h2">
          Boekingsgegevens
        </Typography>
        <Typography>
          Deze gegevens worden aan je boeking in Google Agenda toegevoegd. Zo
          weten anderen wie de ruimte heeft geboekt en hoe ze je kunnen
          bereiken.
        </Typography>
        <Stack
          component="form"
          spacing={2}
          onSubmit={handleSave}
          sx={{ maxWidth: 600 }}
        >
          <TextField
            label="Boeker"
            value={bookerName}
            onChange={(event) => {
              setBookerName(event.target.value);
              setSaved(false);
            }}
            fullWidth
          />
          <TextField
            label="Contact"
            value={contact}
            onChange={(event) => {
              setContact(event.target.value);
              setSaved(false);
            }}
            helperText="E-mailadres of telefoonnummer"
            fullWidth
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={inDigitaleWerkplaats}
                onChange={(event) => {
                  setInDigitaleWerkplaats(event.target.checked);
                  setSaved(false);
                }}
              />
            }
            label="Ik zit in de Digitale Werkplaats"
          />
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Leden van de Digitale Werkplaats krijgen geen waarschuwing bij het
            boeken van de Tuinkamer.
          </Typography>

          <Typography variant="h3" component="h2">
            Persoonlijke agenda
          </Typography>
          <Typography>
            Kies een eigen agenda als je nieuwe boekingen daar ook wilt
            terugzien. Wijzigingen en verwijderingen worden niet gekopieerd.
          </Typography>
          <TextField
            select
            slotProps={{ select: { displayEmpty: true } }}
            label="Kopieer boekingen naar"
            value={personalAgendaId}
            onChange={(event) => {
              setPersonalAgendaId(event.target.value);
              setSaved(false);
            }}
            disabled={agendasLoading}
            helperText={agendasLoading
              ? "Agenda's laden…"
              : "Laat leeg om geen kopie in een persoonlijke agenda te maken."}
            fullWidth
          >
            <MenuItem value="">Geen persoonlijke agenda</MenuItem>
            {personalAgendaId !== "" &&
              !agendas.some((agenda) => agenda.id === personalAgendaId) && (
              <MenuItem value={personalAgendaId}>{personalAgendaId}</MenuItem>
            )}
            {agendas.map((agenda) => (
              <MenuItem key={agenda.id} value={agenda.id}>
                {agenda.name}
              </MenuItem>
            ))}
          </TextField>
          {agendasError && (
            <Alert
              severity="error"
              action={
                <Button
                  color="inherit"
                  size="small"
                  onClick={needsAgendaReLogin
                    ? () => void handleReLogin()
                    : () => void reloadAgendas()}
                >
                  {needsAgendaReLogin ? "Log opnieuw in" : "Opnieuw proberen"}
                </Button>
              }
            >
              {needsAgendaReLogin
                ? "Je sessie heeft niet de juiste rechten om je agenda's op te halen. Log opnieuw in."
                : "Je agenda's konden niet worden geladen."}
            </Alert>
          )}

          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <Button type="submit" variant="contained">
              Opslaan
            </Button>
            {saved && <Alert severity="success">Instellingen opgeslagen</Alert>}
          </Box>
        </Stack>
      </Box>
    </Box>
  );
}
