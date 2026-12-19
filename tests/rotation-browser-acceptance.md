# 06c – browser-acceptmatrix

Status: planlagt, ikke udført. Ingen releasegodkendelse. Kør mod den samlede 06c/EventSwitch-leverance efter server- og klienttilkobling.

## Opsætning
- To registrerede skærme D1/D2, to almindelige HA-brugere og en separat administrator/Studio-session.
- Tre gemte boards A/B/C med stabile ID'er. D1 må se A/B/C; D2 kun A/B. Fast valg A. Rotation D1: A 5 s, B 10 s; D2: B 10 s, A 5 s.
- Simuleret HA med kontrollerbar tid, revisionsnummer, WebSocket-svar og state-overgange. Registrér synligt board, kilde, sessionsstatus, WS-kald og konsolfejl. Brug monotont ur til rotation/hændelser og lokal tid til TimeSwitch.
- Kør først moderne Chromium, derefter Chromium 96 med touch og til sidst fysisk APPC Android 9/WebView 96. Viewports 390×844, 1024×600, 1280×800 og 1920×1080.
- Hver række starter med frisk fixture, medmindre rækken angiver andet. Ingen produktionsdata eller admin-token på panel.

## Matrix

| ID | Handling | Forventet resultat |
|---|---|---|
| R01 | Åbn ældre konfiguration uden rotationsfelt | Fast valg og eksisterende links virker; ingen rotation |
| R02 | Aktivér D1, kontrollér t=0, 4999, 5000, 14999, 15000 ms | A,A,B,B,A; tillad højst ét sekundtick plus WS-svartid i browseren |
| R03 | Aktivér D2 med omvendt rækkefølge | Uafhængigt valg og ingen ændring af D1 |
| R04 | Fjern B-adgang under rotation | B forsvinder fra læsemodel og menu; ingen nye skift til B; sikker fallback ved færre end to tilladte boards |
| R05 | Omdøb B, derefter slet B | Omdøbning bevarer ID; sletning må ikke genoprette B eller vise gammel profil |
| R06 | Gem 4, 3601, 5.5 sekunder og ukendt board-ID | Server afviser ugyldige data; tidligere gyldig plan og revision bevares |
| R07 | Gem med almindelig bruger eller forældet revision | Afvisning; ingen konfigurationsændring |
| T01 | Start TimeSwitch til C under rotation, lad den udløbe | C vinder; derefter rotation fra første tilladte board, ikke forældet snapshot |
| T02 | Regel over midnat og dansk sommer-/vintertid | Samme resultat som eksisterende TimeSwitch-regler; ingen ekstra rotationsoverstyring |
| M01 | Vælg B manuelt under rotation; vent to cyklusser; vælg Følg automatisk | B fastholdes; derefter rotation fra første tilladte board, hvis ingen tidsplan er aktiv |
| M02 | Åbn eksplicit board-/profil-link og gammel aktiv screen-plan | Eksisterende linkprioritet bevares |
| L01 | Start Live Remote på aktivt board; vent over rotationsgrænse; gem | Board skifter ikke under session; gemt layout tilhører korrekt board |
| L02 | Gentag L01 med annullering og afbrudt editorforbindelse | Rollback; ingen midlertidige ændringer gemmes; automatisk valg genoptages efter afsluttet session |
| L03 | Forsink client_switch-svar; start Live Remote inden svaret | Ingen skift eller layoutoverskrivning under aktiv session; afviste/stale svar må ikke vinde |
| L04 | Udløs syncConfig under aktiv rotation og under Live Remote | Ingen nulstilling af aktivt udkast eller ukontrolleret gentagelse af skift |
| E01 | Initial HA-state, attributændring, derefter reel state-overgang | Kun gyldig reel overgang aktiverer opt-in regel |
| E02 | Aktivér hændelse til C under rotation; lad den udløbe | C vinder; derefter frisk rotation/TimeSwitch |
| E03 | Ændr TimeSwitch mens hændelse er aktiv | Ved udløb vælges den nu gældende tidsplan |
| E04 | To hændelser med forskellig prioritet; gammel release og gentagne triggers | Højere prioritet vinder; gammel release ignoreres; storm forlænger ikke aktiv hændelse |
| E05 | Udløs hændelse under Studio/Live Remote | Hændelsen kasseres og afspilles ikke efter sessionen |
| E06 | Udløs hændelse under manuelt/eksplicit valg | Valget vinder; ingen uventet overskrivning |
| E07 | Fjern board-/entitetsadgang under aktiv hændelse | Ingen visning af utilgængeligt board; sikker fallback |
| N01 | Afbryd WS under rotation og hændelse; genforbind | Frisk autoriseret konfiguration; ingen replay af gamle HA-hændelser eller ubegrænset kø |
| N02 | Afvis client_switch, simulér langsomt svar og gentagne ticks | Ingen lokal visning af afvist board; ingen ukontrolleret parallel skiftekø |
| U01 | Studio: redigér rotation, gem/annullér og genåbn | Kun eksplicit gemning ændrer plan; layoutudkast og ugeplan bevares |
| U02 | Kiosk, touch, direkte Studio-link og telefonredigering | Eksisterende adgangs- og adresselåsregler bevares; ingen vandret overflow |
| P01 | Kør mindst 30 minutter med to skærme og aktiv kamera-widget | Ingen voksende timer-/WS-kø, konsolfejl eller unødvendig genskabelse af uændrede kameraelementer |

## Rapport
Notér commit-SHA, browser/version, viewport, fixture, faktisk resultat pr. ID (PASS/FAIL/BLOCKED), konsol-/WS-evidens og eventuelle fejl. Fysisk test rapporteres separat fra simuleret browser. Ingen PASS uden faktisk udførelse. A.I.O. har afklaret fasepolitikken: ved pause starter rotationsrækken forfra. Ved genlæsning uden pause fortsætter en ellers gyldig rotation. Kontrollér begge tilfælde særskilt.
