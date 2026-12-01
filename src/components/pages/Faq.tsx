import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import Link from "@mui/material/Link";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

type FaqEntry = {
  vraag: string;
  antwoord: React.ReactNode;
};

/**
 * FAQ page ("Veelgestelde vragen"), publicly reachable without logging in.
 * The questions and answers are written inline below: adding, changing or
 * removing a question is a small hand-edit of this file.
 */
export function Faq(): React.JSX.Element {
  const faqEntries: readonly FaqEntry[] = [
    {
      vraag:
        "Waarom moet ik inloggen met een Google-account met toegang tot de NYMA-agenda?",
      antwoord: (
        <>
          Alle boekingen staan in de gedeelde NYMA Google Agenda. Boekjehokje
          leest en schrijft in diezelfde agenda, en Google Calendar is de bron
          van waarheid. Daarom heb je een Google-account nodig met toegang tot
          de NYMA-agenda: zonder toegang kan de app geen boekingen zien of
          maken.
        </>
      ),
    },
    {
      vraag: "Waarom moet ik toegang geven tot al mijn agenda's?",
      antwoord: (
        <>
          Daar kunnen wij helaas niets aan doen: Google kent geen 'toegang tot
          één agenda'. Bij het inloggen kies je óf alles, óf niets — een knop
          voor alleen de NYMA-agenda bestaat nu eenmaal niet. ;)

          We gebruiken de toegang alleen om de gedeelde NYMA-agenda te lezen en
          er boekingen in te zetten. Je privé-afspraken blijven privé: die lezen
          we niet en slaan we nergens op.
        </>
      ),
    },
    {
      vraag:
        "Wat slaan jullie op, verzamelen jullie of waartoe hebben jullie toegang?",
      antwoord: (
        <>
          Niets. Boekjehokje draait alleen in je eigen browser en niet op
          servers van ons: er gaan dus geen gegevens naar ons toe. Je inlog en
          voorkeuren blijven in je browser staan, en alle boekingen staan in de
          gedeelde NYMA-agenda bij Google. Wij kunnen dus niets zien, verzamelen
          of bewaren.
        </>
      ),
    },
    {
      vraag: "Ik ben ingelogd met mijn Google-account, maar zie niks.",
      antwoord: (
        <>
          Controleer of je bent ingelogd met het account waarmee je bij de
          NYMA-agenda kunt. Boekjehokje leest de boekingen met dat account; met
          een ander Google-account (bijvoorbeeld je privé-account) zie je geen
          ruimtes of boekingen. Log uit en log opnieuw in met het juiste
          account.
        </>
      ),
    },
    {
      vraag: "Moet ik écht deze app gebruiken?",
      antwoord: (
        <>
          Nee, dat hoeft niet. Je kunt de NYMA-agenda gewoon blijven gebruiken
          zoals je gewend bent. Boekjehokje leest en schrijft in diezelfde
          agenda, maar presenteert alles overzichtelijk en gestructureerd.
        </>
      ),
    },
    {
      vraag: "Waar is de workshopruimte?",
      antwoord: (
        <>
          De workshopruimte is gesloten en tot nader bericht niet boekbaar,
          zoals NYMA in oktober 2026 heeft aangekondigd.
        </>
      ),
    },
    {
      vraag: "Waarom krijg ik een waarschuwing als ik de Tuinkamer boek?",
      antwoord: (
        <>
          De Tuinkamer is gereserveerd voor leden van de Digitale Werkplaats.
          Boek je de Tuinkamer zonder dat je in je instellingen hebt aangegeven
          dat je dazu zit, dan krijg je daarvoor een waarschuwing. De
          waarschuwing blokkeert nooit: je kunt desondanks boeken. Zit je wél in
          de Digitale Werkplaats? Vink dan "Ik zit in de Digitale Werkplaats"
          aan op de instellingenpagina, dan krijg je de waarschuwing niet meer.
          De app kan het lidmaatschap niet verifiëren; het vinkje is
          zelfgedeclareerd.
        </>
      ),
    },
    {
      vraag: "Waarom krijg ik waarschuwingen over 5 minuten?",
      antwoord: (
        <>
          Tussen twee boekingen in dezelfde ruimte raden we een marge van 5
          minuten aan, zodat je de ruimte kunt opruimen en de volgende groep
          zich kan installeren. De marge wordt aangemoedigd, nooit afgedwongen:
          standaard beginnen boekingen op het hele uur en eindigen ze vijf
          minuten voor het volgende hele uur (bijvoorbeeld 14:00–14:55). Boek je
          expres direct aansluitend, zonder marge, dan krijg je daarvoor een
          waarschuwing die je mag negeren. Overlappende boekingen zijn nooit
          mogelijk.
        </>
      ),
    },
    {
      vraag: "Waarom mag ik dubbel boeken?",
      antwoord: (
        <>
          In de agenda, op google calendar, kan iedereen alles boeken. Ook
          dubbel. Dat is soms onhandig, maar geeft ook vrijheid. BoekJeHokje wil
          (en kan) die vrijheid niet wegnemen, maar wijst je wel op de mogelijke
          problemen in je boekingen.

          Zo kan het bijvoorbeeld zijn dat je duidelijk ziet dat iemand een
          verkeerde boeking maakte (Bijvoorbeeld iemand die per ongeluk hun
          privéafspraak in de NYMA agenda zet) en je zeker weet dat dubbel
          boeken OK is.
        </>
      ),
    },
    {
      vraag: "Wat is 'Onbekend'?",
      antwoord: (
        <>
          Een fictieve ruimte waarin we alle boekingen zetten die we niet konden
          koppelen aan een echte ruimte. Bijvoorbeeld door een typefout
          ('Ketshok 03'), een niet-bestaande ruimte ('06 KH'), of omdat de
          boeking zich niet houdt aan de afspraken over het opmaken van
          boekingen.
        </>
      ),
    },
    {
      vraag: "Wie heeft dit gebouwd?",
      antwoord: (
        <>
          <Link href="https://berk.es">Bèr Kessels</Link> uit unit 65/63. Met
          {" "}
          <Link href="https://chat.mistral.ai">Mistral Vibe</Link>: Goede, Open
          Source, Europese AI.
        </>
      ),
    },
    {
      vraag: "Ik zie een bug.",
      antwoord: (
        <>
          Meld de bug op{" "}
          <Link href="https://github.com/berkes/boekjehokje/issues">
            onze issue tracker
          </Link>{" "}
          en voeg een schermafdruk toe, dan kunnen we het snel oplossen.
        </>
      ),
    },
    {
      vraag: "Ik mis iets, of ik wil iets.",
      antwoord: (
        <>
          Feature requests kun je ook op{" "}
          <Link href="https://github.com/berkes/boekjehokje/issues">
            de issue tracker
          </Link>{" "}
          zetten. Leg vooral uit waarom je het wilt.
        </>
      ),
    },
    {
      vraag: "Kan ik helpen?",
      antwoord: (
        <>
          Jazeker! Boekjehokje is open source:{" "}
          <Link href="https://github.com/berkes/boekjehokje">
            github.com/berkes/boekjehokje
          </Link>
          .
        </>
      ),
    },
  ];

  return (
    <Box sx={{ py: 4 }}>
      <Typography variant="h2" component="h1" sx={{ mb: 4 }}>
        Veelgestelde vragen
      </Typography>
      <Box sx={{ maxWidth: 800 }}>
        {faqEntries.map((entry) => (
          <Accordion key={entry.vraag}>
            <AccordionSummary
              expandIcon={<ExpandMoreIcon />}
              aria-controls={`faq-panel-${entry.vraag}`}
              id={`faq-header-${entry.vraag}`}
            >
              <Typography component="span" sx={{ fontWeight: "bold" }}>
                {entry.vraag}
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Typography>{entry.antwoord}</Typography>
            </AccordionDetails>
          </Accordion>
        ))}
      </Box>
    </Box>
  );
}
