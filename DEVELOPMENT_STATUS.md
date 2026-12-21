# Udviklingsstatus

## 0.1.81 · Testpakke til HACS

Samler 03f, 03g, 05d, 09d, 11f og opstartsverifikation 18c.4. Versionsmærkerne for server, sidepanel og frontend skiftes sammen. Lokale tests erstatter ikke fysisk APPC- eller DMI-verifikation. Ingen ændring af gemte opsætninger ved versionsløftet. [Mobilvejledning](docs/studio-screen-start.md), [hvileurtest](tests/camera-standby-acceptance.md) og [vejrfallback](docs/weather-automatic.md).


## 11f · Automatisk vejr, DMI og radar

Med et tomt vejrvalg finder tavlen selv en passende eksisterende HA-vejrkilde. Eksplicit valgte kilder bevares. Uden vejr-entitet kan aktuelle DMI-målinger, seneste radar og op til 48 timers særskilt DMI-temperaturprognose vises. Ugeprognose kræver en tilgængelig kilde, der leverer døgnprognoser. Radarkort og Vejrcenter deler den aktive radarfunktion. Internetkilder og APPC mangler fysisk prøve. [Vejrvejledning](docs/weather-automatic.md).

## 03g / 05d / 09d · Vælg panel, layouts og skiftetider fra telefonen

Det enkle forløb gemmer en døgnplan pr. registreret vægpanel. Med flere valgte layouts bruges starttid til næste starttid, også over midnat; ét layout bruges hele dagen. Der er fortsat adgang til den detaljerede ugeplan, skabeloner og tema. Farver, præcise lag og teknisk opsætning ligger bag Avanceret. Panelet skal være online med tilladte layouts ved gemning. Direkte fastlåste LiveBoard-links har fortsat forrang.

Hvileur er valgfrit pr. panel og viser tid og dato efter to minutter med to bekræftet rolige kameraer. Første tryk lukker uret uden at betjene den tidligere tavle. Ingen gemte layouts eller links ændres, og fysisk APPC er ikke testet lokalt. [Mobilvejledning](docs/studio-screen-start.md).

## 03f · Skærmskift og tidsplan først på telefonen

På den direkte Studio-side starter en smal visning ved skærmvalg og gemte layouts. Skift bruger den eksisterende godkendte fjernforbindelse og viser først succes efter skærmens kvittering. TimeSwitch ligger i samme visning, men gemmes særskilt og knyttes som hidtil til det valgte skærmlink. Designbibliotek, detaljeret redigering og skærmgrupper er stadig tilgængelige. Fysiske tests med brugerens telefon og APPC mangler; v0.1.80 er uændret. [Kort vejledning](docs/studio-screen-start.md).

## 0.1.80 · opstartsrettelse udgivet til test

0.1.79 viste en blank tavle og en generisk frontendfejl hos Nicolaj. Den samme fejltekst er genskabt i en browser med ældre interne tavleelementer og HA-lignende registrering. Det nye panel åbner sit eget versionsnavngivne tavleelement, og gentagne import-URL'er registrerer ikke samme element to gange. Lokal browsertest går gennem det registrerede opstartsmodul. Test på telefon og APPC udestår. [Skift tilbage i HACS](README.md#midlertidig-tilbagevenden-efter-0179-opstartsfejl).

