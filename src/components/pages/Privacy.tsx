import React from "react";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";

/**
 * Privacyverklaring (Dutch, AVG/GDPR-oriented), publicly reachable without
 * logging in (issue #44). Required by Google for the OAuth client
 * verification. The text describes what the app actually does: it runs
 * entirely in the browser, stores only preferences in localStorage and
 * reads/writes the shared NYMA calendar through Google — no data ever
 * reaches servers of ours, because there are none.
 */
export function Privacy(): React.JSX.Element {
  return (
    <Box sx={{ py: 4, maxWidth: 800 }}>
      <Typography variant="h2" component="h1" sx={{ mb: 4 }}>
        Privacyverklaring
      </Typography>

      <Typography variant="h3" component="h2" sx={{ mt: 4, mb: 1 }}>
        Wie we zijn
      </Typography>
      <Typography>
        Boekjehokje is een open-source webapp voor het boeken van ruimtes in de
        NYMA Makersplaats. De app draait volledig in je eigen browser; wij
        hebben geen servers. Zie{" "}
        <Link href="https://github.com/berkes/boekjehokje">
          github.com/berkes/boekjehokje
        </Link>
        .
      </Typography>

      <Typography variant="h3" component="h2" sx={{ mt: 4, mb: 1 }}>
        Welke gegevens we gebruiken
      </Typography>
      <Typography>
        <strong>Inloggen:</strong>{" "}
        via Google OAuth. De accesstoken en je profielgegevens (naam,
        e-mailadres, profielfoto) worden alleen in je browser opgeslagen
        (localStorage) en gebruikt om de gedeelde NYMA Google Agenda te lezen en
        er boekingen in te zetten. Als je dat instelt, maakt de app ook een
        kopie in je eigen Google Agenda. De scopes zijn beperkt tot je profiel,
        de agenda-events en het lezen van je agendalijst.
      </Typography>
      <Typography sx={{ mt: 2 }}>
        <strong>Voorkeuren:</strong>{" "}
        de boekernaam, het contact, de verborgen ruimtes, het Digitale
        Werkplaats-vinkje en de gekozen persoonlijke agenda worden als
        voorkeuren in je browser opgeslagen (localStorage). Dit zijn geen
        boekingen — alleen je eigen instellingen op dit apparaat.
      </Typography>
      <Typography sx={{ mt: 2 }}>
        <strong>Boekingen:</strong>{" "}
        alle ruimteboekingen staan in de gedeelde NYMA Google Agenda bij Google.
        Boekjehokje leest en schrijft daar direct in; wij slaan zelf geen
        boekingen op. Kies je een persoonlijke agenda, dan krijgt een nieuwe
        boeking ook een zelfstandige kopie daar. Latere wijzigingen of
        verwijderingen op het bord veranderen die kopie niet.
      </Typography>

      <Typography variant="h3" component="h2" sx={{ mt: 4, mb: 1 }}>
        Delen met derden
      </Typography>
      <Typography>
        We delen geen gegevens met derden. De enige externe partij is Google: de
        agenda-API (voor de boekingen) en de inlog-API. Google verwerkt je
        gegevens volgens{" "}
        <Link href="https://policies.google.com/privacy">
          het privacybeleid van Google
        </Link>
        .
      </Typography>

      <Typography variant="h3" component="h2" sx={{ mt: 4, mb: 1 }}>
        Bewaartermijn
      </Typography>
      <Typography>
        Je inlogsessie blijft in localStorage staan tot de token vervalt of je
        uitlogt. Je voorkeuren blijven staan tot je ze wijzigt of je
        browsergegevens wist. Boekingen blijven in de Google Agenda staan
        volgens het beleid van de NYMA Makersplaats of, voor een persoonlijke
        kopie, volgens het beleid van je eigen agenda.
      </Typography>

      <Typography variant="h3" component="h2" sx={{ mt: 4, mb: 1 }}>
        Jouw rechten (AVG)
      </Typography>
      <Typography>
        Je hebt recht op inzage, correctie en verwijdering van je gegevens. De
        gegevens in je browser (sessie en voorkeuren) verwijder je door uit te
        loggen en je browsergegevens te wissen; boekingen in de gedeelde agenda
        en eventuele persoonlijke kopieën beheer je zelf in Google Calendar.
        Neem voor vragen contact op via{" "}
        <Link href="https://github.com/berkes/boekjehokje/issues">
          de issue tracker
        </Link>
        .
      </Typography>

      <Typography variant="h3" component="h2" sx={{ mt: 4, mb: 1 }}>
        Wijzigingen
      </Typography>
      <Typography>
        We passen deze verklaring aan als de app verandert. De actuele versie
        staat altijd op deze pagina.
      </Typography>
    </Box>
  );
}
