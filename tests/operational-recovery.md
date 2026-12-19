# Driftsprøve 18a: genstart, genforbindelse og tilbagevej

## Lokal, reproducerbar test

Kør fra repositoryroden i projektets almindelige Python-testmiljø:

```sh
python -m pytest -q tests/test_operational_recovery.py tests/test_haswitch.py tests/test_control_switch_ws.py
python scripts/check_local.py
node --test tests/*.test.mjs
```

| Prøve | Det lokale bevis |
|---|---|
| Koldstart | Gemt skærm, primært valg og layout genindlæses. Ugemt ændring og gammel live-session bortfalder. |
| Netafbrydelse og genforbindelse | Ny forbindelse modtager ikke gammel skifteordre; gammel afmelding kan ikke afbryde den nye. Kun ny forbindelse kan fuldføre et nyt skift. |
| Fejl ved gemning | Den tidligere revision og det tidligere gemte layout beholdes; udkast kan annulleres. |
| Udløbet livstegn | Skærmen afregistreres fra den aktive session, og udkastet genafspilles ikke efter forbindelse. |
| HASwitch | Registreret prøvehandler kræver administrator, skelner anmodet fra anvendt og fjernes inden ny registrering. Gamle anmodnings-ID'er kan ikke genbruges. |

Prøverne bruger de faktiske Remote Studio-metoder og serviceadapteren med erstatninger for HA's tjenesteregister og lager. De beviser ikke, hvordan et konkret HA-automationskald får sin brugerkontekst, eller hvordan lagring og WebView opfører sig ved et fysisk strømsvigt.

## Accept på separat Home Assistant og APPC

1. Notér både HA/Android/WebView-version og den præcise revision af Tiny LiveBoard. Tag en HA-backup og en layout-eksport. Layout-eksport alene kan ikke erstatte den fulde backup. Bevar kopi af tidligere fungerende integration. Brug observationsdata uden private tokens, kalenderdetaljer eller kamerabilleder.
2. Start test-HA koldt, og åbn APPC med dens almindelige brugerrettigheder. Kontrollér registrering, korrekt layout, kameraer, kalender, nyheder og direkte adgang til Studio fra godkendt admin. Gå også ind fra en separat klient og kontrollér Live Remote.
3. Afbryd først panelets, derefter editorens netværk. Gentag under et ugemt layout. Notér offline- og genforbindelsestid. Ved tilbagekomst skal kun det gemte layout gælde. Gentag mindst én gang med panelgenstart.
4. Afprøv [HASwitch-matricen](haswitch-acceptance.md) i test-HA: kald `tiny_liveboard.switch_board` med `device`, `board_id` og `expected_profile` (obligatoriske). En registreret administrator får først `requested`; kontrollér det synlige skift og `switch_status` med samme bruger og ID. Kald uden aktiv administrator afvises; udvid ikke kioskens rettigheder.
5. Gentag gennem et døgn med registreret genforbindelse, eventuelle fejl og hvert manuelt indgreb. Bekræft, at andre skærme, kameraforbindelser og Live Remote ikke påvirkes. Registrér ikke døgnet som bestået, hvis logging eller fysisk adgang ophørte.
6. Ved regression: stop test, genindsæt tidligere fungerende integrationsversion og genstart. Gendan den matchende test-backup, hvis versionen ikke accepterer ny konfiguration. Bekræft derefter panelstart, layout og Live Remote igen, inden en rigtig installation overvejes. Udskift ikke filer i en kørende produktionsinstallation som del af denne prøve.

**Status:** Lokale prøver gennemført; reel HA-servicekontekst, fysisk APPC, tilbagevej i testinstallation og døgnprøve er åbne. Ingen installation eller udgivelse udført.