[GitHub-testudgivelsen v0.1.80](https://github.com/Salvationdk/Tiny-liveboard/releases/tag/v0.1.80) blev udgivet fra opstartsrettelsen i `cc97558`. 18c.4 verificerer den faktiske v0.1.78-modulgraf og den aktuelle i begge rækkefølger: panelet vælger den aktuelle renderer; hvis en gammel Lovelace-kortklasse allerede er indlæst først, beholder den sin gamle renderer i dokumentet. Begge kort testes ved at oprette dem og kontrollere deres tavleelement. Fejlsimuleringen kontrollerer at den kopierbare, anonymiserede opstartslog kun vises med `?debug=1`. Kun tests og dokumentation ændret efter udgivelsen; ingen installation eller fysisk godkendelse.

## 0.1.79 · HACS-testkandidat og fysisk tjekliste

Studio → Indstillinger → Selvtest viser de aftalte funktionsområder, med automatisk forbindelsesprøve, kvittering fra samme skærm ved guidet fjernskift og målt arkivdækning pr. kamera. Manuel fysisk vurdering mærkes særskilt i én tidsstemplet rapport, der kan hentes eller kopieres fra telefonen. [Vejledning](docs/physical-selftest-plan.md). 227 JavaScript- og 246 Python-tests plus 21 delprøver samt statisk kontrol bestod lokalt. Faktisk APPC/WebView 96, Google-login og døgnprøve er ikke godkendt endnu. Testudgivelse er godkendt; ingen fysisk installation er foretaget.

## 18c.1 · Ét forbindelsesresultat fra telefonen

Studio → Diagnostik → Selvtest kan teste en valgt, registreret skærm uden at skifte dens layout. Kun den aktuelle målforbindelses friske kvittering tæller. Rapporten skelner server-, telefon- og målbuild og bliver på den lokale HA-server i op til 30 minutter, så den kan hentes fra telefonen efter målskærmens faneblad lukkes. En offline, for langsom eller uforenelig målskærm står som Blokeret. [Sådan virker testen](docs/physical-selftest-plan.md). 227 lokale JavaScript-tests, 242 Python-tests samt 21 delprøver bestod; statik 0. Den virkelige APPC og den fulde fysiske tjekliste er ikke godkendt endnu. Ingen Actions eller release.

## 04e.36 · Samlet visuel afstemning

Alle 11 referencer er dokumenteret mod den kørende frontend med testdata i tre skærmformater. Tidspunktet i Morgendis klippes ikke ved midnat; kompakte tilbud på telefon viser billede og pris i samme kort. [Afstemning pr. reference og nye billeder](docs/design/04e36/README.md). 226 lokale JavaScript-tests bestod uden spring, og statisk kontrol fandt ingen fejl. Designleverancerne er klar til lokal selvtest og fysisk afprøvning, ikke pixelidentiske eller fysisk godkendte.

## 04e.35 · Fuldskærmsbjælker og trykskala

Tilbud, Nyheder, Kontrolcenter og Vejrcenter deler nu en kompakt topbjælke med dato og klokkeslæt. Mediebjælken viser kun den rapporterede afspilningsposition fra en allerede valgt og tilladt afspiller. Vejrcenteret har en trykskala med ægte hPa, når enheden kendes og målingen passer på skalaen. Ingen nye kilder, tilladelser eller betjeningshandlinger. [Fire visninger, tre formater](docs/design/04e35/README.md). 226 lokale JavaScript-tests bestod uden spring, og statisk kontrol fandt ingen fejl. Ingen GitHub Actions, fysisk prøve eller release.

## 04e.34 · Designbibliotek i fuld bredde

Designbiblioteket åbner nu i hele arbejdsområdet med tre kolonner på brede skærme og en på telefon. De 12 skabeloner kan filtreres efter type, og hver har kort beskrivelse og stående/liggende skitse. Valg ændrer ikke udkastet før Anvend i udkast. Uændrede layouts, gemmehandlinger og Live Remote-begrænsninger; ingen nye datakald. [Tre formater](docs/design/04e34/README.md). 226 lokale JavaScript-tests bestod uden spring, og statisk kontrol fandt ingen fejl. Ingen GitHub Actions, fysisk prøve eller release.

## 04e.33 · Radar og varekort på Morgenoverblik

Morgenoverblik viser fire varekort pr. side med bladreknapper. Kun gyldige varer med et indlæst billede vises, og billedet bevarer sit format. Radaren har en særskilt billedramme og DMI's optagelsestidspunkt; ældre data er tydeligt markeret. Tilbudskilder, radarkald og afspilleren er uændrede. [Tre formater](docs/design/04e33/README.md). 226 lokale JavaScript-tests bestod uden spring, og statisk kontrol fandt ingen fejl. Ingen GitHub Actions, fysisk prøve eller release.

## 04e.32 · Time- og døgnudsigt på Morgenoverblik

Morgenoverblikkets vejrfelt viser nu op til seks timer ved siden af eller over op til syv døgn. Døgnfelterne viser høj og lav temperatur, når begge leveres. Manglende prognoser vises uden opdigtede værdier. Timeprognosen genbruges ved åbning af Vejrcenteret uden ekstra timekald i browserprøven. Ingen nye kilder eller ændring af radaradgang. [Tre formater](docs/design/04e32/README.md). 226 lokale JavaScript-tests bestod uden spring, og statisk kontrol fandt ingen fejl. Ingen GitHub Actions, fysisk prøve eller release.

## 04e.31 · Top- og bundbjælker på morgentavlerne

Morgenoverblik bruger lokale vektorikoner, tydelig aktiv fane og forbindelsesstatus. Morgendis har separat ur, dato, og på brede skærme faktiske soltider og aktiv profil. Nyhedsknap og publiceringstidspunkt har egne felter uden for overskrifterne; en enkelt overskrift står stille. Ingen nye kilder eller ændring af gemte tavler. [Begge tavler i tre størrelser](docs/design/04e31/README.md). 226 lokale JavaScript-tests bestod uden spring, og statisk kontrol fandt ingen fejl. Ingen GitHub Actions, fysisk prøve eller release.

## 04e.30 · Studio på computer og mobil

Lærredet har en synlig række til tilføjelse, lag og egenskaber. Målskærm og kendt status står ved forhåndsvisningen. Live-indikatoren vises først efter bekræftet fjernsession, og på telefonen er elementindstillingerne tilgængelige fra bundmenuen. Visningsskift og zoom genbruger udkastet uden ændring af koordinater eller gemmeforløb. [Tre skærmbilleder](docs/design/04e30/README.md). 226 lokale JavaScript-tests bestod uden spring, og statisk kontrol fandt ingen fejl. Ingen GitHub Actions, fysisk prøve eller release.

## 04e.29 · Skærme, profiler og ugeplan

Skærmoversigten bruger nu hele arbejdsområdet ved siden af Studio-navigationen. På brede skærme står profiler og den åbne ugeplan side om side. På mobil ligger de under hinanden. Søgning filtrerer kun eksisterende skærmnavne, og online skærme med gemt layout viser en statisk, lokal skitse. Offline status skjuler stadig den sidst aktive profil. Ingen nye billedkald, rettigheder, skærmskift eller ændringer af planregler. [Fire skærmbilleder](docs/design/04e29/README.md). 226 lokale JavaScript-tests bestod uden spring, og statisk kontrol fandt ingen fejl. Ingen GitHub Actions, fysisk prøve eller release.

## 04e.28 · Overvågningens tidslinje og betjening

24-timerslinjen viser spoleposition og en forklaring til de faktiske spor. Hændelsesfilteret styrer både sidepanelet og markørerne, uden at skjule videodækningen. Afspilning, hastighed og handlinger har hver sin gruppe; på mobil kan rækken rulles. Kamera og billed-i-billed ligger stadig over tidslinjen. Ingen nye kilder, klassifikationer eller rettigheder. [Tre skærmbilleder](docs/design/04e28/README.md). 226 lokale JavaScript-tests bestod uden spring, og statisk kontrol fandt ingen fejl. Ingen GitHub Actions, fysisk prøve eller release.

## 04e.27 · Tilbud og Energi med faktisk opsummering

Tilbud og Energi har nu tre felter på bred skærm: priser og brændstof, varekort og husholdningsoversigt. Oversigten følger aktiv butik/kategori, tæller kun viste tilbud med indlæste billeder og genbruger de allerede tilgængelige prisdata. Den udelader oplysninger fra skjulte priskort. Prislinjen bruger kildens virkelige måletidspunkter; billeder beskæres ikke. Ingen beregnede rabatter, fiktivt forbrug, nye kilder eller ændrede medierettigheder. 226 lokale JavaScript-tests uden spring, statik 0. [Tre testbilleder](docs/design/04e27/README.md). Ingen GitHub Actions, fysisk prøve eller HACS-release.

## 04e.26 · Hovedhistorier og kalendergrupper

Nyhedscenteret har nu op til tre hovedhistorier, en særskilt liste til seneste nyt og en kompakt hurtiglæser med billede uden beskæring. Mobilvisningen har vandret bladring i de tre historier. Kalenderen grupperer de samme allerede viste aftaler i I dag og Kommende, med en ugestribe for viste aftaler og genvej til afsnittet. Skjult kalender skjuler både aftaler og genvej. Ingen nye kilder, kalenderkald eller ændringer af gemte tavler. 226 lokale JavaScript-tests uden spring, statik 0. [Tre testbilleder](docs/design/04e26/README.md). Ingen GitHub Actions, fysisk prøve eller HACS-release.

## 04e.25 · Vejrcenterets vind, radar og prognoser

Vejrcenteret har nu separate felter til aktuelt vejr, vejrmålinger, vind og den eksisterende radar. De første 12 timer og syv dage står side om side på brede skærme; ekstra døgn og temperaturgraf kan foldes ud. Synlige data og eksisterende vejralarmer, kilder og radaradgang er bevaret. Vindstød vises kun fra kilden. 226 lokale JavaScript-tests uden spring og statik 0, herunder radar uden dobbeltkald og visning i tre størrelser. [Skærmbilleder fra simulation](docs/design/04e25/README.md). Ingen GitHub Actions, fysisk prøve eller HACS-release.

## 04e.24 · Selvstændig Nattilstand / Standby

Nattilstand / Standby kan indlæses som en selvstændig tolvte skabelon. Den bruger et redigerbart fuldskærmsur, dato, mørk silhuet samt solopgang, solnedgang og valgfrit vejr fra eksisterende HA-data. Forældede tal erstattes af en tydelig status. Ingen kameraer eller nyhedsbjælke, og ingen ændring af gemte tavler, tidsplaner eller lysstyrke. [Tre renderinger](docs/design/04e24/README.md). Lokalt bestod 226 frontendtests, 237 Pythontests med 21 delprøver og statik uden fejl. Ingen Actions, HACS-release eller fysisk installation.

## 04e.23 · Kontrolcenterets tavleskitse og automatikstatus

Kontrolcenteret viser nu den aktive tavles synlige kort som en genkendelig skitse i tavlens billedformat. TimeSwitch, Rotation, EventSwitch og forbindelsen til den aktuelle skærm har egne felter. Medieafspilleren ligger under overblikket; eksisterende adgang og Studio-redigering genbruges. Ingen kamerastream eller ekstra privat data hentes i forhåndsvisningen. 224 lokale frontendtests bestod uden spring, statik 0. [Se tre størrelser](docs/design/04e23/README.md). Ingen Actions, installation, fysisk prøve eller HACS-release.

## 04e.22 · Hjem, kalender og billednyhed i Dansk morgendis

Dansk morgendis har nu to lige kameraer, TimeSwitch og separate områder til Hjemmet, kalender, eksisterende Lovelace eller hurtigvalg og billednyhed. Valgte sensorer er kun til læsning og nyhederne ligger over deres uafhængige bjælke uden overlap. Mobilens dato og ur undgår værktøjslinjen. 224 lokale frontendtests bestod uden spring, statik 0. Se [tre renderinger med simuleret HA](docs/design/04e22/README.md). Ingen ændring af gemte tavler, fysisk test, Actions eller HACS-release.

## 04e.21 · Genkendelige miniaturer i designbiblioteket

De 11 valgbare kort viser nu tegnet indhold, der gør kamera, vejr, radar, kalender, priser og andre elementer genkendelige, med skabelonens faktiske geometri og valgte retning. Illustrationerne skaleres inden for deres egne rammer. Skjulte kameraer vises ikke; der hentes ingen kamerabilleder, private data eller eksterne billeder. Anvend stadig kun med et særskilt valg i udkastet.

223 lokale JavaScript-tests, ingen spring, statik 0. Bibliotekets læsbarhed og valgbare visninger kontrolleret i Chromium ved tre størrelser, herunder 390 px, uden implicit gemning. Ikke en fysisk APPC- eller HA-prøve. Ingen cacheændring, Actions eller HACS-release.

## 04e.20 · Kalender-, vejr- og energikort i Dansk morgenoverblik

Kalenderen har dato, selvstændige tidsfelter og linjeskift til lange aftaler. Vejrkortet viser tilgængelige målinger og op til syv døgn. Energi og brændstof har hver sin ramme med læsbare kildelinjer. I stående layout fordeles pladsen, så kalender og energi har mere højde; tidligere gemte layouts er uændrede. Ingen nye kilder eller demoindhold i produktet.

223 lokale JavaScript-tests uden spring, inklusive simuleret Home Assistant ved 1664×1056, 1366×768 og 390×844, samt statik 0 fejl. Testen måler at aftalerække og syvende døgn ligger inden for rammen, og at de tre kort ikke har vandret overløb med testdata. Ingen fysisk HA/APPC-test, cacheløft, Actions eller HACS-release.

[Resterende visuel gennemgang](docs/design/remaining-visual-work.md).

## 04e.19 · Indholdsbilleder i deres eksisterende rammer

A.I.O overtog Work4s reservation efter Nicolajs besked. Nyhedsbilleder på morgentavlen og i nyhedscenteret, miniaturebilleder i Overvågning og coveret i mediebjælken beholder hele motivet og billedformatet inden for deres eksisterende rammer. Kameraer, brugerens eksplicitte valg af beskæring på billedwidgets, baggrunde, layoutdata og adgang er uændrede.

223 lokale JavaScript-tests uden spring, inklusive Chromium 138 med simuleret HA, synlighed og reelle billedformater. Statisk kontrol: 0 fejl. Testen for elpris ved midnat er afgrænset til tilbudsdialogen, og simuleret tab af kamerasignal kontrolleres uden afhængighed af timing. Ingen fysisk HA/APPC-prøve, versionsløft, GitHub Actions eller HACS-release.

## 04e.18 · Samlet gennemgang af 18 pakker og skærmadgang

Work4 efter [2a53f81](https://github.com/Salvationdk/Tiny-liveboard/commit/2a53f813e1c566b221f0d536d07472d742d52420). [Gennemgang af alle 18 arbejdspakker og billeder for design 1–11](docs/design/status-2026-12-20.md). 42/42 lokale frontendtests bestod uden spring, 58 moduler syntakskontrolleret, 66 layouts valideret. Gendannet Ugens tilbud og sikret at skjulte kalenderaftaler forsvinder fra nyhedsvisningen. A.I.O kan nu kvalitetssikre alle billedserier. Åbne punkter inkluderer visuel lighed, selvstændig standby, kontrolcenterets automatik og fysisk HA/APPC, 24 timer og rigtig Google OAuth. Næste kodeopgave er standby-layoutet. Ingen release. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.17 · Design 5 – vejrdetaljer og radar

Work4 efter [59ed0c2](https://github.com/Salvationdk/Tiny-liveboard/commit/59ed0c2115b43c0757b7d9f6cc5d9cae9611ef57). [Design 5 · Vejrcenter](docs/design/04e17/README.md). Test i tre størrelser bestod med delt radar, skjult kort, syv døgn og åbning af radarafspiller. Næste pakke er samlet kontrol af planens 18 punkter. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.16 · Design 4 – kontrolcenter og mediebjælke

Work4 efter [e172f8c](https://github.com/Salvationdk/Tiny-liveboard/commit/e172f8c295f1ac2e9a050f38705d5fc6a9b223a8). [Design 4 · Kontrolcenter](docs/design/04e16/README.md). Tre formater, afspillerfilter, pause, lydstyrke og tab af adgang/tilgængelighed kontrolleret lokalt med simuleret HA. Ingen aktiv videoforhåndsvisning eller indlejret regelredigering. Næste pakke er design 5. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.15 · Design 3 – nyheder og kalender

Work4 efter [0dff399](https://github.com/Salvationdk/Tiny-liveboard/commit/0dff39998364e8d1e8ddba75d59883d747560dd6). [Design 3 · Nyheder og kalender](docs/design/04e15/README.md). Browserprøve i tre størrelser bestod med kildefilter, søgning og simuleret kalender. Eksterne nyhedskilder er ikke afprøvet. Næste pakke er design 4. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.14 · Design 2 – tilbud og priser

Work4 efter [68bb391](https://github.com/Salvationdk/Tiny-liveboard/commit/68bb39120edd3961f2d94227520b9796c610c0a3). [Design 2 · Tilbud og energi](docs/design/04e14/README.md). Browserprøve i tre formater med prisgraf, faner, søgning, mobilgenveje og frasortering af udløbne eller billedløse varer bestod. Medieknap, endnu ingen fast afspillerbjælke. Næste pakke er design 3. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.13 · Design 9 og 10 – Studio på desktop og mobil

Work4 efter [0b2df64](https://github.com/Salvationdk/Tiny-liveboard/commit/0b2df6443f2012224ad3170695fff594f342aa51). [Studio 9 og 10](docs/design/04e13/README.md) med målskærme, lærred og egenskaber på desktop samt mobilnavigation og tilpasning af høj tavle. 38 lokale frontendtests bestod. Fysisk Live Remote udestår. Næste pakke er design 2, økonomi. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.12 · Design 8 – skærmkort og TimeSwitch

Work4 efter [25b5d79](https://github.com/Salvationdk/Tiny-liveboard/commit/25b5d799f6cf68190895f071d073e6f4926206d9). [Design 8](docs/design/04e12/README.md) med skærmkort og navne på ugeplanens intervaller. Studio-test bestod på tre størrelser med offline skærm, dagsvalg og uden afsendt skift eller gemning. Ingen live-miniaturer. Næste pakke er Studio i design 9 og 10. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.11 · Design 7 – visuelt skabelonbibliotek

Work4 efter [805f4fe](https://github.com/Salvationdk/Tiny-liveboard/commit/805f4fe079651f6e6a0408878008a6857d2ea393). [Designbibliotek i Studio](docs/design/04e11/README.md) med 11 skematiske forhåndsvisninger, heraf fire nye layouts. 16 lokale tests bestod, inkl. telefon, valg, retning og anvend uden automatisk gemning. 66 varianter valideret. Standby og fuld visuel lighed udestår. Næste pakke er design 8. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.10 · Design 6 – overvågning på tavlen

Work4 efter [da6ee61](https://github.com/Salvationdk/Tiny-liveboard/commit/da6ee61cdab330466a54a87566e0c16c003c6375). [Design 6 i panelet](docs/design/04e10/README.md). Live følger signal, Optager følger optagekontrollen. Tidslinje, knapper og vejrfelter opdateret. Browserprøve bestod med to simulerede streams, udfald, skift, adgangstab, pause, hastighed, spoling og klip. Reel 24-timers drift mangler. Næste pakke er design 7. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.9 · Design 11 – nedtælling og manuel visning

Work4 efter [35c04fa](https://github.com/Salvationdk/Tiny-liveboard/commit/35c04fa642aea5d72ccbf7fbc5b8d0b310157dcf). [Design 11 i tre størrelser](docs/design/04e9/README.md). Nedtælling og fast/manuelt valg adskilt. Fire målrettede tests bestod med begge danske urskift, tom plan, simuleret profilvalg og genoptagelse, kiosk, mobil og to lige kameraer. Næste pakke er design 6. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.8 · Design 1 – ur, måne og hurtigvalg

Work4 efter [01a2fd3](https://github.com/Salvationdk/Tiny-liveboard/commit/01a2fd357904d4d58bd56f55903760b927984beb). Ugedag, solikoner, månefase og hurtigvalg på plads. [Tre hele tavler](docs/design/04e8/README.md). 32 lokale tests bestod, herunder to simulerede streams, genindlæsning og overlap. 12 layouts valideret separat. Vejr, priser og tilbud uden tilsluttede kilder i testen. Næste pakke er design 11. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.7 · Tidsprofiler på design 11

Work4 efter [d2a779e](https://github.com/Salvationdk/Tiny-liveboard/commit/d2a779e50fc3f03ffa9348c743b33d7bd49c0513). [Sammenligning](docs/design/04e7/tidsprofiler.jpg) fra venstre viser reference 11, APPC, 16:9 og mobil med simuleret HA. Vælg Dansk morgendis i Studio og brug skærmlinket til TimeSwitch. Kortet viser dagens plan, aktuelt valg og næste planlagte profil. Kun administratorer uden kiosklås får linket til ugeplanen. 30 lokale tests bestod, derefter tre gentaget efter ikoner og typografi. 24 layoutvarianter bekræftet med isoleret Python-validering. Næste skridt er A.I.O.s kvalitetsgennemgang og prioritering af resterende billedforskelle. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 04e.6 · Stort ur og proportioner på design 1

Work4 efter [fca9a52](https://github.com/Salvationdk/Tiny-liveboard/commit/fca9a52eea63158d30fb7e43c7bbc9bb5b54d508). [Uret](docs/design/04e6/ur.jpg) viser øverst reference 1, dernæst panel med simuleret soldata og mobil. Størrelsen følger kortet. Der er afstand til tilbudskortet. Genindlæs skabelonen i et udkast for at få ændringerne. 10 tests bestod og tre formater blev vist i Chromium. Månefelt mangler. Næste pakke er tidsprofiler på design 11. Ingen fysisk HA/APPC-prøve, cacheændring eller udgivelse.

## 10-visuel · Overvågning i det kørende panel

Work4 efter [8de026e](https://github.com/Salvationdk/Tiny-liveboard/commit/8de026e3e755986b2aaf49fa05343d82adba3474). [Betjening og test](docs/design/10-visuel/README.md). display.js, surveillance-panel.js, surveillance-view.js, rewind.js og tests/surveillance.test.mjs. Chromium med simuleret HA og to bevægelige strømme ved 1664 × 1056, 1366 × 768 og 390 × 844. PiP ligger inde i hovedkameraet over tidslinjen. Samme forbindelser ved ombytning. Testen afspillede lokal video og kontrollerede klipparametre, adgangstab, lukning og genforbindelse. Ingen fysisk lagring, HA/APPC-prøve, versionsændring eller udgivelse. Næste pakke er uret på design 1.

## 04e.5 · Visuel kontrol af morgenkort i panelet

Work4 efter [8b624ac](https://github.com/Salvationdk/Tiny-liveboard/commit/8b624ac230f44ef944eced091bc9589bfa4affcd). frontend/morning-cards.js og tests/morning-visual.test.mjs. [Tre sammenligninger med design 1](docs/design/04e5/README.md). Lavt betjeningsfelt åbner en dialog, hvor de samme knapper og rettigheder bruges. Nyhedspilen er fri af overskriften på telefon. I bredformat kan enhedsnavne fylde to linjer. Flere danske tilstandstekster. 24 udvalgte lokale Node-tests inklusive Chromium bestod uden spring. Separat panelprøve ved 1664 × 1056, 1366 × 768 og 390 × 844 med fire artikler og otte simulerede enheder. Ingen fysisk HA/APPC, cacheændring eller udgivelse.

## 04e.2b · Separat DMI-radar og overdragelse til Work4

Dansk morgenoverblik har eget DMI-kort med seneste læsbare scan, kystlinjer, klokkeslæt og tydelig status ved ældre eller manglende data. Fuldskærm bruger den eksisterende radaranimation. Ingen nye kilder, nøgler, backend-endepunkter eller migrationer. Dansk morgendis og gemte layouts ændres ikke. Validering tillader radar uden vejrentitet og hurtigbetjening med kun valgte enheder; øvrige kildeløse entitetskort er fortsat afvist.

Simuleret HA og Chromium 138: faktisk radarbillede, kystlinjer, fuldskærm, ældre data, tomt svar og afvist adgang. Geometri på APPC-format, 16:9 og mobil. Fysisk HA/APPC, faktisk DMI-forbindelse, cacheløft og HACS-release er ikke kørt. Work4 tager fælles tilkobling af overvågningen efter sin leverede komponent.

## 10-visuel · Work4 · isoleret overvågningsvisning

Efter reservation [df8c084](https://github.com/Salvationdk/Tiny-liveboard/commit/df8c084fd6eb95645dd4e0d454f5ac9fa4e1cdc0) er frontend/surveillance-view.js og tests/surveillance-view.test.mjs leveret. [Original og kørende visning](docs/design/10-visuel/README.md) sammenlignet ved 1664 × 1056, 1366 × 768 og 390 × 844. Tre Node-tests bestod. Chromium med to simulerede strømme viste fri tidslinje under begge kameraer. Hændelser, arkivvalg, filtre, PiP-handling, tomme perioder, blokering i forhåndsvisning og oprydning blev afprøvet med testdata. Fælles tilkobling, ægte HA-handlinger, optagelser og fysisk accept udestår. Ingen cacheændring eller udgivelse.

## 04e.4 · Billednyheder og hurtigbetjening i det indlæselige morgenlayout

Dansk morgenoverblik har Work4s billednyheder i midten og hurtigbetjening nederst til venstre. Billedkort og nyhedsbjælke er separate; hvert kort bevarer sine egne valgte kilder. Artiklen åbner i den eksisterende læser med samme filtrerede artikler. Kun eksplicit valgte enheder med tilgængelige HA-tilstande vises. Toggle/tryk begrænses til understøttede HA-tjenester på den aktive tavle; forhåndsvisning er skrivebeskyttet. Hent skabelonen igen i et udkast for at indlæse de nye kort.

235 Python-tests, 17 delprøver, 206 Node-tests med Chromium 138 og statik uden fejl. Afprøvet med simuleret HA: separat kildeliste, indlæst artikelbillede, læser, én tilladt HA-handling, ikke-valgte og manglende enheder, skrivebeskyttet forhåndsvisning og geometri på 1664 × 1056, 1366 × 768 og 390 × 844. Ikke en fysisk APPC- eller HA-prøve.

Visuel gennemgang af renderingen: midter- og bundrækkerne følger reference nr. 1. Radaren mangler i den øverste række, og ur/tæthed/typografi er endnu ikke på niveau med originalen. Ingen cacheændring, installation eller udgivelse.

## 04e.2a · Morgenoverblikkets topnavigation

Dansk morgenoverblik har fast topnavigation med rigtige genveje til de eksisterende fuldskærmsvisninger. Overblik lukker detaljen; skjulte eller ikke opsatte kilder tvinges ikke frem. På en smal skærm kan menuen rulles vandret, uden at Studio og Fuldskærm overlapper den. Dansk morgendis beholder sin statuslinje. Det nye valg kan slås til eller fra i Studio på statuskortet.

235 Python-tests, 17 delprøver, 204 Node-tests inklusive Chromium 138 med simuleret HA; statik 0. Den rigtige menu blev klikket igennem i bred og smal visning. Ingen fysisk HA/APPC-accept, cacheændring, installation eller udgivelse.

Næste 04e.2b: en separat radartile med ærlig tilstand ved manglende DMI-data. Work4s billednyheder/hurtigbetjening er leveret som isolerede komponenter og afventer separat tilkobling.

## 04e.3 · Morgenkort, Work4

Efter reservation [37b21c0](https://github.com/Salvationdk/Tiny-liveboard/commit/37b21c08ed586e1515a686b8618b3ef669e42caf) er frontend/morning-cards.js og tests/morning-cards.test.mjs leveret. [Original og kørende kort](docs/design/04e3/README.md) sammenlignet ved 1664 × 1056, 1366 × 768 og 390 × 844. Tre nye Node-prøver og ni skabelonprøver bestod. Chromium med simuleret HA viste ingen overløb i kortfelterne efter rettelse af breddegrænsen. Afprøvet bladring, artikelvalg, billedfejl, utilgængelig enhed, toggle, låst forhåndsvisning og oprydning. Fælles tilkobling aftales med A.I.O i 04e.2. Ikke installeret eller fysisk godkendt.


## 04e.1 · Særskilte indlæselige morgenlayouts

Studio kan indlæse to forskellige redigerbare morgenlayouts. Dansk morgenoverblik har et stort kamera med andet kamera som billede-i-billede, mens Dansk morgendis holder de to kameraer lige store. Vejr, kalender, priser, tilbud og ur har egne pladser, og nyhedsbjælken ligger under kamerafladen. Kun synlige konfigurerede kameraer bruges; ingen ekstra stream eller kilde vælges. Anvendelse er et udkast med Fortryd/Gem, ikke en automatisk ændring af en gemt tavle.

Lokal kontrol: 235 Python-tests, 17 delprøver, 199 Node-tests og statik uden fejl. Chromium 138 med simuleret HA og to bevægelige videostrømme kontrollerede at inset ligger over hovedkameraet og at nyhedsbjælken ligger nedenunder ved 1366×768, 1664×1056 og 390×844; de to separate udkast og begge valgbare geometrier er dækket af layouts-/vælgertests. Fysisk APPC/WebView 96, rigtig gemning på HA og visuel godkendelse af originalsammenligningen er ikke kørt.

Næste 04e.2: Virkende topnavigation og separat radarpanel til nr. 1. Derefter billednyheder/hurtigbetjening og den særskilte tidsprofilkolonne til nr. 11. Ingen cacheændring, release eller installation.

## 04d · Dansk morgenoverblik på main efter v0.1.78

Work4 har samlet [11 designreferencer](docs/design/README.md) og tilføjet et første udkast ud fra [morgenbilledet](docs/design/morgen.jpg). Vælg **Studio → Layout → Layoutskabeloner → Dansk morgenoverblik**, vælg retning og tryk **Anvend i udkast**. Dette erstatter nuværende kort, placeringer og tema i udkastet. Kontrollér forhåndsvisningen og brug **Fortryd** eller **Gem**. Afslut live-redigering før anvendelse.

I board-templates.js, template-picker.js og display.js indlæses Neon Blue, topstatus, vejr, kalender, priser, tilbud, ur og nyhedsbjælke samlet. Kun synlige konfigurerede kameraer får plads. To kameraer står side om side. Topnavigation, PiP i selve skabelonen, separat radar, nyhedsartikler med billeder og hurtigbetjening er åbne designopgaver. Skabelonen opretter ingen datakilder.

9 lokale test i board-templates.test.mjs og template-picker.test.mjs bestået inkl. begge retninger og nul til to kameraer. Syntaks kontrolleret for de tre JS-filer. Chromium med simuleret HA ved 390 × 844 og 1280 × 800 viste Neon Blue og syv widgets i forhåndsvisningen uden kameraer. Fortryd genskabte Midnight. Fysisk HA/APPC, vedvarende gemning og visuel lighed afventer. Ingen ændring af udgivet version.

## 0.1.78 · Opdatering via HACS og fysisk accept

[v0.1.78](https://github.com/Salvationdk/Tiny-liveboard/releases/tag/v0.1.78) er en testudgivelse fra `a2fb982`, ikke en installation eller fysisk godkendelse. Minimum Home Assistant 2025.6.0. Tag en backup af den fungerende installation før opdatering. Åbn Tiny LiveBoard i HACS, hent `v0.1.78` igen, og genstart Home Assistant. Hvis versionen ikke vises, inkluder [testversioner i HACS](https://www.hacs.dev/docs/use/entities/switch/) for dette repository.

Bekræft først indlæsning af integrationen, bevaret opsætning og eksisterende LiveBoard på APPC. Prøv derefter Live Remote Studio (gem, annullér og genforbind), eksisterende kameravisning og den lokale kalender. Fortsæt med [fysisk døgnprøve og tilbagevej](tests/operational-recovery.md). Ved fejl: stop accepten; brug den fungerende version og den matchende backup. Fjern ikke integrationen for at gå tilbage. Rigtig Google-konto er en særskilt frivillig prøve; den er ikke et krav for de første trin.

Dette er en dokumentationsændring; der er ikke kørt en ny suite eller ændret noget på en Home Assistant-installation.

## 0.1.77 · 17f Google-tilvalg og 18b simuleret døgn

Separat samtykke pr. Google-tjeneste til samme bekræftede konto. Privat Studio har Tasks, kontaktnavne, Gmail-indbakketal, Drive-kopi af placeringer og korttyper, Fotos Picker med midlertidigt preview og YouTube-metadata for ét valgt video-id. Ingen mailindhold, nye vægpaneldata, direkte Drive-medieafspilning eller automatisk gendannelse. [Guide og reel accept](docs/google-services.md).

Live Remote rydder lukkede editor- og skærmabonnementer uden at stoppe, når en socket er lukket. Driftstesten kørte et simuleret døgn med 4.320 livstegnstidspunkter og 24 redigeringsforløb, inklusive afbrud, genstart og tilbagevej til et gemt snapshot. Ingen ophobning af lukket editor, genafspilning af udkast eller blokering af sunde peers. [Fysisk prøvematrix](tests/operational-recovery.md) udestår.

233 Python-tests og 17 delprøver, 194 Node-tests inklusive Chromium 138 med simuleret HA; ingen spring eller statikfejl. Fælles browsercache hævet; APPC-adresselås uændret. Ingen rigtig OAuth-konto, installationsændring, GitHub Actions eller HACS-release.

## 0.1.76 · 07s: gruppeskift som HA-automatisering

HA-administratoren kan se og forhåndskontrollere gruppen, sende det præcise udvalg og aflæse separate skærmkvitteringer. En tids- eller hændelsesudløst automation har kun adgang via en udtrykkelig, tilbagekaldelig nøgle begrænset til ét LiveBoard og én grupperevision. Kun et fingeraftryk opbevares privat. Gruppeændring eller manglende aktiv administratoradgang stopper nye kørsler. Offline, redigerende og utilgængelige skærme springes over; intet genafspilles. Studio og Live Remote er uændret.

224 Python-tests, 17 delprøver og 193 Node-tests inkl. Chromium 138 med simuleret HA, ingen spring, statik 0. Se [opsætning og fysisk prøve](docs/group-automation.md). Ingen HA-installation, fysisk APPC-prøve, Actions eller HACS-release.

## 0.1.75 · 13 Kalendercenter og cacheløft efter 10

Den almindelige HA-kalender virker uden Google. Navigation følger dag, fire dage, uge eller måned. Fødselsdage, danske helligdage, haltende kilder og heldagsgrænser er kontrolleret. Ved sommertid afvises et ikke-eksisterende klokkeslæt; ved vintertid afvises gentagne, tvetydige klokkeslæt.

Kalenderlæsning og oprettelse kontrollerer aktuel HA-adgang, og kun en konfigureret kalender med læse- og styringsret og understøttet oprettelse får en aftale. Ved ubekræftet gemning kan man tjekke samme kvittering uden at sende oprettelsen igen, også efter en integreringsgenstart. Status er midlertidig og gemmes uden aftaletekst. En kilde, der fejler eller giver afkortede data, vises ikke som en tom kalender.

Manifest, panelnavn og frontend-cache er synkroniseret efter Work1s 10. 217 Python-tests og 17 delprøver, 193 Node-tests inkl. Chromium 138 med simuleret HA, ingen spring og ingen statikfejl. APPC-rutelås og privat Google-visning er uændrede. [Kalenderprøve](docs/calendar.md) og [kameraets døgnprøve](docs/surveillance.md) mangler stadig på den fysiske installation. Ingen installation, Actions eller HACS-release.

## 10 · Overvågningscenter med to streams, spoling og klip

Work1 [a7f6d93](https://github.com/Salvationdk/Tiny-liveboard/commit/a7f6d93747d874ee5cf27af29c4e012c8e731d8b). De eksisterende HA/go2rtc-kilder genbruges. PiP, skift, træk, genforbindelse, frigivelse, hændelser og spoling er prøvet på det rigtige panelmodul med simuleret HA og to bevægelige teststrømme i Chromium. To lokale FFmpeg-optagere er testet med afbrudt proces, genstart og stop. Arkivet bruger præcise segmenttider og tæller igangværende videofiler med i den fælles kvote. Testene dækker huller, udløb, rettigheder, kliplængde, billedindhold hen over segmentskift, afkortede filer og et simuleret døgn med 2.880 segmenter under skiftende lagerloft. Ingen personklassifikation. Fuld lokal kontrol på 6ead2afa efter A.I.O.s 17e bestod med 213 Python-tests, 17 delprøver og 192 Node-tests uden spring. Compileall og statisk kontrol uden fejl. Ingen kendt lokal testfejl. [Vejledningen](docs/surveillance.md) beskriver lagerberegning, reserve og fysisk accept. Næste skridt for A.I.O. er at medtage 10 i næste fælles cacheløft og planlægge fysisk HA/APPC-15DSKP, WebView 96 med to rigtige kameraer, dvale og mindst 24 timers drift. Den prøve udestår. Ingen ændring af 17e eller cacheversion, ingen installation, Actions eller release.

## 0.1.74 · 17e og fælles cacheløft

Studio → Skærme og profiler → Google-konto → Google Kalender på skærm. Hent egne registrerede skærme og tilladte LiveBoards, vælg én af hver, bekræft særskilt og gem. Gemning er revisionsstyret; ved ukendt svar kræves genindlæsning. Standard er fra.

På det valgte LiveBoards almindelige kalenderkort står kun optaget-tider, aldrig titler. Ingen visning i Studio-preview, på en anden forbindelse eller under Live Remote. Fravalg rydder den berørte aktive skærm; ved bruger-/profilskift, mistet forbindelse eller manglende svar ryddes data også. Den almindelige HA-kalender påvirkes ikke. Navngivet board, den aktive, allerede registrerede HA-admin og særskilt kalenderlæseadgang er påkrævet. Intet gemmes i klientlager eller layout.

Manifest, panelnavn og frontend-cache er synkroniseret efter Work1s 09, 11, 12 og 14. 206 Python-tests, 17 delprøver og 191 Node-tests, inklusive Chromium 138 med simuleret HA; ingen spring eller statikfejl. APPC-ruten er uændret. [Rigtig HA/Google- og panelprøve](tests/google-screen-acceptance.md) udestår; ingen installation eller HACS-release.

## 14 · Danske energiperioder og gyldige tilbudskort

Work1 [7824298](https://github.com/Salvationdk/Tiny-liveboard/commit/782429820a403dffe6340fb2738311964145b534). Energicenter med faktisk HA-måling eller pris, dansk kvarterspris, visning af gentagne timer, billigste kommende periode og genindlæsning ved datoskift. Varekort kræver positiv pris, navn, indlæst billede og gyldige datoer. Fejl i én butik skjuler ikke andre butikker. Hele den lokale regression efter 12 og 14 bestod med 204 Python-tests, 17 delprøver og 188 Node-tests uden spring, inkl. Chromium 138 med simuleret HA, 92/96/100 kvarterer, kildesvigt og dansk midnat. Compileall og statisk kontrol uden fejl. Ingen kendt lokal testfejl. Fælles frontendfiler til 17e er urørte. Næste skridt for A.I.O er samlet cacheløft og fysisk HA/APPC-accept af 12 og 14 på WebView 96 med to registrerede skærme, sensorrettigheder, rigtige kilder, touch og dvale. Ingen installation eller release.

## 12 · Nyhedscenter og skærmvalgte driftsmeldinger

Work1 [86663c8](https://github.com/Salvationdk/Tiny-liveboard/commit/86663c86bc2c7b118ba024002c1fb52cfa3ee3f4). Nyhedsuret åbner fuldskærm med lokalt urvalg, kildefilter, læser og arkiv. Driftsmelding fra én valgt HA-sensor er slået fra som standard. Kun administrator vælger registrerede skærme. Serveren kontrollerer aktiv forbindelse, ejer, profil, redigering og læseret. Ingen ændring af fælles frontendfiler til 17e. Lokalt bestod 199 Python-tests og 17 delprøver, compileall, statisk kontrol og to nye Chromium 138-prøver med simuleret HA i 390 og 1024 px. Ingen kendt lokal fejl. Fysisk test med to skærme, rigtig HA, touch og WebView 96 samt fælles cacheløft udestår. Work1 tager nu 14.

## 09 · Infotavle, nattilstand og digital billedramme

Work1 [44f84c5](https://github.com/Salvationdk/Tiny-liveboard/commit/44f84c5035621471d6c5f0091af62d4b65f043c4). Fem redigerbare skabeloner. Billedramme i Studio, fuldskærm og widget med lokale /local/-stier, 5–300 s, pause, pile og fejlhåndtering uden Google. Natdæmpning med valgfrit tidsrum i HA-tidszonen og lokal lagring. Rettet overlap ved kameratilpasning og fejl i sammenklappet mobilvisning. Fuld lokal regression for 11 og 09 bestod efter rettelsen. 189 Python-tests og 17 delprøver, 182 Node-tests uden spring, inkl. Chromium 138 med simuleret HA, 1024 × 600 og 600 × 1024. Compileall og statisk kontrol uden fejl. Én advarsel fra anyio om pytest. Ingen kendt lokal testfejl. Næste skridt for A.I.O er samlet cacheløft og fysisk HA/APPC-accept på Android 9, WebView 96 med rigtige vejrmålinger, radar, to kameraer, nyheder, egne billeder, dvale og læsbarhed om natten.

## 11 · Vejrcenter med gyldige målinger og prognoser

Work1 [1f94380](https://github.com/Salvationdk/Tiny-liveboard/commit/1f94380ddbbefff857eec12b787e3c9fe4911bfb). Kort, detaljer og statuslinje håndterer gamle eller manglende observationer og nulmålinger. To timers grænse som ved DMI. Udløbne prognoser og tavst genbrug efter fejl er fjernet. Fire vejrtests inkl. Chromium 138 med simuleret HA, ikoner, radar og fejl bestod. Statisk kontrol gav 0 fejl, pytest 187 bestået og 17 delprøver. Ingen kendt lokal testfejl. Fysisk HA/APPC med WebView 96 samt fælles cacheløft udestår. Work1 fortsætter direkte til 09.

## 17d · privat Google Kalender-skærmrute

En registreret skærm kan hente optaget-intervaller på sin aktuelle HA-forbindelse, når den aktive administrator er den tilknyttede ejer og udtrykkeligt har valgt netop skærmen og LiveBoardet. Rettigheder, session, board og samtykke genkontrolleres under læsning. Andre skærme, genforbindelse midt i svar, deaktivering og profilskift giver ingen data. Kun tidsrum, aldrig aftaletitler eller Google-ID. Ingen datacache; én læsning ad gangen og mindst 60 sekunders pause pr. ejer.

16 nye rutescenarier med simuleret HA og Google. Samlet: 187 Python-tests og 17 deltests; 150 Node-tests bestod, 21 frivillige browserprøver ikke kørt ved denne serverændring; statik 0. Ingen frontend-, versions- eller installationsændring. 17e skal tilføje Studio-valg og panelvisning. Ingen reel OAuth-prøve endnu.

## 0.1.73 · 07r.2: fællesskift i Studio

**Studio → Skærme og profiler → Kontrolcenter → Skift skærmgruppe**: vælg gruppe og LiveBoard, se status pr. medlem, og send kun med en særskilt knap. Før afsendelse genindlæses grupperevision og skærmstatus. Offline, optagede eller utilgængelige medlemmer, denne lokale Studio-skærm og medlemmer hvis profil er ændret skifter ikke. En skærm, der ikke stod klar i forhåndskontrollen, tilføjes aldrig til det sendte hold. Ved ændret grupperevision skal admin hente nyt gruppevalg.

Hver skærm får særskilt anmodnings-ID. Kun samme skærms matchende kvittering bliver vist som bekræftet. Udløb eller tabt svar er ikke succes; der genafspilles aldrig en kommando. Lukning af Studio, faneskift, Live Remote eller afbrudt forbindelse afslutter lokal overvågning. Ingen layoutgemning eller serverændring.

171 Python-tests, 17 deltests, 171 Node inkl. 21 Chromium 138-prøver, statik 0. Fælles skift gennem rigtig Studio-UI prøvet med både touch og en stor browser, én bekræftet, én ubekræftet og én offline skærm. [Fysisk accept](tests/group-switch-acceptance.md) udestår. Google 17d fortsætter særskilt.

## 0.1.72 · 07r.1: skærmgrupper i Studio

I Studio → Skærme og profiler → Kontrolcenter → Skærmgrupper kan administrator oprette, omdøbe, tilføje/fjerne medlemmer og fjerne grupper med separat bekræftelse. Offline skærme kan vælges; en ikke længere registreret skærm kan fjernes fra gruppen. Ændringer kræver aktivt valg og aktuel serverrevision. Konflikt eller ubekræftet svar rydder kladden og kræver genindlæsning; lukning og Live Remote nulstiller gruppeeditoren. Ingen skærm slettes, skifter board eller gemmer layout ved gruppestyring.

171 Python-tests, 17 deltests, 166 Node (inkl. 21 Chromium 138-prøver), statisk kontrol. Browserprøverne åbner eksisterende Studio og opretter/fjerner via tastatur/mus eller touch. Android 9/WebView 96 og fysisk HA/APPC er ikke testet. Næste 07r.2: frisk gruppe/skærmforhåndskontrol, eksplicit skift og én kvittering pr. skærm.

## Efter 0.1.71 · 07q: serverstyret gruppeskift

Admin-WebSocket `tiny_liveboard/control_group_switch` tager `group_id`, gruppelistenes `revision`, `board_id` og `expected_profiles` (skærm-ID til sidst viste profil; tom profilnøgle er gyldig). Hele anmodningen afvises ved forældet grupperevision, ukendt board eller fremmed skærm-ID. Kun gemte, udtrykkeligt valgte medlemmer behandles, hver med aktuel adgang og normal enkelt-skærmsvalidering.

Svaret har `group_id`, `revision`, `board_id` og `results`. Hver række er enten `requested` med sit eget `request_id` eller `blocked` med en begrundelse. En anmodning kan kun bekræftes af sin skærms aktuelle forbindelse. Studio skal hente den enkelte kvittering med den eksisterende `control_status` og må ikke tolke `requested` som et fuldført skift. Ingen kø eller genafspilning for afviste mål, og ingen samlet succes ved delvis levering. Der er endnu ingen Studio-knap til gruppeskift.

171 Python-tests, 17 deltests, 141 Node-tests og statisk kontrol bestod. 21 valgfrie browserprøver ikke kørt. Ingen fysisk APPC, HA-installation, cache- eller versionsændring.

## Efter 0.1.71 · 07p: privat lagring af skærmgrupper

Oprettelse, redigering og fjernelse af op til 32 navngivne grupper med 1–16 registrerede skærme. Det private lager er adskilt fra skærmregisteret og bruger revisionskontrol, så forældede redigeringer og dubletnavne afvises. Listen indeholder kun gruppe-ID, navn og skærm-ID'er. Offline skærme kan indgå, men påvirkes ikke af redigering. Allerede gemte medlemmer med midlertidigt ukendt ID på serveren bevares og skal springes over ved et senere gruppeskift. Ingen ændring af eksisterende enkeltstyring, Live Remote, version eller cache.

Admin-WebSocket: `control_groups` henter listen. `control_group_save` kræver `revision`, `name`, `members` og eventuelt eksisterende `group_id`; `control_group_remove` kræver `revision` og `group_id`. Begge skrivekommandoer returnerer ny revision og liste. Ingen gruppefan-out eller Studio-knap endnu. 159 Python-tests, 17 deltests, 141 Node-tests og statisk kontrol bestod; 21 valgfrie browserprøver blev ikke kørt.

## Efter 0.1.71 · 18a: driftsprøver og tilbagevej

A.I.O. overtog den åbne testpakke fra Work2. Fem sammenhængende prøver dækker koldstart, genforbindelse uden genafspilning af gamle ordre-id'er, gemmefejl, timeout og HASwitch med simuleret Home Assistant-tjenesteregister. 145 Python-tests, 17 deltests og 141 Node-tests bestod; 21 browserprøver ikke kørt. Ingen ændring i driftskode, cache eller version. [Prøver og tilbagevej](tests/operational-recovery.md). Faktisk Home Assistant-servicekontekst, fysisk APPC og 24-timers accept er åbne.

## Efter 0.1.71 · 17c.1: korrekt kalenderdækning

Læs højst tre sider à 20 kandidater i samme 48-timers vindue. Kun et komplet tomt svar betyder ledig; et afkortet svar må ikke vises som ledig. Afbrudt adgang og leverandørfejl frigiver ingen data. Der vises fortsat højst 20 optaget-intervaller uden aftaledetaljer. Ingen nye Google-tilladelser eller panelkobling endnu.

140 Python-tests og 17 deltests, 141 Node-tests og statisk kontrol bestod. 21 valgfrie browserprøver ikke kørt. Før fysisk accept: kontrollér den registrerede APPC's almindelige HA-konto, ikke kun admin-Studio; hvis de to ejere er forskellige, bevar HA-kalenderen som fallback uden at give panelet nye rettigheder.

## Efter 0.1.71 · 17c: privat serverlæsning til optaget-tider

Den ikke-offentlige serverindgang beder kun om bekræftede, optagede intervaller til de næste 48 timer, maks. 20. Det forespurgte feltudsnit indeholder ikke titler, noter, deltagere, sted eller aftale-ID. Særskilt serverbekræftet sessionskontrol køres før tokenfornyelse, før kalenderkald og efter svar. Det private valg kan deaktiveres under netværkskald uden at vente; et eventuelt svar fra det gamle valg bliver ikke anvendt.

131 Python-tests, 17 deltests og 141 Node-tests bestod. Statiske kontroller: 0 fejl; 21 valgfrie Chromium-prøver ikke kørt i denne serverrunde. Ingen offentlig WebSocket, cacheændring, rigtig Google-prøve, installation eller panelvisning. Den næste tilkobling skal selv udlede aktuel HA-ejer, registreret skærm og board fra tjenestens live data.

## Efter 0.1.71 · 17b: privat tildeling af Google Kalender-visning

Kalendervisning kan aktiveres eller fjernes via dedikerede admin-handlinger i den eksisterende Google WebSocket. Tildelingen er som standard slået fra og ligger udelukkende i integrationens private Google-lager, ikke i layout eller eksport. Gemning håndhæver aktuel revision, aktiv administrator, kontosamtykke og den samme ejers registrerede skærm. Afkobling sletter tildelingen; hellere kræve nyt valg end genaktivere efter frakobling. Svar indeholder kun revision, status og valgte board-/skærm-ID'er.

126 Python-tests, 17 deltests, 141 Node-tests og statisk kontrol bestod. 21 opt-in browserprøver ikke kørt i denne runde. Der er endnu ingen Studio-knap, visningsendpoint, rigtig Google-prøve, installation eller ændring af frontendversion.

## 0.1.71 · Mediecenter, redigerbart mediekort og Lovelace-forhåndsvisning

Work1s 08b, 15a og 15b er samlet med 15c i samme frontendversion. Vælg en tilgængelig afspiller i Studio-mediecentret for at indsætte et almindeligt mediekort i layoutudkastet. Kortet kan flyttes og fortrydes. Det gemmes og afspilles ikke automatisk; indsættelse er blokeret under Live Remote og ved mistet adgang. Skift mellem fuldskærm og Studio bevarer ellers udkastet. Manifest, panelregistrering og frontend-cache er synkroniseret; APPC-adresselåsens version 3 er uændret.

162 Node-tests, heraf 21 Chromium 138 med simuleret Home Assistant, 118 Python-tests og 17 deltests bestod. Statisk kontrol: 0 fejl. Ingen Actions, HACS-udgivelse, fysisk test eller installation. HA-serviceaccept, grupper og fysisk afspilning udestår.

## 15b · Mediecenter i fuldskærm på panel og i Studio

Work1 [816edf2](https://github.com/Salvationdk/Tiny-liveboard/commit/816edf2ebeebc6d23505e1d8b4cb57e06497f840). 08b → 15a → 15b afsluttet. Åbn ♫ Medier på panelet eller i Studio → Layout → Forhåndsvisning. Tilbage og Escape bevarer layout, udkast og aktiv Live Remote. [Vejledning](docs/media-center.md). Fem nye Chromium-prøver med simuleret HA dækker 320/390/1024 px, touch, Enter, retur, coverfejl, lokale coverbilleder, afvist handling, fjernede enheder, understøttede funktioner og ingen afspilning ved åbning. Efter rettelse af to forventninger til teksten “Afspiller nu” bestod 161/161 Node-tests inklusive 20 Chromium 138-prøver, 118 Python-tests og 17 deltests. Ingen overspring. Statisk kontrol gav 0 fejl. Én udfasningsadvarsel i AnyIO. Server, HA-autorisation og cacheversion uændret. Næste trin for A.I.O er samlet frontendversion og afprøvning på rigtig HA med fysiske afspillere og APPC/WebView 96. Ingen Actions, HACS eller installation.

## 15a · Mediecenter til Home Assistant

Work1 [fd74f80](https://github.com/Salvationdk/Tiny-liveboard/commit/fd74f80ba97c561e0c3fcab2cface7869fdaea61). Isoleret visning og adapter til media_player med status, titel, lokalt HA-cover, afspil/pause, lydstyrke og kilder efter enhedens funktioner. Hver kommando kontrolleres mod aktuel HA-tilstand. Ingen automatisk afspilning, nye konti eller direkte medieserver. 11/11 målrettede prøver bestod, heraf én i Chromium 138 med simuleret HA. Tom liste, offline, manglende funktioner, fjernet adgang, afvisning og dobbelttryk er testet. Rigtig HA og fysisk APPC udestår. Fortsætter til 15b.

## 08b · Betjen kort og vend tilbage til placering

Work1 [281303a](https://github.com/Salvationdk/Tiny-liveboard/commit/281303ab64d0adc1906c3f4193ce6c8504f55e04). 08a-fundet er rettet. Afprøv kort frigiver tryk og tastatur. Redigér placering gendanner lagvalg og træk med udkastet i behold. Ved mistet administratoradgang eller skift af bruger lukkes editoren og det ugemte udkast. 12/12 Lovelace-prøver bestod, heraf syv i Chromium 138 med simuleret HA, inklusive touch 320/390 px, klik 1024 px og direkte tilbagekaldt adgang. De 15 Studio-kontrolprøver med Live Remote bestod også. Syntaks og diff kontrolleret. Fysisk HA/APPC udestår. Fortsætter til 15a.

## Efter 0.1.70 · 08a · Lovelace-kort i Studio og på skærmen

Work1 leverede [e6df111](https://github.com/Salvationdk/Tiny-liveboard/commit/e6df111c5059d4883620bf5ce2c5fa83e7ecdab0). [Vejledningen](docs/lovelace-compatibility.md) beskriver mobilmål, rettigheder og fysisk accept. Kortvælgeren springer ugyldige sektioner over, rydder tidligere valg ved afvist adgang og har trykflader på mindst 44 × 44 CSS-pixels på de afprøvede flader. Kopierede visninger bruger en enkel lodret stak med særskilt fejlvisning og genforsøg for hvert kort. Oprettelsesfejl og synkrone fejl ved opdatering af HA-data stopper ikke nabokortene. Stakke med ekstra indstillinger håndteres fortsat samlet af HA. Allerede registrerede custom cards undgår unødvendige opslag. Ressourcelister deles kun mellem samtidige opslag på samme HA-forbindelse.

11 målrettede prøver bestod, heraf seks i Chromium 138 med den faktiske Studio-kortvælger eller panelkode og simuleret HA-kortmotor. De dækker 320 × 844, 390 × 844 og 1024 × 600, herunder JSON-kopiering uden structuredClone, native kort, et registreret custom card, et testmodul, adgangsafvisning og isoleret genforsøg. Fuld lokal regression gav 144 Node-tests inklusive 13 browserprøver, 118 Python-tests og 17 deltests. Ingen fejl eller oversprungne prøver. Én udfasningsadvarsel i AnyIOs pytest-plugin. Statisk kontrol gav 0 fejl.

**Åbent fund til A.I.O.** Ved 390 px i Chromium opfangede værten klik under **Afprøv kort**. Klassen .preview-board beholder pointer-events sat til none i display.js. Enter i forhåndsvisningen og touch på selve panelet virkede. Ret og test skift mellem afprøvning og placering særskilt. Rigtig HA, konkrete HACS-kort og fysisk APPC/WebView 96 er endnu ikke afprøvet. Ingen ændring af fælles cache eller udgivelse.

## Efter 0.1.70 · 17a: privat Google Kalender-model til panel

Uden et udtrykkeligt privat valg for ét stabilt board og én registreret skærm frigives ingen data. Den aktuelle HA-session skal fortsat have adgang til boardet og høre til samme aktive, godkendte Google-ejer. Et kontoskift, frafaldet samtykke eller mistet skærmforbindelse kræver ny kontrol. Første visningsform kan kun levere op til 20 optaget-intervaller, ikke aftaletitel, beskrivelse, sted, gæster eller kontoidentitet.

21 nye Python-tests; samlet 118 Python, 17 deltests og 126 Node bestod, fem plus to frivillige browserprøver blev ikke kørt i denne isolerede modelrunde. Statisk kontrol: 0 fejl. Ingen runtime, cache, netværkskald, private kalenderoplysninger eller HA-installation ændret.

## 0.1.70 · 07o: samlet version med fjernskift af én skærm

Manifest, panelnavn og frontendens cacheversion er nu synkroniseret. APPC-adresselåsens særskilte version 3 er ikke ændret. Work1s Studio-kontroller og den særskilte skærmkvittering ligger nu under samme version. README beskriver skærmvalg og håndtering af ubekræftede skift.

133 Node-tests (inklusive syv Chromium 138-prøver med testdata), 97 Python-tests og 17 deltests bestod; statisk kontrol: 0 fejl. Pakken omfatter lokale service- og gruppeprøver, men ikke rigtig HA-serviceafvikling, gruppeintegration i Studio eller fysisk Android 9/WebView 96. Ingen GitHub Actions, HACS-udgivelse eller installation.

## Efter 0.1.69 · 07n · Fjernskift fra Studio

Work1 har koblet 07j til **Studio → Skærme og profiler → Kontrolcenter**. Vælg en registreret skærm og et LiveBoard fra de ID'er, som både den aktuelle konfiguration og skærmens adgangsliste indeholder. Før afsendelse kontrollerer Studio skærmens status, Live Remote-lås, profil og adgang igen. Serveren kontrollerer fortsat den forventede profil. Afvisning kræver et nyt valg.

Én Studio-session sender højst én anmodning ad gangen og gentager kun statusopslag. “Sendt” afventer en særskilt kvittering med samme skærm og anmodnings-ID. Kun `applied` giver “Skift bekræftet”. Ventetiden fra afsendelse er højst 17 sekunder inklusive serverens 15 sekunder. Ved manglende eller forkert kvittering vises “Skift ikke bekræftet”. Studio henter skærmstatus igen og nulstiller boardvalget. Fejl ved genindlæsning spærrer næste skift og bevarer resultatet. Lukning afbryder ventetiden, og gamle svar kan ikke opdatere en ny editor.

På 891357a med 07n-rettelser bestod `python scripts/test-local.py` med 97 Python-tests, 17 deltests og 133 Node-tests uden fejl eller overspring. Der kom én udfasningsadvarsel fra AnyIOs pytest-plugin. `python scripts/check_local.py` gav 0 fejl. De 20 målrettede tests omfatter to prøver af det faktiske Studio-panel i Chromium 138 med simuleret Home Assistant, touch ved 390 × 844 og tastatur ved 1280 × 844. Blandt de afprøvede forløb er dobbeltklik, adgangstab, profilkonflikt, Live Remote, timeout, forsinkede svar og luk/genåbn. Alle syv browserprøver indgår i Node-tallet.

**Næste trin** er A.I.O.s samlede cache- og versionsløft og derefter accept på rigtig Home Assistant med fysisk APPC/WebView 96. Kontrollér billedskift, manglende kvittering, genforbindelse uden genafsendelse og start/annullering af Live Remote. Skærmkvitteringen dokumenterer klientens svar. Fysisk billedoutput er endnu ikke verificeret. Ingen release eller installation.

## Efter 0.1.69 · 07i: særskilt skærmkvittering

Et fjernskift får et særskilt anmodnings-ID. Den aktive målskærm skal både gennemføre ID-korreleret `client_switch` og anvende layoutet lokalt før kvittering. Bestillerens status adskiller `requested`, `applied` og `timeout`. Udløb, anden skærmforbindelse og anden bestiller kan ikke rapportere et gennemført skift. Dette er klientens kvittering, ikke en måling af fysisk billedoutput eller kamerafeeds.

90 Python, 17 deltests og 106 Node bestod; fem frivillige Chromium-prøver blev ikke kørt. Statiske kontroller bestod. Skærmknap, HA-service, gruppeintegration, versionsløft og fysisk prøve udestår.

## Efter 0.1.69 · 07h: RemoteSwitch på modtagerskærmen
Skærmen læser frisk, adgangsfiltreret konfiguration og sender sit normale `client_switch` med forventet profil og stabilt board-ID. Serveren kontrollerer også ID'et lige før skiftet; ældre klienter kan fortsat skifte uden ID. Direkte URL-valg, Live Remote/Studio, profilkonflikt eller forbindelsesbrud kan afvise skiftet uden at lægge en kommando i kø. Et accepteret skift fungerer som manuelt valg.

87 Python-tests, 17 deltests, 103 Node-tests og statisk kontrol bestod. Fem frivillige Chromium-prøver blev ikke kørt i denne runde. Separat kvittering til afsender, knapper, HA-service, versionsløft og fysisk APPC/WebView-prøve udestår. Ingen installation eller udgivelse.

## Efter 0.1.69 · 07g: RemoteSwitch serverkontrol

Work1s serverhandlers for snapshot og fjernskift får ti lokale regressionsprøver med simuleret Home Assistant WebSocket. De dækker administratorkrav, målskærmens faktiske adgang, offline, aktuel Live Remote-lås, forældet profil og fjernet board-adgang. En godkendt anmodning leveres kun til målskærmens forbindelse; den ændrer ikke den registrerede profil, før klienten bekræfter via den normale skiftevej.

84 Python-tests, 17 deltests og 99 Node-tests bestod; fem browserprøver var ikke kørt i denne serverrunde. Statisk kontrol: 0 fejl. Skærmmodtagelse, kvittering, gruppekommandoer, service og rigtig HA/APPC udestår.

## 0.1.69 · 06e: samlet cacheversion

Rotation, EventSwitch og Work1s læseoversigt under **Studio → Skærme og profiler** ligger nu under samme frontendversion. Manifest, panelregistrering og modulhenvisninger er synkroniseret; APPC-adresselåsens særskilte version 3 er uændret. En ny test kontrollerer relative modulimports, så en fremtidig version ikke blander gamle og nye moduler. 07d's rene testmodul blev rettet til lokal indlæsning uden at ændre autorisationslogikken.

74 Python-tests, 17 deltests og 101 Node-tests (inklusive fem særskilte widgetprøver i Chromium 138) bestod. Statisk kontrol: 0 fejl. Kontrolcentrets visning er endnu ikke afprøvet i rigtig Home Assistant. Ingen HACS-release eller installation; fysisk APPC/Android 9/WebView 96, fuld 06-accept og 07-styring udestår.

## Efter 0.1.68 · 06d: regression af samlet skiftelogik

Tre prøver af de faktiske displaymetoder med simuleret Home Assistant-forbindelse og kontrolleret tid verificerer, at EventSwitch afbryder rotation og ved udløb bruger den nu gældende TimeSwitch; at Live Remote og manuelt valg kasserer hændelser i stedet for at sætte dem i kø; og at et afvist skift ikke vises, heller ikke ved genforbindelse, før en frisk autoriseret konfiguration og reel state-overgang er modtaget.

På `931ace8` plus de tre nye prøver bestod 71 Python-tests, 10 deltests og 101 Node-tests (inklusive fem særskilte widgetprøver i Chromium 138). Statisk kontrol: 0 fejl. Dette er ikke udførelse af hele browsermatrixen eller fysisk HA/APPC-accept. Ingen runtime- eller cacheændringer. Efter 07c skal den samlede kode genprøves før et koordineret cacheløft.

## Efter 0.1.68 · 06c-klient: hærdet rotationsafspilning

Bekræftet rotation bevares ved almindelig genlæsning, men ikke når profilen forsvinder fra den filtrerede konfiguration. Serverafvisninger gentages ikke på hvert tick; Live Remote og eksplicitte valg kan holde rotationen tilbage. 59 Python-tests, 10 deltests, 78 Node-tests og statiske kontroller bestod. Work1s serverlagring er inkluderet i regressionen; delpakken ændrer ikke serverens kode eller cacheversion. Studio og fysisk accept udestår.

## 0.1.68 · pakke 05b: skift LiveBoard manuelt

På panelet kan man bruge **LiveBoard**, vælge en tilladt profil eller stryge i menuens særskilte felt. **Følg automatisk** giver valget tilbage til den eksisterende tidsstyring, og genindlæsning gør det samme. Kiosk begrænses som før. Serveren afviser skift ved manglende adgang, forældet profil eller aktiv Live Remote-redigering. 53 Python-tests, 10 deltests, 54 Node-tests og statiske kontroller bestod. Afprøvning i rigtig browser/HA/APPC udestår.

## 0.1.67 · pakke 04c: layoutskabeloner i Studio

Under **Studio → Layout → Layoutskabeloner** vises en skitse af det valgte layout i stående eller liggende format. **Anvend i udkast** erstatter kort og placeringer lokalt, og **Fortryd** fører tilbage. Gemning er særskilt, og knappen er inaktiv under Live Remote-redigering. TimeSwitch og dens uafhængige ugeplansgemning er uændrede. 52 Python-tests, 10 deltests, 50 Node-tests og statiske kontroller bestod. Visuel test i browser og på fysisk HA/APPC udestår.

## 0.1.66 · 05a · TimeSwitch i Studio

**Skærme og profiler → Automatiske profilskift · TimeSwitch** viser syv dage, skærmens faste valg, den planlagte profil nu og forklaringer ved overlap. En dagsrække kan åbnes for præcise intervaller. Regler kan prioriteres pr. skærm. **Gem kun skærmplan** tager udgangspunkt i den gemte konfiguration med kontrol af revisionen. Ufærdige layoutændringer gemmes ikke med. Eksisterende skærmlinks, lagring og eksplicitte board-links er bevaret.

Lokale test på grundlag af 04b og den fælles opgaveliste bestod med 52 Python-tests, 10 deltests, 47 Node-tests og statisk kontrol. Python viste en advarsel fra AnyIO om en udfaset pytest-type. Chromium 138 med simuleret HA dækkede 16 skærmstørrelser, regelrækkefølge på to skærme, redigering af tider og dage, fortryd, konflikt, separat og fælles gemning samt Live Remote. Selve panelets profilvalg blev kontrolleret ved syv simulerede skift og tidspunkter. Node-test dækker bl.a. midnat og begge danske sommertidsskift.

Rigtig HA, fysisk telefon, APPC med WebView 96 og reel Google OAuth udestår. 05b omfatter menu og swipe. Skabeloner fra 04b koordineres separat med A.I.O.

## Efter 0.1.65 · pakke 04b: skabelondata klar til Studio

Fire redigerbare skabeloners layoutdata er klar i stående og liggende format uden kamera-/nyhedsoverlap. De ændrer ikke det eksisterende udkast, enhedstildelinger eller kilder ved opbygning. 52 Python-tests, 10 deltests, 42 Node-tests og statiske kontroller bestod. 48 kombinationer blev godkendt af integrationens layoutvalidator. Skabelonerne er ikke brugervendte endnu: Studio-tilkoblingen hører til 04c efter 05a.

## 0.1.65 · pakke 04a: fire redigerbare designforvalg

Studio viser **Neon Blue**, **Purple Glass**, **Emerald Tech** og **Midnight**. Vælg et forvalg for at redigere i udkastet, og brug Tilpas paletten til egne farver. Gamle temaer, layouts og Live Remote Studio er uændrede. 52 Python-tests, 10 deltests, 38 Node-tests og statiske kontroller bestod; browsergengivelse af de nye temaer og fysisk HA/APPC-test udestår.

## 0.1.64 · pakke 03b · præcis placering og lag i Studio

Vælg også overlappende Lovelace-kort og widgets fra laglisten i forhåndsvisningen. Flyt dem med touch eller tastatur i trin på 0,1 %, 1 % eller 5 %. Skjulte lag opfanger ikke tryk på elementerne bagved. Et afbrudt træk bevarer muligheden for at gentage. Fortryd og gentag gendanner også det valgte lag og ufærdige elementer. Live Remote og gemte layouts anvender fortsat kun konfigurerede elementer.

Lokalt bestod 52 Python-tests, 10 deltests, 35 Node-tests og statisk kontrol. Python viste én advarsel fra AnyIO om en udfaset pytest-type. En separat lokal browserprøve i Chromium 138 med simuleret Home Assistant dækkede fire sektioner ved 16 skærmstørrelser fra 320 × 568 til 1920 × 1080. Ingen målt vandret overskridelse i de undersøgte hovedområder. Ved 640 × 360 voksede redigeringsområdet fra 93 til 197 px i højden. Prøven omfattede kortvalg, lag, trin, afbrudt touchtræk, tastatur, lås, skjul, udkast og simuleret live-gem og annullering.

Virkelig Home Assistant, fysisk telefon, APPC med Android 9 og WebView 96 samt Google OAuth er ikke afprøvet her. Næste opgave er 04a.

## 0.1.63 · pakke 03a: Studio på smalle skærme

Åbn Layout og skift mellem **Forhåndsvisning** og **Indstillinger** på smalle flader. Samme udkast, gemmeknap og Live Remote-session fortsætter. På brede flader er visningerne fortsat side om side. En ugyldig widget åbner indstillinger ved gemning. Lokalt bestod 52 Python-tests, 10 deltests, 32 Node-tests samt statiske kontroller; visuel test i browser, fysisk telefon/APPC og reel HA er ikke udført.

## 0.1.62 · pakke 02d: fælles valg af visningsprofil

Panelet bruger samme læsemodel til board-link, gammel profil, tidsplan og registreret skærm. Samme prioritet og fallback; et manglende board oprettes ikke igen, og læsemodellen ændrer ikke lagrede layouts eller Live Remote-patches. Lokalt bestod 52 Python-tests, 10 deltests, 29 Node-tests samt statiske kontroller. Fysisk HA/APPC-test udestår. Næste: 03a, responsiv betjening i Studio.

## 0.1.61 · pakke 02c: omdøb et gemt LiveBoard

Omdøb det synlige navn fra Dashboardprofiler. Eksisterende board-link, profilnøgle, skærmtildelinger, tidsplaner, rettigheder og Live Remote-justeringer ændres ikke. En editor med en forældet revision skal genåbnes. Verificeret lokalt; rigtig HA-/APPC-test udestår.

## 0.1.60 · pakke 16c: genforbindelse til Google Kalender

Et afvist Google-kalendersamtykke kan fornyes i Studio med samme konto. Netværks- og almindelige serverfejl behandles ikke som udløb. En afbrudt fornyelse ændrer ikke den eksisterende tilknytning. README beskriver Google Cloud-målgruppe, syv dages udløb i External Testing og grænserne for Personal mode. Ingen ændring af HA-kalendere, skærmadgang eller Live Remote Studio.

Lokale kontroller: 50 Python-tests, 10 deltests, 22 Node-tests og statisk kontrol bestod. Kun simuleret Google, ingen reel HA-/APPC-installation eller kontotilknytning.

## 0.1.59 · pakke 16b: privat forhåndsvisning af Google Kalender

**Studio → Skærme og profiler → Google-konto → Godkend læseadgang til Google Kalender** bruger den almindelige browser og separat, frivilligt samtykke. Tilbage i Studio: tjek kontostatus, bekræft kontoen og vælg **Se de næste 14 dage**. Ved udvidelse af en eksisterende forbindelse accepteres kun samme Google-konto. Google Calendar API skal være slået til i OAuth-projektet. Se [Googles dokumentation for adgang og API](https://developers.google.com/workspace/calendar/api/v3/reference/events/list).

Forhåndsvisningen viser op til 20 aftaler fra den primære kalender. Den læser kun titler og starttidspunkter, uden at gemme aftaledata, ændre aftaler eller give skærme, Gmail eller Drev adgang. HA-kalendere og Live Remote Studio er uændrede. Rigtig kontotilknytning og panelvisning er endnu ikke verificeret. Lokale kontroller bestod: 49 Python-tests, 10 deltests, 21 Node-tests og statisk kontrol. Google blev simuleret.

## 0.1.58 · pakke 16a: frivillig Google-kontotilknytning

**Studio → Skærme og profiler → Google-konto** åbner Tiny LiveBoards kontostyring. Indtast en Google OAuth-webklient og dens registrerede HTTPS-returadresse; brug den almindelige browser til samtykke. Tilbage i Studio: tjek kontostatus og bekræft den viste konto, før den gemmes. HA-login, panel og eksisterende HA-kalendere er uændrede.

Første trin forbinder og frakobler en konto. Det beder kun om kontoidentitet og mailadresse, ikke adgang til mails, Drev eller kalender. Klienthemmelighed og token ligger i separat privat HA-lagring pr. administrator og findes ikke i dashboardets indstillinger, frontend-svar eller layoutbackup. Frakobling fjerner den lokale tilknytning og forsøger tilbagekaldelse hos Google. Hvis det ikke kan bekræftes, vises en særskilt besked.

Lokalt bestod 48 Python-tests, 10 deltests, 20 Node-tests samt syntaks/modulcheck. Dækket: oprettet flow med en simuleret Google-udbyder, éngangsstate, PKCE, udløb, annullering, separat ejer og samtykke, private svar, frakobling samt registrering af HA-rute og admin-krav. Aktiv HTTPS-adresse, rigtig Google OAuth-klient og reel kontotilknytning i HA er endnu ikke afprøvet.

## 0.1.57 · pakke 02b: vælg LiveBoard pr. registreret skærm

I Studio vælges målskærmen, derefter **LiveBoard til målskærmen** og **Gem skærmens LiveBoard**. Valget gemmes for skærmens registrerede browser-ID og anvendes via det almindelige Tiny LiveBoard-panel. Eksplicitte `?profile=`, `?board=` og et aktivt valg fra den gamle `?screen=`-rute har fortsat forrang. Valget kan fjernes, så den gamle plan eller standardvisning bruges. En ikke-tilladt profil vises ikke.

Kontrol på serveren kræver administrator til ændringen, tjekker målskærmens brugeradgang og afviser en forældet konfiguration. Ændringer går gennem det eksisterende revisionsforløb, og den almindelige fjernredigeringsprotokol er uændret. Lokalt bestod 44 Python-tests, 10 deltests, 20 Node-tests, syntaks og modulreferencer. Fysisk APPC og reel flerklienttest på HA udestår. Sikker omdøbning er ikke med i 02b.

Google-kontotilknytning er næste selvstændige udviklingsspor. Intet Google-login eller kontoopsætning er udført i denne pakke.

## 0.1.56 · pakke 02a: LiveBoard-links

Gemte profiler får et serverudstedt ID, som bevares ved genstart og ændring af layout. Studio kan åbne den valgte gemte profil med **Åbn dette LiveBoard**. Det samme link kan bruges på flere skærme. Ældre `?profile=`- og `?screen=`-links, ugeplaner, skærmtildelinger og fjernredigering fortsætter som før. Serveren sender kun ID'er for profiler, den enkelte bruger allerede må se.

Lokalt bestod 43 Python-tests, 10 deltests, 19 Node-tests samt syntaks- og modulcheck. Dækker ældre konfiguration, gentagen indlæsning, to skærme, redigeret layout, afvisning af ukendte ID'er og filtrering af begrænsede profiler. Fysisk APPC og reel flerklienttest i HA udestår.

Dette er kompatibilitetslaget. Det indfører ikke komplekse skærmgrupper, en omdøbningsfunktion eller et særskilt layoutlager. Et ældre backupformat uden ID'er kan åbnes; links til et nyt importeret board kan få nyt ID. For en ikke fundet eller ikke tilladt board-identitet anvendes samme fallback som for almindelig visning.

## 0.1.55 · arbejdspakke 01: fundament

Udgangspunkt: main `f33b767`, manifest 0.1.53. Dette er udviklingskode, ikke en HACS-udgivelse. [Hovedplanen](MASTER_PLAN.md) er arbejdsspecifikationen; [TASKS.md](TASKS.md) har næste afgrænsning.

| Område | Kortlagt på main |
|---|---|
| Studio, profiler og remote | Layout/lag, widgetredigering, profiler, viewport-preview, enhedsregistrering og forbindelsesejede Live Remote-sessioner findes. Selvstændige LiveBoards, stabil kobling mellem board og skærm samt komplet mobilflow er ikke færdige. |
| Skift, rotation og styring | Ældre skærmtildelinger og ugedags-/tidsregler i `board-layout.js`. Eksisterende remote layoutredigering er ikke det samme som fuld RemoteSwitch. Samlet EventSwitch, rotation, gruppe- og HA-styring er ikke implementeret som i planen. |
| Visninger og medier | Vægpanel og flere væg-/detaljevisninger i `wall.js`; kameraarkiv, nyheder, kalender, vejr/radar, energi/tilbud og HA-enhedsbetjening findes. Ikke et komplet bibliotek af særskilte redigerbare LiveBoards. Kameramedier og HA-medieknapper er ikke et fuldt Mediecenter. |
| Google | `agenda.py` genbruger HA-kalendere. `drive.py` har en særskilt, eksisterende uploadkø; der er ikke en fælles selvstændig Google-kontotilknytning med service- og skærmrettigheder. |
| Stabilitet | Versionsstyret frontend, lokal validering, migrationsfunktioner og serverbaseret autorisation findes. Fysisk APPC/WebView 96 og 24/7-test er stadig særskilte verifikationer. |

Denne pakke tillader Studio på en låst APPC uden at ændre Home Assistants adgangskontrol eller Live Remote Studio-protokollen. Versionsnøgler for manifest, panel og frontend er samstemt. Profiler/layout testes ved import af de rigtige kildefiler efter modulopdelingen.

Lokalt: 40 Python-tests, 10 deltests og 18 Node-tests bestod. Syntaks og modulreferencer bestod. Test af adresselåsen bruger simuleret browserkontekst, ikke en fysisk APPC.

Udgangspunkt: `38e7d18`, version 0.1.18.

## 0.1.50 – enklere vægpanel

- Fjern madplan, indkøbsliste, familieopslag, radiogenveje og panelet til netradio og TV-lyd. Fjern de tilhørende API-kald. Opdateringen sletter ingen eksisterende datafiler.
- Vis varekort i fuld bredde med butik, søgning, kategorier og gyldighed. Bevar `Hjem & enheder` til enhedsbetjening og kameraets lydknap.
- Lokalt bestod 39 Python-tests, 10 deltests og alle JavaScript-kontroller. En DOM-prøve med simuleret Home Assistant kontrollerede varekort, fuld tilbudsvisning og den forenklede topbjælke.

## 0.1.49 – vægpanelets nye referencevisninger

- Implementeret. `household.py` lagrer opslag og retter pr. profil med autentificeret, autoriseret WebSocket-adgang. `shopping.py` kan tilføje flere ingredienser atomisk til brugerens egen liste. `wall.js` viser madplan, opslag, QR-indgang og lydstyring, og genbruger aktuelle butikstilbud og Home Assistants afspillere.
- Implementeret. Vægstatus viser konfigurerede sensorer, næste kalenderaftale, aktiv afspiller og en kort kamerabesked. Arkivet indeholder bevægelsesmarkører for det valgte kamera, 1×/2×/4× og genbrug af sekundært kamerabillede på brede skærme. Der bruges generiske bevægelsesmarkører fra integrationens faktiske registrering.
- Implementeret. Studio har fem temakort og ikonoversigt. Vejrdetaljen har per-browser ikonudtryk og baggrund. Nyhedshurtiglæseren har kildesøgning, sport, bogmærkning og tekststørrelse.
- Lokalt verificeret. 42 Python-tests og 10 Python-deltests, tre JavaScript-testfiler med 15 rapporterede tests, syntakskontrol og validering af WebSocket-skemaerne. Linux Chromium 158 ved 1920×1080 og 390×844 gennemførte opslag, tilbudsbaseret madplan, overførsel til indkøbsliste, lydhandlinger, søgning efter kilde, bogmærke, vejrvalg, tema og arkivbetjening med simuleret Home Assistant og syntetisk video.

### Videre arbejde fra billederne

1. Afprøv på APPC med to rigtige kameraer, bevægelsessensorer, gemte segmenter og Prej. Kontrollér billed-i-billed under afspilning, QR til nyheder fra en separat telefon og temaernes kontrast i dagslys.
2. Knyt PTZ til en kompatibel kameraintegration. Person- og bilmarkører med forhåndsbilleder kræver en detektionskilde, der sender klassifikation og billedreference. Behold almindelige bevægelsesmarkører, hvor kilden kun registrerer bevægelse.
3. Vælg en radarkilde med en dokumenteret servicegaranti, før kort og tidslinje tilføjes. DMI dokumenterer radar-API og forventet tilgængelighed. Referencens landsdækkende tarifbeskeder og vejrvarsler afhænger af egentlige datakilder og Home Assistant-opsætningen.

## 0.1.48 – varetilbud fra Prej

- `offers.py` og WebSocket-kommandoen henter daterede varetilbud fra Kvickly, 365discount og Lidl samt dagligvaretilbud fra føtex. Resultater deles på tværs af profiler og skærme. Ved en afvist nøgle eller kvotegrænse udskydes nye Prej-kald. Kun aktuelle rækker med produkttekst, pris, begge datoer og HTTPS-billede fra kendt billedvært sendes videre.
- `config_flow.py`, `strings.json` og `translations/da.json` har et maskeret indstillingsfelt til den valgfrie nøgle. Nøglen returneres ikke i tilbudsdata eller layout. Sensorbaserede varekilder og de direkte kilder for REMA 1000 og Netto kan stadig bruges.
- `frontend/wall.js` viser varekort med butiksmærke og periode, fordeler pladsen mellem butikkerne, fjerner ødelagte billeder og opdaterer gyldigheden ved dansk midnat. Manifest, frontendmoduler og paneladresse bruger version 0.1.48.
- 40 Python-tests, 10 Python-deltests, tre JavaScript-testfiler samt syntakskontroller bestod lokalt. Linux Chromium 158 ved 1920×1080 og 390×844 viste simulerede tilbud og bestod kontrol af butiksvalg, ødelagte billeder, genbrug af forespørgsler og udløb ved dansk midnat i både detaljevisningen og widgetten.
- Udgangspunkt på `main` var `ff0c455`. Næste praktiske kontrol er at gemme en personlig nøgle i en Home Assistant-installation og åbne Ugens butikstilbud på APPC. Godkendt Prej-svar, dækning pr. butik og fysisk Android WebView afventer.

## 0.1.47 – aktuelle varetilbud i stedet for tilbudsaviser

- Tilbud i kortet og detaljevisningen kræver varenavn, pris, produktbillede og to gyldige datoer. Gyldigheden kontrolleres efter dansk dato. Udløbne, fremtidige og ufuldstændige varer frasorteres. Butikker uden gyldige produkter vises ikke.
- REMA 1000 og Netto er de automatiske varekilder. Test af de offentlige sider 4. december 2026 fandt henholdsvis 23 og fem aktuelle varer med tekst, billede og datoer. Kvickly, 365discount, Lidl og føtex har ingen avislinks i visningen. De kan vises ved gyldige varedata fra en konfigureret sensor.
- Indkøbslisten beholder varelinjer. Priser skal have en fortsat gyldig udløbsdato for at blive vist og tælle med i summen.
- 38 Python-tests og 10 deltests samt lokale JavaScript-kontroller bestod. Linux Chromium 96 ved 1920×1080 og 390×844 blev brugt til at kontrollere butiksknapper, produktbilleder, afvisning af ugyldige varer og udløb hen over midnat.
- Afventer afprøvning på den fysiske vægskærm.

## 0.1.46 – billed-i-billed og rullende kameraarkiv

- Kameraet i fokus og den lille visning genbruger de allerede tilsluttede kamerastreams. Det lille kamera holdes lydløst. Layoutet respekterer synlighed, fuldskærmsvalg og pladsen til top- og nyhedsbjælke.
- `rolling.py` skriver færdiggjorte FFmpeg-segmenter til et separat arkiv. Retention er op til 24 timer med konfigurerbar samlet kvote. Arkivet kan optage fra valgte HA-kameraer eller eksisterende RTSP-kilder konfigureret af administrator.
- `rewind.js` viser gemte intervaller og huller. Klip gemmes separat med tilhørende adgangskontrol og FFmpeg-validering. Ved aktiveret Drive-upload kan private, aktivt gemte klip bruge den eksisterende kø.
- 38 Python-tests og 10 deltests samt de lokale JavaScript-kontroller bestod. Billed-i-billed, dagsfilter, 24-timers tidslinje og markering af klip er afprøvet i Linux Chromium 96 med simuleret Home Assistant ved 1920×1080, 1024×600 og 390×844. En lokal FFmpeg-prøve producerede tre afsluttede arkivsegmenter, gemte et afspilleligt udsnit på tværs af dem og bevarede kilden. Den brugte korte segmenter og syntetisk video.
- Et faktisk døgn med brugerens kameraer, lagerforbrug og fysisk Android WebView på APPC afventer praktisk afprøvning.

## 0.1.45 – detaljer fra vægpanelreferencerne

- Vejrvisningen skifter mellem Home Assistant-vejrentiteter og viser vindkompas, atmosfære og sol, timegraf, nedbørsprognose og 7-dages udsigt. Valgfri sol- og varselsentiteter knyttes til primærkilden. DMI's officielle radar-API har dokumenterede rå radardata, men en oppetidsgaranti er ikke verificeret. Pladsen bruges til prognosedata fra den valgte kilde.
- Kalenderens tidsraster, månedsvisning og filtre genbruger den eksisterende Google/HA-synkronisering. Nyheder har hurtiglæser og kildelink. QR-koder genereres lokalt med `qrcode-generator` 2.0.4 (MIT), som er bundlet med sin licens.
- Galleriet har ét stort afspilningsfelt ved siden af medielisten, og kameraer kan skiftes fra fokusvisningen. Hjem & enheder bruger de eksisterende Home Assistant-tjenester og rapporterede egenskaber.
- 37 Python-tests og 10 deltests samt JavaScript-kontroller bestod. Vejr, kalender, nyhedslæser, QR, enheder og indkøbsliste er afprøvet i Linux Chromium 96 ved 1920×1080, 1024×600 og 390×844. Kameraskift, snapshot og visning af galleri-billede er testet med simuleret Home Assistant.
- Fysisk APPC, fysiske kameraer, Google-synkronisering og enhedsbetjening på brugerens installation afventer praktisk afprøvning.

## 0.1.44 – vægforside og indkøbsliste

- Forsiden har hurtig adgang til eksisterende snapshot og kamerafiltreret galleri, streamopløsning når videodata er tilgængelige og en fremhævet næste kalenderaftale.
- Tilbudssiden søger blandt indlæste varer og samler de seks officielle tilbudsaviser. REMA 1000 og Netto leverer produktbilleder, hvor de offentliggør dem. REMA leverer også kategorier. De fire øvrige kæder vises med deres tilbudsaviser og eventuelle konfigurerede varekilder.
- Personlige indkøbslister i `shopping.py` lagres i Home Assistant. Tilføjelser, ændringer og sletning begrænses til den aktuelle bruger. Deling bruger browserens deling eller kopiering af tekst.
- 37 Python-tests og 10 deltests samt JavaScript-kontroller bestod. Indkøbsflowet er testet i Linux Chromium 96 ved 1920×1080, 1024×600 og 390×844, samt forsiden med næste aftale, snapshot og galleri i en simuleret Home Assistant. Officiel REMA-side leverede kategorier og billeder for 23 viste varer.
- Fysisk APPC, faktiske snapshots, deling fra den fysiske browser og opbevaring på en virkelig Home Assistant-installation afventer.

## 0.1.43 – tilbudsperioder og delt kalender

- `offers.py` aflæser officielle tilbudsperioder fra alle seks kæder. Ved prøve med faktiske butikssider 4. december 2026 fandt parseren en avisperiode hos alle seks og individuel gyldighed for 23 REMA 1000-varer og fem Netto-varer. Automatisk varedata afventer fortsat en kilde hos Kvickly, 365discount, Lidl og føtex.
- `frontend/store-logos` indeholder butiksmærker fra REMA 1000s officielle skemalogo, Nettos webstedslogo, Coops kædesider, Lidls webstedslogo og føtex' webstedslogo. Billederne vises fra Home Assistants statiske sti.
- `frontend/wall.js` viser et responsivt tilbudsgitter og skelner mellem avisperioder og perioder for enkelte varer. Standardkalender til nye aftaler vælges i Studio. Backend returnerer kun forvalget, hvis brugeren kan skrive til kalenderen.
- 36 Python-tests og 10 deltests samt JavaScript-kontroller bestod lokalt. Linux Chromium 96 viste de seks logoer og datoer uden vandret overflow ved 1920×1080, 1024×600 og 390×844. I samme browsertest gik en testaftale til den valgte fælleskalender via simuleret Home Assistant.
- Ægte Google-synkronisering og fysisk APPC afventer praktisk afprøvning.

## 0.1.42 – danske helligdage, aftaler og Google Kalender

- Implementeret i `agenda.py`, WebSocket-API'et og kalenderkortet. Helligdage beregnes automatisk ved læsning af et datointerval, også uden kalendertilknytning. Store bededag slutter i 2023.
- Aftaler med klokkeslæt, heldagsbegivenheder og årlige fødselsdage oprettes i den valgte Home Assistant-kalender. Backend håndhæver profiladgang, læse- og kontrolrettighed og kalenderens understøttelse af oprettelse.
- Verificeret lokalt under Python 3.14 med 35 tests og 10 deltests samt integrationsprojektets JavaScript-kontroller. Kalenderformular, helligdage, kalendervalg, datointervaller og skrivebeskyttet visning er afprøvet i Linux Chromium 96 med simuleret Home Assistant.
- Afventer afprøvning med en Google-konto i en rigtig Home Assistant-installation og på fysisk APPC med Android WebView 96.

## 0.1.41 – vægpanel med vejr, priser og tilbud

- Implementeret i `frontend/wall.js`, `display.js`, `widgets.js` og integrationskoden. Vægpanellayoutet anvendes fra Studio på den valgte skærm. Det bruger de eksisterende kameraer, nyheder, kalender og gemmevej.
- `prices.py` bruger Energinets DK1/DK2-spotpriser og OKs offentlige stationspriser for Blyfri 95. Benzinhistorik starter ved første observation. Vejrvisningen bruger Home Assistants eksisterende prognosestrømme.
- Automatisk produkthentning er afprøvet mod offentlige tilbudssider fra REMA 1000 og Netto. Kvickly, 365discount, Lidl og føtex har officielle tilbudsavislinks og valgfri struktureret kilde. Automatisk produkthentning fra de fire kæder afventer en anvendelig datakilde.
- Lokalt verificeret med Python- og JavaScript-kontroller samt Linux Chromium 96 med simuleret Home Assistant. Kontrollerne dækkede layout, fokusvisning, galleri, vejrprognoser, tilbudsvalg, priser, nyheder og kalender. Energinets og OKs dataformater blev også kontrolleret mod offentlige svar.
- Afventer praktisk afprøvning på APPC med Android WebView 96 og en rigtig Home Assistant-installation, herunder rigtige kamera- og kalenderdata, indlæsning på målskærmen og genstart.

## 0.1.40 – kamerahøjde og proportional skalering

- Dashboard og Studio anvender samme beregning af fri plads over nyhedsbjælken. Tidligere gemte, stablede kameraplaceringer tilpasses ved visning. Individuelt placerede kameraer ved siden af hinanden beholder geometrien.
- Widgets kan skaleres ensartet med indholdet fra 25 til 300 procent, begrænset af layoutets kanter og minimumsstørrelsen. Skaleringen gemmes sammen med widgetdesignet, og låste widgets kan skaleres fra Studio.
- Linux Chromium 96 med simuleret INFOTAVLE (1920 × 1080) verificerede en eksisterende overlappende kameraplacering, ændring af nyhedsbjælkens højde fra 8 til 18 procent samt ens skalering af en låst tekstramme og dens indhold til 150 procent. Testen kontrollerede videoens contain-stil. Fysiske streams og APPC afventer.

## 0.1.39 – plads over layoutet

- Skærm og lærred bruger samme øvre kant. Dashboardværktøjerne ligger oven på dashboardet, og Studio viser forhåndsvisningen direkte fra det aktive udkast. Nyhedsbjælkens navn vises i editoren, så det ikke optager højden på bjælken.
- Linux Chromium 96 med simuleret 1920 × 1080-mål viste 1080 px layout mod 1015 px på brugerens skærmbillede. Studio-headeren målte 55 px ved 1657 × 895. Placering og vandret overflow blev kontrolleret ved tre vinduesstørrelser. Fysisk APPC afventer.

## 0.1.38 – nyhedsbjælke, layoutnulstilling og kortvælger

- Nyhedsbjælken er firkantet med ur og dato i et venstre felt. Feltet har sin egen baggrundsfarve, og pauseikonet er fjernet. Standardkameraer og standardbjælken er låst.
- Layoutnulstilling er administratorbeskyttet og kræver eksplicit bekræftelse i Studio. Den fjerner gemte elementer, synlighed og geometri på tværs af fælleslayout, profiler og individuelle skærme. Skærmspecifikke layoutoverstyringer fra før reset ignoreres også efter genstart. Temaer, kameranavne og andre indstillinger bevares.
- Kortvælgeren viser betjeningspaneler, visninger og kort med søgning. Kort kan trækkes ind i lærredet eller tilføjes med en knap.
- 30 Python-tests, 10 deltests og JavaScript-tests samt syntakskontrol bestod. Linux Chromium 96 ved 390×750 og 1366×768 verificerede ur, dato, låste standardelementer, kortsøgning, tilføjelse, et simuleret korttræk til en målt position og resetbekræftelse. Fysisk APPC afventer.
- Home Assistant Core 2026.11.3 på Python 3.14.10 verificerede den native dashboardliste, nulstilling af to gemte skærmlayouts og vedvarende lagring af nulstillingen. Kameranavn, skærmprofil, tema og nyhedskilder blev bevaret. Testnetværket var begrænset til loopback.

## 0.1.37 – layout, medier og integrationsindstillinger

- `display.js` og `studio.js` samler elementredigering, tilføjelse, lag og layoutgrænser. Standardlayout har Forhave og Baghave i venstre kolonne og låst nyhedsbjælke nederst. Det gemte layout bevares.
- `remote.py` gemmer direkte redigering i samme skærm-/profiloverstyring som fjerngemning. Begge bruger samme validering og revisionskontrol. Telefonloggen fra 0.1.36 viste både en almindelig gemmekvittering og en fjerngemmekvittering. Den vedhæftede JSON er fra Android 15/Chromium 157. Den dokumenterer ikke direkte gemning på APPC'ens Android 9.
- `media.py` gemmer redigerbare medienavne separat fra filidentiteten. `share.js` åbner browserens delingsmenu eller mailkladde. `config_flow.py` placerer modtagere og Google Drev-konto under integrationens Konfigurer.
- `drive.py` uploader nye, færdige optagelser fra en begrænset, vedvarende kø. Udfald må ikke blokere optagelsen. Test af en virkelig Google-konto, fremtidige kalenderaftaler og fysiske APPC-enheder afventer.
- `logs-6.txt` viser bl.a. kamerarelaterede 404-, EOF- og timeout-fejl. Lokal redigering og gemning er rettet særskilt fra afbrudte kameraforbindelser. Loguddragene alene fastslår ikke årsagen til Wi-Fi-udfaldene.

- Lokal kontrol på Python 3.14.10 omfatter Python- og JavaScript-tests, syntaks og manifest. Linux Chromium 96 verificerede standardlayout, lokal gemning over genindlæsning, skærmvalg, øverste nyhedsikoner, tekststørrelse og forudfyldt mailkladde. Home Assistant Core 2026.11.3 verificerede opstart, placerede modtagere i den rigtige indstillingsdialog og gemte en registreret skærms layout via WebSocket. Netværksdetektering i testinstallationen var begrænset til loopback. Google-upload blev afprøvet med simulerede API-svar.

## 0.1.36 – åbn testlog på målskærmen

- Studio-administratorer kan åbne testloggen på den valgte online skærm via dens eksisterende abonnement. Kun den valgte skærms aktuelle forbindelse kan kvittere for åbningen. Loggen bliver i målskærmens fane.
- Lokal runner bestod på Python 3.14.10 med 24 tests og 10 deltests samt JavaScript-tests og syntakskontrol. To Linux Chromium 96-sessioner med simuleret Home Assistant verificerede åbning og logstart på målskærmen uden genindlæsning. Fysisk APPC afventer.

## 0.1.35 – lokal testlog

Udgangspunkt `3df2e3d` (0.1.34). `frontend/diagnostics.js` gemmer op til 180 hændelser i den aktive browserfane. Dashboard og Studio registrerer konkrete resultater. Telefon og målskærm eksporterer hver sin log. Gemning til Home Assistant er uændret.

- Lokalt bestået på Python 3.14.10. 23 Python-tests og 10 deltests, tre JavaScript-testsuiter og syntakskontrol.
- Linux Chromium 96 med simuleret Home Assistant. Afprøvet Studio med frivillig aktivering, målskærm via `?debug=1`, en simuleret liveændring anvendt på skærmen, nyheder med artikel og HTTP 404, utilgængeligt kamera, kortindlæsning, visning, eksport, udeladelse af følsomme testdata, stop og rydning.
- Afventer en testlog fra fysisk APPC og telefon. Ved videofejl kan den suppleres med Home Assistants log omkring det registrerede tidspunkt.

## 0.1.34 – layout og Lovelace

Udgangspunkt `f2a332c` (0.1.33). Manifest, panel, frontendmoduler og ressource-URL bruger 0.1.34.

| Arbejdspakke | Status og ændringer |
|---|---|
| A–B og M | Implementeret og lokalt verificeret. Fjernet egen vejrmotor, varsler, vindkort, WIS2 og MQTT. `migration.py`, `__init__.py` og `remote.py` konverterer base, profiler, eksisterende skærmtilpasninger og ældre backup. Vejrkort med manglende entitet får en vejledning på den eksisterende plads. Fjernelsen ændrer ingen HA-vejrentiteter. |
| C–D | Implementeret og lokalt verificeret i browser. `frontend/studio.js`, `display.js` og `themes.js` samler kompakt top/bund, sektionsvalg, lærred, synlig gemmestatus og tekniske detaljer i Diagnostik. |
| E–F | Implementeret. `widgets.js` henter Lovelace-visninger via HA's eksisterende API. Import af ét kort og rendering via en simuleret kortmotor er verificeret i browser. En visning kan kopieres som en kortstak. Originalvisning som iframe afhænger af HA's indlejring. Live-reference til et enkelt kort og bevarelse af et komplet dashboards layout er ikke implementeret. |
| G og J | Den fælles layoutmotor, lag, design og tidsstyring er bevaret. Testene dækker skærmformat og tidsintervaller over midnat, også under skift til sommertid. Kortimport i browser er kontrolleret på lærredet og i lagoversigten. |
| H–I | Kilderegression rettet og lokalt verificeret med testfeeds. Direkte Studio fra `44b30ef` hentede ikke profilens standardkilder til forhåndsvisning. Ældre profiler uden `sources` kunne desuden gemmes med et tomt valg efter indlæsning. Fejl vises pr. kilde i Datakilder, og en bjælke kan vise artikler fra de resterende kilder. `news.py` genkender RSS og Atom med HTML-medietype. |
| K | Eksisterende frame-watchdog, backoff, genstart og protokolfallback er gennemgået og bevaret. `media.py` stopper kald efter streamadresser for manglende eller utilgængelige entiteter. Lokal JavaScript-kameratest bestod. |
| L–N | Live Remote Studio anvender de eksisterende WebSocket-kommandoer. README og CHANGELOG beskriver den nye struktur og praktisk test. Ingen GitHub Actions eller release. |

### Lokalt verificeret

- `scripts/test-local.py` på Python 3.14.10. 23 Python-tests og 10 subtests, to JavaScript-testsuiter og syntakskontrol af alle frontendmoduler. Migreringstests dækker bl.a. placering, 20 eksisterende widgets, profiler, skærmtilpasninger og gentagen kørsel.
- Linux Chromium 96.0.4663.0 og 158.0.8127.0 med simulerede HA-svar, kilder og Lovelace-kortmotor. Begge testet ved 360×740, 480×320, 800×340, 768×1024, 1024×768 og 1440×900. Kontrollerede Studio-opstart, tilgængelig bundbjælke, ingen vandret overflow, preview større end 0 %, profilnyheder, import af et Markdown-kort og en visning som kortstak, placering i lagoversigten samt en kildes status ved HTTP 503.

- Home Assistant Core 2026.11.3 på Python 3.14.10. Verificerede opstart, frontendmodulet og migrering af et gemt 0.1.33-layout. To samtidige HA-WebSocket-forbindelser med samme konto verificerede liveflytning, tekstændring, annullering, gemning og genforbindelse. Netværksdetektering var begrænset til loopback i testmiljøet.
- JSON og YAML, manifestversion og frontendens fil- og cachereferencer er kontrolleret lokalt.

### Praktisk afprøvning

- Fysisk APPC-15DSKP med Android WebView 96, faktisk HA-kortmotor med installerede HACS-kort, længerevarende drift og de valgte livefeeds afventer.
- `logs-5.txt` og tidligere logs viser RTSPS 404, go2rtc/FFmpeg EOF, manglende kameraentiteter og Tuya-godkendelsesfejl. Kontrollér først kameraet i Home Assistant og genautentificér Tuya ved godkendelsesfejl. Afbryd og genetablér derefter et fungerende kamera på APPC'en og kontrollér frame-status. De tidligere kald til `weather.get_forecasts` fra Tiny LiveBoard er fjernet.
- Næste fysiske test er opdatering fra 0.1.33, valg af APPC som målskærm, kortimport, liveflytning og gem/genindlæs. Test derefter to samtidige bjælker med forskellige nyhedskilder og en kildefejl.

## 0.1.33 – sammenhæng i Studio

- Udgangspunkt `44b30ef`. Fanernes indhold tildeles eksplicit. Kalender har sin egen fane, kameraets funktioner er samlet, vejrikoner ligger under Vejr, og backup og profilskift ligger under Skærme og profiler. Gemme- og importstatus vises på tværs af faner.
- Backupindlæsning accepterer bjælkens højde og lag fra 0.1.32. Skalafeltets navne følger Live Remote Studio, mens ældre gemte skalaer migreres. Valg af animationshastighed opdaterer også det aktive hastighedsfelt.
- Lokal runner bestod med 38 Python-tests, 10 Python-subtests og tre JavaScript-suiter. En browserfixture i Linux Chromium 96 dækkede fanerne, vejrikonforhåndsvisning, animationshastighed, tidligere kamera- og skalaindstillinger, indlæsning af en kompakt nyhedsbjælke i højere lag samt skalafeltet i en simuleret Live Remote-session. Fysisk afprøvning på APPC afventer.

## 0.1.32 – Studio, nyhedsdesign og stabilitet

Udgangspunkt `c7706d0` (0.1.31). Frontend-, panel- og integrationsversion er opdateret samlet.

| Pakke | Kode og status |
|---|---|
| A–C | Fælles lærred med den eksisterende dashboard-renderer, valgtelement, kategorier, søgning, indstillinger i foldbare områder, justering, lagoversigt, lås, vis/skjul, duplikering og fjernelse af ekstra widgets. Native og installerede custom cards anvender HA’s kortmotor. Kort kan afprøves med layoutgreb slået fra. |
| D–E | Nyhedsbjælker er flytbare widgets med egen stil, kildevalg, ur, retning, pause og visningsfelter. Migreringsknappen flytter den faste bjælke uden at efterlade en ekstra bjælke. Katalogkilder kan vælges pr. widget. Egne URL-feeds følger det fælles profilvalg. Fælles design anvendes på elementernes ramme og tekst. Kortets interne CSS afhænger af kortet. |
| F | Per-element-intervaller efter HA’s tidszone, også over midnat, med valgfri fade og midlertidig tilsidesættelse på den aktuelle skærm. Planlagt skjulte hovedkameraer frigiver afspilleren. |
| G–H | Atmosfærefane, kilde og opdateringstid, ikoner omkring de faktiske målinger og valgfri enheder pr. vejrwidget. Kelvin, retningsformat og tidsformat kan gemmes i profiler og live-layout. |
| I–K | Frame-watchdog i HA-afspilleren og ved direkte WebRTC/MSE. Afbrydelser opretter en ny afspilning med tidsbegrænsede forsøg. Direkte go2rtc har foretrukken genforbindelse og manuel genstart. MJPEG og stillbilleder mærkes uden bekræftet frameprogression. Utilgængelige kamera- og vejrentiteter kontrolleres inden kald. |
| L–M | Se verificering nedenfor. Denne revision omfatter også README, ændringslog, manifest og cacheversioner. |

### Gennemført lokal verificering

- Python 3.14.10. Lokal runner bestod med 38 Python-tests, 10 Python-subtests, tre JavaScript-testsuiter og syntakskontrol af alle frontendmoduler. Tests omfatter nedbørs-/temperaturomregning, vindretning, fraværende vejrentitet, frameprogression og intervaller over midnat ved skift til sommertid.
- Linux Chromium 96.0.4663.0 og 158.0.8127.0 med fixtures. Kontrollerede layoutfladen, flere nyhedsbjælker, lag, kildevalg, baggrundsindstilling, valg af tidsinterval samt gem og genindlæsning. Frontendens mock-data simulerede de eksterne feeds.
- Home Assistant Core 2026.11.3 på Python 3.14.10 med to samtidige browsersessioner på samme HA-konto. Linux Chromium 96 var målskærm i liggende format, og Chromium 158 var redigeringsklient i stående mobilformat. Verificerede liveflytning, fortryd/gentag, servergemning, genindlæsning, annullering, den migrerede bjælke, native Markdown, et lokalt installeret custom Lovelace-testkort, Kelvin-prognose fra en HA-testentitet og fuldskærm.
- Streamudfald er testet med frame-tællere i JavaScript. Testmiljøet havde ingen fysiske Tuya-kameraer eller APPC. Ingen GitHub Actions eller release.

### Loggen og praktisk afprøvning

- `logs-5.txt` indeholder 1.000 linjer. De mange 404-fejl kommer fra to HA-streamworkers ved åbning af kilder via FFmpeg. Loggen indeholder også afsluttede streams uden flere pakker og EOF fra HA’s go2rtc. Tiny LiveBoard kan oprette en ny afspilning og skifte transport. En afvist eller udløbet upstream-kilde skal leveres korrekt af kameraintegrationen.
- Tuya rapporterer `sign invalid` og efterfølgende krav om ny godkendelse. Derefter ses gentagne `Camera not found` fra HA’s WebSocket-API. Brug HA’s Tuya-genautentificering, og kontrollér begge kameraentiteter i et normalt HA-kamerakort.
- De to fejl fra `weather.get_forecasts` falder sammen med manglende eller utilgængelig `weather.forecast_hjem`. Frontend validerer nu den aktuelle HA-tilstand, før den henter prognoser. Vælg en fungerende vejrentitet, hvis `weather.forecast_hjem` ikke kommer tilbage.
- Den fysiske APPC, faktiske Tuya-/go2rtc-strømme, installerede tredjeparts-Lovelace-kort og døgnkørsel afventer praktisk afprøvning. Kameraer inde i tredjepartskort styres af kortets egen livscyklus.

## 0.1.31 – flere måleenheder for vejr

- Nedbør kan vises i mm, cm, m eller tommer. Sigtbarhed kan vises i m, km, miles eller fod. Lufttryk kan vises i hPa, mbar, kPa, Pa, inHg eller mmHg. Vindhastighed i kilometer pr. time vises som km/t.
- `frontend/weather.js` konverterer kendte enheder og bevarer præcisionen ved små nedbørsmængder. `frontend/display.js`, `__init__.py` og `remote.py` giver valg, validerer dem og gemmer dem pr. profil eller målskærm.
- Lokal verificering dækker enhedskonvertering og manglende data. Visningen på den fysiske APPC afventer praktisk test.

## 0.1.30 – vejrwidgets, Lovelace-kort og fuld skærm

- Bygger på `4fdd419` (0.1.29). Integration, panel og frontend-importer er versionssat samlet.
- `frontend/weather.js` genbruger vejrmotoren i ni selvstændige widgets og deler prognosecache pr. Home Assistant-forbindelse. Målinger, prognoser, beregninger og varsler vises med kilde og fejlstatus. Tilgængelighed fra MeteoAlarm og WIS2 fremgår hver for sig. Temperatur, vind, nedbør og tryk kan vises i valgte enheder på tværs af vejrmotorens visninger.
- `frontend/widgets.js` og `frontend/display.js` vælger eksisterende Lovelace-kort fra et HA-dashboard, tilbyder kortskabeloner og bruger søgning efter entitetsnavn eller ID. Kortkode kan indsættes som YAML eller JSON. Den almindelige Studio-installation og målskærmen bruger samme kortmotor. Hvert element kan få en fuldskærmsknap. Hovedvejrets funktion styres separat. Vejrwidgets og entiteter har ikoner. Nyhedskilder bruger kildetekst som reserve, når logoet ikke kan vises.
- `__init__.py` validerer de nye widgetfelter og giver administratorer et begrænset YAML-endpoint. `remote.py` overfører fuldskærmsindstillingen i Live Remote Studio. Panelstart bevarer den HA-forbindelse, der sættes, før browseren er færdig med at registrere custom elementet.
- Lokalt kontrolleret under Python 3.14.10. Den eksisterende Python- og JavaScript-suite er kørt, og vejrsuiten dækker nu også døgnprognosen med separate dag- og nattetemperaturer. Live HTTP-kontrol gav 200 fra DMI-observationer, DMI-lyn, MeteoAlarm Atom samt Open-Meteo vind og pollen.
- Lokal browsertest med HA Core 2026.11.3 og Python 3.14.10 bestod i Linux Chromium 96.0.4663.0 og 158.0.8127.0. Testen dækkede Studio direkte fra sidepanelet, kopiering af et eksisterende Markdown-kort, YAML for et stakket kort, prognose fra en HA-testentitet og konvertering til °F, gem og genindlæsning, åbning og lukning af widget i fuld skærm, samt ikon uden dobbelt kildenavn med en lokal billedfixture.
- Afventer praktisk afprøvning af tredjepartskort, aktive WIS2-varsler og touch på den fysiske APPC-15DSKP med Android 9/WebView 96. Kontroller alle relevante vejrtilstande på installationsstedet og gem et layout fra telefonen til vægskærmen.

## A – første ændring

- `agenda.py`, `__init__.py`, `frontend/display.js` og `news.py` ændret. Tiny Calendar henter en måned ad gangen fra Home Assistant, og viser heldagsaftaler på hver dato i deres interval. Nyhedsarkivet anvender udgiverens dato, når den findes.
- Installation på Home Assistant, delvis kalenderfejl, brugerrettigheder, sommertid og fysisk vægskærm afventer praktisk test.
- 0.1.19. Syntaks og `git diff --check` gennemført. Eksisterende Python-suite gav 36 beståede og én manglende radarafhængighed (`pyproj`). Profiltest i Node bestod. Vejrtesten fejlede allerede på 0.1.18 og gennemgås i E.

## B – Studio og temaer

- Version 0.1.20. A blev gemt som `10b9a95`.
- `frontend/display.js` bruger dashboardets renderer i Studio og centrerer dashboardet i 16:9. Preview bruger HA-tilstande og senest hentede nyheder. Kamerafelterne bruger navne og formatforhold for at undgå ekstra videoforbindelser under redigering.
- `frontend/themes.js` gemmer genbrugelige temaer i den centrale konfiguration. `__init__.py` validerer biblioteket. Lokale browser-temaer kan importeres ved første Studio-gem.
- Syntaks for de ændrede JavaScript-moduler og profilers/nyheders Python-tests gennemført. Afventer visuel test af drag, resize, gitter og billedskalering på fysisk skærm.

## C og D – adgang, skærme og medier

- Version 0.1.21. B blev gemt som `c5fd715`.
- `__init__.py` kontrollerer profiladgang på serveren. Almindelige brugere får kun tilladte profiler, skærmtildelinger og HA-kameraer. Direkte streamadresser og andre brugeres ID'er filtreres fra. Studio kan sætte bruger-ID'er pr. profil. Dashboardet prøver igen ved opstartsfejl.
- `media.py`, `motion.py` og `__init__.py` anvender privat lagring og afspilningslinks med tidsbegrænset, filspecifik adgang. Gamle optagelser flyttes ved opstart. Direkte RTSP kan bruges til motion og prebuffer. Optagelser og snapshots har samtidighedsgrænser, og skjulte kamerafelter starter ikke videoforbindelser.
- Dashboardets direkte go2rtc bruges af administratorer. Almindelige vægskærmsbrugere skal have adgang til en Home Assistant-kameraentitet. Praktisk kontrol af eksisterende mediefiler, optagelse, linkudløb, tvungen afbrydelse og FFmpeg mangler.
- Python 35 test bestået med den udgående radarsuite udeladt. Kamera- og profiltest i Node bestod.

## E, F og G – vejr, drift og dokumentation

- Version 0.1.22. C og D blev gemt som `4b6fdfc`.
- Fjernet vejrkomponent, endpoints, dekoder og de tilhørende tests for nedbørradaren. Den gamle eksterne vejrindstilling migreres til `externalWeather`, også i gemte profiler. Visningen markerer fejl og forældede prognoser og ignorerer varsler med ugyldige tidsstempler.
- `agenda.py` bruger HA-kalenderentitetens læsemetode efter serverkontrol af HA-læseadgang. `news.py` læser også offentlige HTML-artikler og strukturerede artikellister, begrænser samtidige hentninger og validerer offentlige adresser og omdirigeringer. Tickerens hastighed begrænses for lange lister.
- `__init__.py` afviser WebSocket-kald under genindlæsning og frigiver aktive kald, streams og varslingsforbindelse. `media.py` begrænser samtidige miniatureprocesser og begrænser den samlede tid for fastlåste optagelser. Deklarerede pakker kontrolleret i lokalt HA-miljø.
- README, ændringslog og eksisterende lokal runner opdateret. Runneren bruger nu pytest til både funktions- og unittest-tests. Ingen workflows blev kørt. Ingen HACS-release blev oprettet.

## Aktuel status pr. arbejdspakke

| Pakke | Kode og lokal verifikation | Afventer praktisk test |
|---|---|---|
| A | RSS, Atom, struktureret HTML, Breaking og personligt arkiv implementeret. Kalender og HA-adgang verificeret med en lokal kalender på HA Core 2025.6. | Eksterne kilder, datoer ved sommertid og genstart med eksisterende personligt arkiv. |
| B | Fælles renderer, central temalagring og 16:9. Studio åbning, preview og gem verificeret i headless Chromium med HA-testdata. | Træk, størrelsesændring, lag og billedforhold med de fysiske skærmes input og opløsninger. |
| C | Adgangsregler, konfigurationsfiltrering, plan, kiosk og import/eksport. Administrator og almindelig bruger kontrolleret på HA Core 2025.6. | Faktiske skærmprofiler, browserfuldskærm og afbrydelser på brugerens enheder. |
| D | HA-kamera, eksisterende go2rtc, direkte RTSP til server, motion, prebuffer, arkiv og privat afspilning. Kameraets lokale JavaScript-suite bestået. | Faktiske RTSP-, go2rtc- og HA-streams, FFmpeg-output, afspilning, migrering og 24-timers drift. |
| E | HA-vejret, vindkort, MeteoAlarm og WIS2 bevaret. Vejr- og varselsparseres eksisterende tests bestået. | Sammenhold en aktiv dansk varselshændelse med DMI og verificér eksterne kilder fra installationen. |
| F | WebSocket-adgang, private medier, tidsgrænser og oprydning gransket. Genindlæsning verificeret på HA Core 2025.6. | Døgnmåling af CPU, disk, net og videoforbindelser på den fysiske installation. |
| G | Dokumentation og accepttest opdateret. 35 Python-test, 7 Node-test, Python-/JS-syntaks, Ruff E9/F, JSON, YAML, cacheversion og 12 WebSocket-referencer gennemført. | Kør README's accepttest på den installation, der skal anvendes. |

Home Assistant Core 2025.6-smoketesten brugte rigtig runtime, WebSocket og lokal kalender. Miljøets netværksadapteropslag blev erstattet med loopback til testen. HACS-installation og eksterne tjenester afventer den praktiske test.

Næste opgave: kør accepttesten i README på den faktiske vægskærm og med dens kamera- og vejrkilder.

## 0.1.23 – kameradiagnostik og udvidet lokal kontrol

- E, F og G blev gemt som `2acfbf5`.
- `frontend/display.js` gør kameradiagnostik tilgængelig i kamerafokus. Optagestatus hentes kun, når knapperne vises. `frontend/camera.js` måler WebRTC-statistik, når signalpanelet er åbent.
- Headless Chromium verificerede også træk og fortryd i Studio. Lokal HA Core 2025.6 verificerede nægtet medieadgang for en almindelig bruger samt beskyttet afspilning og HTTP Range med en FFmpeg-genereret testfil.
- Afventer stadig målinger med faktiske kamerastreams, aktive varsler og den fysiske skærm.


## 0.1.24 – Python 3.14 og afhængigheder

- Udgangspunktet er `c7a2daa` (0.1.23). Den vedlagte log viser Python 3.14 og fejl i Home Assistants afhængighedsresolver inden konfigurationsdialogen. Loggen angiver ikke Core-patchversionen. Linjerne i traceback matcher den lokalt testede Core 2026.11.3.
- Core 2026.11.3 begrænser aiomqtt til `>=2.5.0`. Den tidligere `==2.4.0` har ingen løsning sammen med den begrænsning. PyPI-pakkens Python-metadata for 2.4.0 tillader i sig selv Python 3.14.
- `manifest.json` bruger nu `aiomqtt>=2.5.0,<3.0`. Core 2026.11.3’s pakkeinstaller afviste den gamle pin med Core-begrænsningerne og installerede de nye krav i en tom pakkemappe med aiomqtt 2.5.1, paho-mqtt 2.1.0 og defusedxml 0.7.1. Aiomqtt accepterer Paho 2.1.0, præcis den version Core selv angiver for MQTT. Den øvrige afhængighed, `defusedxml==0.7.1`, er kompatibel med de kontrollerede Core-begrænsninger og bruges fortsat til sikker XML-læsning.
- `wis2.py` indlæser MQTT og TLS-certifikater i Home Assistants executor. Brokerfejl giver genforsøg med stigende interval, og forbindelsesstatus nulstilles ved afbrydelse og stop. Atom er uafhængig. `__init__.py` registrerer sidepanelet før opstart af WIS2-opgaven.
- Lokalt på Python 3.14.10 og Core 2026.11.3 bestod konfigurationsdialog, opstart, sidepanelregistrering, HTTP-servering af frontendmodulet, en rigtig lokal kalender via WebSocket og genindlæsning. MQTT- og Atom-nedetid blev simuleret i den kørende Core-test. Separat bestod MQTT-forbindelse, WIS2-abonnement, levering og lukning med de faktiske aiomqtt/Paho-biblioteker mod en lokal MQTT-testbroker.
- 37 Python-tests, 7 Node-tests, Python/JavaScript-syntaks, Ruff E9/F, afhængighedskontrol, JSON/YAML, cacheversion og frontend/backend-referencer bestod. `tests/test_wis2.py` dækker genforsøg og stop ved brokerfejl samt opstartsfejl ved TLS-initialisering.
- Installation på brugerens HA-installation, Marketplace/HACS-opdatering og aktive eksterne WIS2-/MeteoAlarm-varsler afventer praktisk test.


## 0.1.25 – adgang til Studio

- Udgangspunkt `376f9e8` (0.1.24). Kiosk skjulte Studio-knappen på standardpanelet, selv for administratorer.
- `frontend/display.js` bruger én regel til synlighed og viser Studio på standardpanelet uden for den beskårede 16:9-flade. Administratorer kan åbne Studio direkte på `/tiny-liveboard?studio=1`. Profilerede kioskskærme skjuler fortsat værktøjslinjen ved almindelig brug.
- Chromium ved 375 × 740 px med simuleret HA-data verificerede Studio-åbning og gemning i kiosktilstand, en almindelig skærmprofil, direkte Studio-adresse og adgangsafvisning for en almindelig bruger. Afventer kontrol på brugerens faktiske Home Assistant.


## 0.1.26 – APPC-15DSKP, responsiv visning og kameraer

- Udgangspunkt `c7606d9` (0.1.25). Loggen bekræftede `structuredClone`-fejlen i Tiny LiveBoard på Android 9/WebView 96. Skærmbilledet viste et dashboard i fast 16:9 midt i en stående visning. De samtidige RTSPS 404- og forbindelses-timeouts blev logget af HA stream/go2rtc. FFmpeg- og dobbeltlæsningsfejlene fulgte HA's billedhentning, og traceback identificerede ikke en Tiny LiveBoard-læser.
- `compat.js`, dashboard, kamera, tema og vejr fjerner afhængighed af nyere kloning, timeout-API og containerenheder. Automatisk layout er standard. 16:9 og 90–150 % kan gemmes pr. skærmprofil. Ticker og touchbetjening er større, og brugerdefinerede placeringer bevares.
- `camera.js`, `media.py` og `motion.py` begrænser genforsøg, visning kan falde tilbage til MSE/MJPEG/HA eller stillbillede, og snapshot/optagelse er serialiseret pr. kamera. En mislykket start kan forny den HA-leverede streamadresse én gang. FFmpeg har én læser pr. processtrøm. Start bekræfter videobilleder, og afslutning samt afspilning kontrollerer, at et billede kan dekodes. Tiny LiveBoard-diagnostik viser faste beskeder uden adresser og tokens.
- Chromium 96.0.4663.0 på Linux og moderne Chromium 158.0.8127.0 gennemførte Studio, træk, fortryd/gentag, tema, backup-eksport/import, profil, automatisk layout, 16:9 og en større nyhedsbjælke. Viewports: 390 × 740, 740 × 390, 1024 × 768, 1280 × 720 og 1920 × 1080. Browserforsøget brugte simuleret HA-data.
- HA Core 2026.11.3 med Python 3.14.10 bestod konfigurationsdialog, sidepanel, frontendmoduler, gemning og genindlæsning af skærmprofil. Den lokale HA-installation brugte loopback i stedet for fysisk netværksopdagelse.
- FFmpeg med lokale videofiler verificerede snapshot, frisk HA-kilde efter fejl, afspilning, afvisning af ugyldig video og afvisning af overlappende snapshot/optagelse. Den faktiske APPC-15DSKP, brugerens kamerakilder, go2rtc og længere drift afventer praktisk test. En fortsat 404 fra kameraets udbyder kræver fejlsøgning i HA, go2rtc eller kameraets integration.


## 0.1.27 – skalering og forhåndsvisning på APPC

- Studio måler dashboardets browserareal i CSS-pixel på den aktuelle enhed. Registrerede skærme sender målene med deres eksisterende livstegn. En administrator kan vælge online skærme i Studio. Sidste mål er knyttet til den kørende HA-session.
- Forhåndsvisningen rendres i de valgte mål med dashboardets almindelige renderer og nedskaleres samlet i editoren. Layoutfeltet til træk bruger forholdet mellem dashboardets faktiske indholdsmål, efter der er afsat plads til værktøjer og nyheder. Større og mindre skærme får automatisk tekst- og kontrolskalering med nedre grænser for læsbarhed og trykflader.
- Chromium med simuleret HA verificerede en registreret 1280 × 800-skærms livstegn, samme scenegeometri og nyhedstypografi i dashboard og forhåndsvisning, valg af den lokale skærm samt rotation fra 390 × 740 til 740 × 390. Fysisk APPC og andre installerede skærme afventer praktisk afprøvning.


## 0.1.28 – direkte Studio-indgang til APPC

- Chromium 96 kunne åbne Studio via touch på standarddashboardet i 0.1.27. En navngivet skærmprofil skjulte Studio-knappen. Den fysiske APPC-fejl er endnu ikke reproduceret.
- Home Assistant registrerer nu en særskilt administratorindgang på `/tiny-liveboard-studio`. Direkte Studio-visning og `?studio=1` åbner uden at starte dashboardets kamerastreams. En administratorknap på almindelige profiler åbner den særskilte indgang. Kioskprofiler beholder skjulte værktøjer.
- Chromium 96.0.4663.0 med touch og simuleret HA-data bestod åbning fra standarddashboard, genvej fra navngivet profil, direkte Studio-adresser, fravær af kameraafspillere og afvisning af almindelig bruger. Sidebjælkeregistreringen afventer bekræftelse på brugerens Home Assistant.

## 0.1.29 – Live Remote Studio

- Automatisk registrering via Home Assistants WebSocket med tilfældigt browser-ID, HA-ejerskab, viewport, skærm-/rådighedsmål, beregnet skærmopløsning, DPR, orientering og browserversion. Navn, primær skærm, sidst kendte mål og gemte layouts ligger i et separat, privat HA-lager. Standarddashboardet registreres uden URL-parametre. Online-status kræver en aktiv skærmforbindelse og regelmæssige livstegn.
- Studio, forhåndsvisning og målskærm bruger den eksisterende adaptive renderer. Placering og størrelse gemmes som relative koordinater. Layoutændringer bevarer kameraforbindelserne og flytter uændrede widgets uden at genskabe deres elementer. Viewportændringer sendes også under redigeringen.
- En administrator vælger målskærmens aktive profil og starter en forbindelsesejet session. Liveændringer sendes højst otte gange i sekundet fra editoren. Midlertidige ændringer ligger kun i hukommelsen. Gemning er pr. browser og profil. En skærm kan kun have én aktiv editor. Annullering, tab af forbindelsen, udløbet session og konflikt med den delte konfiguration ruller liveændringer tilbage, medmindre de er gemt.
- Kontrolleret på lokal HA Core 2026.11.3 / Python 3.14.10. To samtidige browsersessioner under samme HA-bruger benyttede Core's faktiske WebSocket-API. Linux Chromium 96.0.4663.0 var målskærm og Chromium 158.0.8127.0 telefon. Testede registrering, navngivning og primær skærm, træk, størrelse, tema, tekst, fortryd, annullering, netafbrydelse på begge sider og genforbindelse. Gemte ændringer overlevede genindlæsning af både integration og browser. Horisontale mål blev afprøvet ved 1024 × 768, 1280 × 800, 1366 × 768 og 1920 × 1080. Kameraet var et testelement, som bevarede sin instans under liveændringer.
- Den nye versionsspecifikke indgang viser en fejl, hvis frontendmodulerne ikke kan indlæses. Studio åbnede direkte i den lokale Chromium 96-test. Fysisk Android 9/WebView 96, faktiske kamerastreams og drift på brugerens APPC-installation afventer praktisk kontrol.
- Den afsluttende flerklienttest verificerede desuden ændrede mål under en aktiv session, flytning af en eksisterende widget uden genskabelse af DOM-elementet og afvisning af en anden editor. En ændring af den centrale konfigurations revision lukkede live-sessionen korrekt. 37 Python-tests og 10 Node-tests bestod, sammen med syntaks, Ruff E9/F, JSON/YAML, cacheversioner og alle 20 WebSocket-referencer.

## 0.1.78 · 17g

- Privat Studio kan afspille små, udtrykkeligt betroede lyd- og videofiler fra Drive. Særskilt filbaseret samtykke; intet gemmes eller deles. Rigtigt Google-login og HA/APPC-accept er adskilt fra lokale test. Større, løbende streaming er ikke implementeret.
