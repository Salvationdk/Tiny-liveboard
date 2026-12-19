# Lovelace i Tiny LiveBoard

I **Studio → Layout → Vælg og træk Home Assistant-kort** vælger du et dashboard og en visning. På telefonen kan du vælge **Forhåndsvisning**, trykke **Tilføj** ved et kort og bagefter justere placeringen. **Tilføj visning som kortstak** kopierer alle faste kort i visningen, også når du har søgt efter et bestemt kort. Gem kun kopien i en profil, hvor hele kortkonfigurationen må ses.

## Hvad følger med?

| Valg | Adfærd | Begrænsning |
|---|---|---|
| Ét indbygget kort | Home Assistants kortmotor får en kopi af kortet og den aktuelle HA-session. | Korttype og entiteter skal være tilgængelige på skærmen. Flise og entitetsliste indgår i simuleringen. |
| Visning som kortstak | Faste kort fra visningen efterfølges af kort fra dens sektioner i rækkefølge. De vises lodret i ét lag. | Dashboardets placeringer, sektionsregler og navigation følger ikke med. Senere ændringer i originalen kræver en ny kopi. |
| Registreret custom card | Et allerede registreret element kan bruges direkte. Ellers forsøger adapteren at hente ressourcer fra HA med op til seks sekunders ventetid. | Kompatibilitet afhænger af kortet, ressourcen og browseren. Installation af et HACS-kort er en separat opgave. |
| Original som webside | Den eksisterende visning åbnes i en indlejret ramme. | Kræver adgang og tilladelse til indlejring. Rammer indgik ikke i 08a-prøverne. |

En enkel `vertical-stack` med kun `type` og `cards` får en separat plads pr. kort. Hvis oprettelse eller en synkron opdatering af `hass` fejler, viser pladsen **Prøv igen**. De andre kort kan stadig opdateres. Stakke med ekstra indstillinger, fx titel eller kortspecifik styling, overlades samlet til HA. Et tredjepartskorts egne asynkrone fejl og handlinger ligger uden for adapterens kontrol. Undgå at indlejre Tiny LiveBoard i sig selv.

## Rettigheder og data

- Studio henter dashboardet med den aktuelle brugers HA-forbindelse. Ved afvist adgang tømmes listen over kort og visninger. En tidligere gemt kopi forbliver i det layout, den er gemt i.
- Brug en separat HA-bruger på vægpanelet. Kontrollér både læseadgang til entiteter og rettigheder til kortets handlinger med denne bruger. Studio kan vise mere med administratorens session.
- En kopieret konfiguration kan indeholde fri tekst, navne, adresser og entitets-ID'er. Dashboardets adgangsregler beskytter ikke kopien. Undlad private oplysninger, tokens og hemmelige links. Brug kun betroede ressourcer til custom cards.

## Browserprøve og fysisk accept

Prøverne åbner det rigtige Studio-panel og dets kortvælger i Chromium 138. HA-svar og HA-kortmotor er simuleret. Et eksempel på et custom card registreres med `customElements.define`, og et andet hentes som lokalt testmodul.

| Flade i CSS-pixels | Afprøvet |
|---|---|
| 320 × 844 og 390 × 844 | Touch på kopieringsknappen, kort fra sektioner, separat fejl og genforsøg med Enter. |
| 1024 × 600 | Kopiering med tastatur, fejl ved oprettelse og opdatering, fortsatte data til nabokort. |
| 390 × 844, selvstændigt panel | Touch på **Prøv igen** med begrænset bruger og manglende entitet. |

Kortvælgerens synlige knapper, søgefelt og valgfelter blev målt til mindst 44 × 44 CSS-pixels ved alle tre bredder. Forhåndsvisningens skalering kan gøre selve kortets kontroller mindre. I 08b skifter **Afprøv kort** til interaktiv tilstand. Vælg **Redigér placering** for at vælge lag og trække kort igen. Mister brugeren administratoradgang, lukkes Studio og dets ugemte udkast af hensyn til adgangskontrollen.

På APPC-15DSKP med Android 9 og WebView 96 skal følgende kontrolleres fysisk. Browserprøverne slår `structuredClone` fra for at afprøve JSON-kopiering. De emulerer ikke hele WebView 96.

1. Åbn panelet fra koldstart med skærmbrugeren, før et andet Lovelace-dashboard åbnes. Kontrollér et indbygget kort og det konkrete installerede custom card.
2. Prøv i begge retninger. Kontrollér læsbarhed, rulning, betjening, skift mellem afprøvning og placering samt gem og genåbn.
3. Skift en tilladt entitets tilstand. Kontrollér, at nabokortet opdateres ved en kortfejl, og at en utilgængelig entitet eller handling forbliver utilgængelig.
4. Afprøv et kort med manglende ressource i en testprofil. Kontrollér genforsøg efter rettelse. Ved manglende browserunderstøttelse kan et indbygget kort bruges som alternativ.

## Gentag lokale prøver

Sæt `TLB_CHROMIUM` til den lokale Chromium-fil og eventuelt `TLB_PLAYWRIGHT` til stien til Playwright Core. Kør fra projektets rod.

```sh
node --test tests/lovelace-cards.test.mjs
python scripts/test-local.py
python scripts/check_local.py
```

Uden `TLB_CHROMIUM` springes de syv browserprøver i kortpakken over.
