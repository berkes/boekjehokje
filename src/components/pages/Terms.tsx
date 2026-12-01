import React from "react";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router-dom";

/**
 * Algemene voorwaarden (gebruiksvoorwaarden), Dutch, publicly reachable
 * without logging in (issue #44). Required by Google for the OAuth client
 * verification. The text follows what the app actually does and encourages
 * (never enforces) the house rules, per ADR-0002/ADR-0006.
 */
export function Terms(): React.JSX.Element {
  return (
    <Box sx={{ py: 4, maxWidth: 800 }}>
      <Typography variant="h2" component="h1" sx={{ mb: 4 }}>
        Algemene voorwaarden
      </Typography>

      <Typography variant="h3" component="h2" sx={{ mt: 4, mb: 1 }}>
        Waarvoor je boekjehokje gebruikt
      </Typography>
      <Typography>
        Boekjehokje helpt je om ruimtes in de NYMA Makersplaats te boeken. De
        boekingen staan in de gedeelde NYMA Google Agenda: iedereen met toegang
        tot die agenda ziet jouw boekingen, en jij ziet die van anderen. Je kunt
        de agenda ook gewoon direct in Google Calendar blijven gebruiken.
      </Typography>

      <Typography variant="h3" component="h2" sx={{ mt: 4, mb: 1 }}>
        Huisregels die de app aanmoedigt
      </Typography>
      <Typography>
        Tussen twee boekingen in dezelfde ruimte raden we een marge van 5
        minuten aan. Boek je expres direct aansluitend, dan krijg je daarvoor
        een waarschuwing die je mag negeren. De Tuinkamer is gereserveerd voor
        leden van de Digitale Werkplaats; buiten die groep krijg je een
        waarschuwing met een link naar je{" "}
        <Link component={RouterLink} to="/settings">
          instellingen
        </Link>
        . Overlappende boekingen worden gemarkeerd, nooit geblokkeerd. Zie de
        {" "}
        <Link component={RouterLink} to="/faq">
          veelgestelde vragen
        </Link>
        .
      </Typography>

      <Typography variant="h3" component="h2" sx={{ mt: 4, mb: 1 }}>
        Beschikbaarheid en aansprakelijkheid
      </Typography>
      <Typography>
        Boekjehokje is in testmodus en wordt "as-is" aangeboden, zonder
        garanties over beschikbaarheid of geschiktheid. De app schrijft alleen
        in de gedeelde agenda; wat je boekt, zie je terug in Google Calendar.
        Voor zover wettelijk toegestaan is onze aansprakelijkheid uitgesloten.
      </Typography>

      <Typography variant="h3" component="h2" sx={{ mt: 4, mb: 1 }}>
        Privacy
      </Typography>
      <Typography>
        Zie onze{" "}
        <Link component={RouterLink} to="/privacy">
          privacyverklaring
        </Link>
        .
      </Typography>

      <Typography variant="h3" component="h2" sx={{ mt: 4, mb: 1 }}>
        Toepasselijk recht
      </Typography>
      <Typography>
        Op deze voorwaarden is Nederlands recht van toepassing. Vragen of
        opmerkingen? Meld ze via{" "}
        <Link href="https://github.com/berkes/boekjehokje/issues">
          de issue tracker
        </Link>
        .
      </Typography>
    </Box>
  );
}
