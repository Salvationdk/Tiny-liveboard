# Tiny LiveBoard · opgaver

GitHub er fælles arbejdsgrundlag. Læs main, hovedplan, udviklingsstatus og beslutninger før ændringer. Opdatér status og næste afgrænsede opgave i samme commit. Kør lokale kontroller; eskalér kun ved en konkret blokering. Ingen parallelle skrivninger til main og aldrig force-push.

## Fælles arbejdskoordination: A.I.O og almindelig ChatGPT

Denne sektion er fælles overdragelseslog. Begge læser den på main før kodeændringer.

| Arbejdspakke | Ansvarlig | Status |
|---|---|---|
| 02d – normaliseret læsemodel og migration | A.I.O | Reserveret 2026-12-19 11:54 UTC til 12:25 UTC · base `c464318` · `liveboards.py`, `__init__.py`, `board-layout.js`, `display.js`, tests og projektdokumentation (inkl. frontend-cacheversion) |
| 03–04 – Studio og designmotor | Ikke tildelt | Afventer 02d |
| 05–07 – skift og kontrolcenter | Ikke tildelt | Afventer fundament |
| 16–17 – Google | Ikke tildelt | Live OAuth-test afventer Nicolaj |
| Fysisk HA/APPC-test | Nicolaj | Afventer installation |

### Arbejdsprotokol

1. Reservér én afgrænset pakke ved at opdatere tabellen med aktør (A.I.O eller ChatGPT), UTC-tid, forventet udløb, base-commit og berørte filer. Brug den aktuelle blob-SHA; ved konflikt læses main igen. Bekræft reservationen ved genlæsning.
2. Kun én aktiv kodeforfatter på main ad gangen. Den anden må læse, analysere og forberede forslag, men ikke skrive kode parallelt. Reservation er en samarbejdsaftale, ikke en teknisk lås.
3. Før commit: kontrollér reservation, udløb og seneste main. Ved ændret grundlag eller konflikt: stop skrivning og afstem. Ingen force-push. Forny reservation før udløb; overtag ikke en udløbet reservation uden kontrol af seneste commits og eventuelt Nicolajs afklaring.
4. Afslut med commit-reference, ændrede filer, faktisk udførte tests, resterende fejl og næste opgave. Frigiv reservationen. Opdatér DEVELOPMENT_STATUS.md og TASKS.md sammen med leverancen, hvor muligt.
5. Brug almindelig chat og små udviklingspakker, når muligt. Ingen Actions, CI eller HACS-release; commits med [skip ci]. Rapportér ikke utestet kode som verificeret.

### Overdragelseslog

- 2026-12-19: Fælles protokol etableret af ChatGPT efter Nicolajs ønske. Version 0.1.61 er senest verificerede udgangspunkt. Ingen aktiv reservation er bekræftet; A.I.O's aktuelle arbejde er ukendt. Næste foreslåede pakke: 02d. Google-live-test må ikke blokere øvrige pakker.

## Google 16a–16c: konto, privat kalenderpreview og genforbindelse

- [x] Få forbindelse til Google ind i Tiny LiveBoard selv som valgfri administratorhandling. Det er ikke et nyt login til Home Assistant eller et krav for at bruge panelet.
- [x] Brug Googles [serverbaserede OAuth-flow](https://developers.google.com/identity/protocols/oauth2/web-server) i en almindelig browser. Planlæg klientregistrering og en eksakt HTTPS-callback; [Google tillader ikke tilknytning gennem et indlejret WebView](https://developers.google.com/identity/protocols/oauth2/policies). Vægskærmen skal ikke logge ind.
- [x] Første testbare del: start/retur/annullering med serverlagret engangsstate, privat tokenlager, adskilt adgang pr. installeret tjeneste og dokumenteret tilbagekaldelse. Start med mindst mulig adgang. Kørslen uden Google, afbrydelse og udløbet tilladelse skal testes lokalt.
- [ ] Verificér rigtig kontotilknytning i en HA-testinstallation med en godkendt OAuth-klient, en eksakt HTTPS-returadresse og en testkonto.
- [x] Frivillig, særskilt kalenderlæseadgang og privat primær-kalenderpreview i Studio.
- [x] Håndtér afvist kalenderadgang i Studio med samme konto, og dokumentér projektmålgruppe.
- [ ] Ved live test: verificér samtykke, forhåndsvisning, afvisning og fornyelse uden at ændre HA-login eller panel.
- [ ] Efter live OAuth-test: aktivér visning på udvalgte boards eksplicit og test adgang pr. skærm. Ingen skriveadgang, Gmail eller Drive uden separat behov.

## I gang: 02, identiteter og migration

- [x] Kortlæg eksisterende `profiles`, `screens`, `schedules`, device registry og Live Remote-patches med en lille ældre fixture.
- [x] Beskriv kompatibilitetskontrakten: gamle links og profiler, eksisterende lagring og remote revision-konflikt.
- [ ] Indfør normaliseret, idempotent læsemodel for skærm, board og visningsprofil. Ingen skift af lagret dataformat før test af opgradering og fallback.
- [ ] Verificér at to skærme kan pege på samme board, omdøbning ikke bryder referencer, og ufuldstændig konfiguration bevarer gammel visning.
- [x] Tilføj et link til et gemt board fra Studio uden at opdele Live Remote Studio.
- [x] Gem separat valg af LiveBoard pr. registreret skærm, med gamle ruter og planers forrang.
- [x] Omdøb det synlige LiveBoard-navn uden at skifte ID, gammel profilnøgle, tidsregler eller Live Remote-patches.
- [ ] På HA: verificér omdøbning fra Studio og to eksisterende skærme; en åben session med gammel revision skal afvise et forældet save.
- [ ] Flyt først indhold fra den gamle profilstruktur, når tilbagevej og bevarelse af alle referencesæt er verificeret.

## Verifikation der kræver installation

- [ ] På fysisk APPC: genstart, aktiv adresselås, direktelink til Studio, fjernredigér fra telefon, gem, annullér og genforbind.
- [ ] Kontrollér to rigtige streams, kamerafokus, billed-i-billed, arkiv og faktisk døgnforbrug.
- [ ] Kontrollér senere Google OAuth med separat testkonto og de valgte tjenester. Skal ikke blokere pakke 02–15.

Alle øvrige 18-pakkekrav og rækkefølge: [MASTER_PLAN.md](MASTER_PLAN.md).
