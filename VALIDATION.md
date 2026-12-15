# RUN-015 / T008.7 – Samlet lokal validering
Dato: 2026-12-15. Kilde: RUN-014, Tiny-LiveBoard-0.1.53-T008.6-source.zip. Manifest 0.1.53, cache 0.1.53.10 (ingen frontendændring). Ingen installation eller publicering.

## Ændringer
- Medielinks gemmer nu udstederens bruger-ID og profil. Ved HTTP-opslag kontrolleres aktiv bruger, profil, galleri/afspilningsadgang og kameraadgang igen; ny kontrol efter filopslag. Eksisterende bearer-link-funktion og udløbstid på en time bevares. Ugyldig adgang giver 404. Allerede leveret/downloadet indhold eller en igangværende HTTP-stream kan ikke tilbagekaldes. Links udløber ved genstart; det er ikke en autentificeret modtagerkanal.
- DMI observationer, radarkatalog og lyn: automatisk redirect deaktiveret; faste endpoints. Ændringer i DMI's endpoint kan derfor kræve opdatering. Ingen direkte DMI-kald verificeret.
- Ny regressionssuite for medieadgang og reel FFmpeg-kliptest med syntetisk video. Eksisterende DMI-tests kontrollerer redirect-flag.

## Testbevis
Baseline: 63 Python, 10 subtests, 36 Node-tests. Efter: 73 Python, 10 subtests, 36 Node-tests (8 suites), 26 JS-moduler. scripts/check_local.py: 0 errors; scripts/test-local.py: exit 0. Ny FFmpeg-test skaber og dekoder MP4, gemmer klip, kontrollerer at kildefilen er uændret og kliplåsen frigivet. HTTP-view test benytter stubbet HA-auth/executor, ikke rigtig HA. Chromium-script: exit 1, ERR_BLOCKED_BY_ADMINISTRATOR ved lokal navigation; ingen visuel test udført. Home Assistant er ikke installeret i dette Python-miljø.

## Seks pakker – evidens og resterende accept
1. Stabilisering: manifest, panelregistrering, modulreferencer og samlede testprogrammer bestået. Fysisk opstart og APPc-route-lock afventer.
2. Kamera: personhistorik, arkivprognose, hændelsesfilter, fallback og native komponentlivscyklus i lokale tests; reel syntetisk MP4-kliptest. To kameraer, personkilde, PiP-geometri, 24 timer og reale streamudfald afventer.
3. Studio: profil, layout, migration, backup-preview, Lovelace-reference og kortudtræk i lokale tests; fysisk iframe, mobilbetjening og gemning på målskærm afventer.
4. Vejr: DMI-validering/cache, syntetisk HDF5-render, radar og ikonpakker lokalt testet. Live DMI, visuel rendering og fysisk performance afventer.
5. Forside: nyheder, kalender, priser, tilbud, ur, profilskift og enhedskald lokalt testet; virkelige kilder og servicekald afventer.
6. Sikkerhed: statisk gennemgang af medielinks, profil-/kameraadgang, admin-kommandoer, kalenderrettigheder, nyhedsresolver/redirects, DMI endpoints, radarcache og HDF5-grænser. Nye tests for tilbagekaldelse. Ikke en udtømmende penetrationstest; HA-rettighedscache, HTTP-range, samtidige forbindelser, afhængighedssårbarheder, backup-restore og ressourceforbrug i drift afventer.

## Release gate / praktisk test
- Tag komplet HA-backup og eksportér Tiny LiveBoard-konfiguration; gem privat. Bevar den eksisterende integrationsmappe som rollback og mediefiler. Installér kun efter godkendelse, helst på separat testinstans. Kontrollér HA-log og integrationens version, cache og panel.
- Test med almindelig bruger og administrator: kamerarettigheder, medielink før/efter tilbagekaldelse, profilskift, gemning, adgang til backup/diagnostik. Kontrollér at allerede leverede filer ikke forventes tilbagekaldt.
- Kontrollér APPc efter genstart, opvågning og navigation, begge kameraer, PiP, klip og personmarkører. Mål faktisk arkivdækning efter et døgn, diskreserve, CPU/hukommelse og netværk.
- Kontrollér Studio på telefon, Lovelace-originalvisning, ændring af originalkort og gemning uden layouttab. Test DMI, nyheder, priser, tilbud og kalender med tilladte datakilder og enheder.
- Afprøv gendannelse på testinstans. Ved rollback: stop HA før udskiftning af integrationen eller gendannelse af lagerfiler, brug samlet konsistent backup, bevar mediefiler, genstart og kontrollér log. Ingen rollback udført her.
- T008.7 lokalt bestået, miljø- og sikkerhedsgodkendelse åben. T008.8 kan klargøre installationskandidat, ikke markere produktionsrelease som verificeret uden ovenstående.
