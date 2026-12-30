# Padel med gjengen – plan

Godkjent 2026-12-30. Bygges ett steg om gangen; brukeren tester hvert steg før neste.

## Hva og hvorfor
Nettside for å lage padelturneringer for en kompisgjeng. Viktigst: legge inn navn,
velge antall spillere/baner/poeng, og få kampene satt opp automatisk.

## Bestemt av brukeren
- To bruksmåter: én styrer alt fra mobilen, eller dele lenke så alle kan følge med.
- Formater: Americano, Mexicano, og varianter med faste lag.
- Brukeren velger selv poeng per kamp.
- Når poeng føres for ett lag, regnes det andre lagets poeng ut automatisk.
- De som sitter over går på rundgang og får ikke poeng.
- Alt lagres: spillere, turneringer, historikk, samlet tabell over kvelder.

## Antakelser (godkjent)
- «Poeng per kamp» = totalt antall poeng i kampen (24 → 15–9). Andre lag = total − poeng.
- Styrelenke (kan føre poeng) og se-lenke (bare lese). Ingen innlogging.
- Mexicano: 1+4 mot 2+3 per bane etter tabellen.

## Teknologi (min beslutning)
Vite + ren JavaScript, Vitest for logikktester, Supabase (deling/historikk),
GitHub → Netlify. Mobil først. Design: banefarger, ikke standard KI-uttrykk.
Navn fra brukere settes alltid inn som tekst (textContent / escaping), aldri rå HTML.

## Steg
| # | Steg | Test |
|---|------|------|
| 1 | Grunnmur | Forsiden vises; `npm test` grønn |
| 2 | Oppsett: navn, baner, poeng, format (lagres lokalt) | 10 navn, 2 baner, 24 poeng overlever oppdatering |
| 3 | Americano-generator med rundgang for de som sitter over | 10 spillere/2 baner: 8 spiller, 2 sitter, ingen sitter to ganger før alle har sittet |
| 4 | Poengføring + tabell | 15 → 9 automatisk; sortert tabell; de som sitter over får 0 |
| 5 | Mexicano | Etter runde 1: 1+4 mot 2+3 på bane 1 |
| 6 | Faste lag (Americano/Mexicano) | Partnere byttes aldri |
| 7 | Deling via Supabase (styrelenke/se-lenke, sanntid) | Se-lenke på mobil oppdateres når PC fører poeng |
| 8 | Historikk + samlet tabell | To turneringer vises og summeres |
| 9 | Publisering GitHub → Netlify | Ekte adresse på mobil, spill en runde |

## Versjon 2 (30.12.2026)
Alle data fra versjon 1 virker uendret: nye felt i turneringen er valgfrie.

- **Sider:** Hjem, Spill, Tabell, Statistikk, Historikk (`#/hjem` osv.). Delte lenker: `#se=`, `#styr=`, `#gjeng=`, med `&vis=tabell` eller `&vis=tv`.
- **Formater:** ti stykker, beskrevet i `src/logic/oppsett.js` (`FORMATER`). Golden Match velges før start, som avgjørelse eller bonus.
- **Rotasjon:** `rotasjon.js` har perfekte oppsett for 4, 5, 8, 9, 12, 13, 16, 17, 20, 21 og 24 spillere. Ellers søkes det etter det jevneste.
- **Klokke:** lagres som starttidspunkt, ikke nedtelling, så den stemmer etter at mobilen har vært låst.
- **Samtidig føring:** treveis fletting (`flett.js`) og lås på `oppdatert`.
- **Uten nett:** `src/sw.js` lagrer siden. Ferdige turneringer står i kø lokalt til de er sendt.
- **Statistikk** regnes alltid ut fra kampene, så rettelser slår inn overalt.
- **Migrering 004** kreves for å rette, gi navn til og slette ferdige turneringer i en gjeng, og for felles liga og sesonger. Sletting er myk (`slettet`), så den kan angres.
