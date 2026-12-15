# Tiny LiveBoard 0.1.54 – installationskandidat (RUN-016)
Dato: 2026-12-15. Ikke publiceret eller installeret. Grundlag: RUN-015.

## Ændringer siden GitHub 0.1.53
- Stabilisering og opdatering af profil-/layouttests.
- Kamera: separate personsensorer, hændelsesfiltre, 24-timers historik med kapacitetsgrænser, faktisk arkivdækning, lagerprognose, PiP og kameratekst, kliplås.
- Studio: mobilbetjening, standardprofil, gemmekvitteringer, Lovelace-referencer og native originalvisning via iframe.
- Vejr: syv ikonpakker, designudkast, DMI-friskhed, parameter-cache, radar og lyn, begrænset cache og færre samtidige kald.
- Forside: nyhedsdeduplikering, kalender, priser, tilbud, profilisolering, ur og enhedskald.
- Performance/sikkerhed: begrænset request-cache, kameraressourcefrigivelse, privat atomisk lagring, backupskema-validering, medielink-revalidering og DMI redirect-kontrol.
- Release: manifest og frontend 0.1.54, panel-054, cacheparametre ensrettet; CI-workflow benytter begge lokale testprogrammer. Historiske versionsnumre og lagringsskemaer bevares.

## Før installation – kræver godkendelse
1. Notér HA Core-version, installationsform, eksisterende Tiny LiveBoard-version, aktiv profil og APPc-browser. HACS-minimum i hacs.json er fortsat 2025.6.0; faktisk kompatibilitet er ikke verificeret. FFmpeg skal være tilgængelig i HA-miljøet; afhængigheder i manifestet skal kunne installeres.
2. Tag komplet Home Assistant-backup, download den og kontrollér at den kan læses. Eksportér også Tiny LiveBoard-konfigurationen i Studio. Gem privat: backup kan indeholde legitimationsoplysninger. Sikr særskilt kopi af nuværende custom_components/tiny_liveboard, .storage (inklusive integrationens konfigurationsposter og tiny_liveboard*), .tiny_liveboard_media samt eventuelt tidligere medielager. Kontrollér at mediearkiv faktisk er dækket; en konfigurationseksport alene er ikke en mediebackup. Tag konsistent filbackup med HA stoppet, hvis manuel kopiering anvendes.
3. Foretræk separat HA-testinstans. Planlæg driftsstop og undgå samtidige HACS-opdateringer.

## Installation efter godkendelse
- Manuel: stop HA med den for installationstypen understøttede metode. Udpak installations-ZIP til midlertidig mappe. Flyt den eksisterende integrationsmappe til en sikker rollbackplacering uden for custom_components; kopiér den komplette custom_components/tiny_liveboard fra ZIP til HA's config/custom_components. Bevar konfiguration og medier. Genstart HA. Kontrollér log og integration; genindlæs browser og APPc. Opdatér eventuel manuel Lovelace-modulressource til /tiny_liveboard/display.js?v=0.1.54 (kun én aktiv ressource). Opret ikke integrationen igen hvis eksisterende config entry er bevaret.
- HACS: efter særskilt publiceringsgodkendelse skal repositoryets komplette kildeindhold være lagt på en kontrolleret branch/tag v0.1.54; release som testkandidat/prerelease. HACS-repositorystruktur: hacs.json ved rod, custom_components/tiny_liveboard/manifest.json. HACS-installation af denne version er først mulig efter publicering og afhænger af HACS' visning af prereleases. Ingen ændring er foretaget på GitHub. Kildepakken er ikke et allerede publiceret HACS-release.

## Praktisk accepttest (registrér bestået/fejlet, tidspunkt, version og bevis)
| ID | Test | Accept |
|---|---|---|
| E01 | HA-opstart, integration, log, afhængigheder | Ingen kritiske fejl; version 0.1.54 |
| E02 | APPc genstart/opvågning, adresselås | Kun tilvalgt enhed går til dashboard; telefon og PC upåvirket |
| E03 | Begge kameraer, udfald, PiP, skjult/synlig | Genforbindelse, ingen overlap, native visning frigives |
| E04 | Person-/bevægelsessensor, arkiv, klip | Korrekt type, afspilning, gemt klip, faktisk dækning efter 24 timer og diskreserve |
| E05 | Studio på telefon, live-redigering og genstart | Samme layout på målskærm, ingen tab af gemte data |
| E06 | Lovelace kopi/reference/originalvisning | Opdatering fra original, adgang respekteres, iframe virker eller begrænsning registreres |
| E07 | Vejrtema, DMI, radar, lyn | Faktiske data, fejlstatus ved manglende data, ingen blokering |
| E08 | Nyheder, kalender, priser, tilbud, enheder | Aktuelle data; kalender og enhedskald kun med tilladelse |
| E09 | Admin/almindelig bruger, medielinks og tilbagekaldelse | Uautoriserede kald afvist; nyt HTTP-opslag efter tilbagekaldelse afvist |
| E10 | Backup-preview og restore på testinstans | Layout og profiler gendannes; ingen utilsigtet overskrivning |
| E11 | CPU, RAM, netværk og disk ved normal drift og et døgn | Registrér baseline og kandidat under samme belastning, ingen vedvarende vækst eller kritiske fejl |

## Rollback
Ved kritiske fejl: stop HA, bevar log og nye mediefiler særskilt, gendan tidligere integrationsmappe og ved behov den konsistente fulde backup (ikke blandede lagringsgenerationer). Gendan tidligere Lovelace-ressourceversion, genstart og kontrollér log, profiler, kameraer og layout. Overskriv ikke nyere optagelser ukritisk; afklar datatab før restore. Ved HACS kan tidligere tilgængelig version geninstalleres, men kode-rollback alene gendanner ikke konfigurationsdata. Ingen restore er udført i denne kørsel.

## Lokal validering
Begge runners exit 0: 74 Python-tests, 10 deltests, 36 Node-tests og 26 primære JS-moduler; 0 statiske fejl. FFmpeg-test med syntetisk video indgår. GitHub Actions er ikke afviklet; HA, HACS, fysisk APPc, virkelige datakilder, restore og fuld sikkerhedsgodkendelse er åbne. Browserblokering dokumenteret i RUN-015; ikke gentaget her. Kandidaten må ikke betegnes som produktionsverificeret.
