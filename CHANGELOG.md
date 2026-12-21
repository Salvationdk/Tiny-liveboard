## 0.1.81 – panelplan, hvileur og automatisk vejr (test)

- Studio på telefonen: vælg vægpanel, sæt flueben ved layouts og angiv de tider, hvor de skifter. Åbn avancerede layoutværktøjer separat.
- Valgfrit hvileur viser ur og dato i fuld skærm efter to minutter med begge kameraer bekræftet rolige. Tryk én gang for at vende tilbage.
- Vejr vælger en tilgængelig vejrkilde automatisk. DMI kan levere observationer, radar og timeprognose for temperatur uden en særskilt HA-vejr-entitet. Langtidsprognose kræver en kilde, der leverer den.
- Ingen geninstallation nødvendig. Tag backup før HACS-opdateringen; tilbagevenden til v0.1.80 kan vælges via Hent igen. Fysisk APPC, DMI-forbindelse og eget Home Assistant-miljø skal stadig afprøves.

## 0.1.80 – opstartsrettelse

- Sidepanelet kan åbne med en ældre indlæst Tiny LiveBoard-tavle uden at registrere samme element to gange.
- Ingen ændringer i gemte tavler, lager eller opsætning. Lokal regressionstest af opstart; fysisk prøve udestår.

## 0.1.79 – testudgivelse (HACS)

- 12 indlæselige layouts og lokal gennemgang af de 11 designreferencer i tre formater.
- Studio → Indstillinger → Selvtest: målskærmens forbindelse, guidet fjernskift, målt døgnarkiv pr. kamera og øvrig fysisk tjekliste.
- Én lokal JSON-rapport med resultater, tidsstempler og faste fejlårsager, uden optagelser, private adresser eller kontooplysninger.
- Afprøvet lokalt. Fysisk accept på Home Assistant og APPC, faktisk Google-login samt et døgn med to kameraer udestår. Behold backup før opdatering; brug HACS **Hent igen** og din tidligere version ved behov.

## 0.1.53 – installation candidate

- Responsive dashboard and detail views, camera timeline controls and movable PiP.
- Weather sensor overrides, radar and lightning lifecycle improvements.
- Studio alignment, multi-selection, screen profiles and simulated viewport sizes.
- News, calendar, energy, fuel, offers, clock and Lovelace improvements.
- Extracted frontend modules, bounded request caches and lazy-loaded detail views.
- Individual profile backup, admin diagnostics, migration protection and media validation.
- Local static checks: `python scripts/check_local.py` (Python and Node.js required).

Validation pending: local syntax checks, Home Assistant runtime, DMI endpoints, APPC WebView, permissions and backup restoration. No GitHub Actions run. Not a verified release.

# Changelog

## 0.1.52

- Syv lokale vejrikonstile, Studio-forhåndsvisning og animerede vejrbaggrunde.
- Valgfrie DMI-observationer, radarhistorik, zoom, tidslinje og boligmarkering.
- Forenklet geografisk kortlag og valgfri historiske lynmarkeringer.
- Radar er endnu ikke funktionstestet i Home Assistant; afhængigheder og DMI-download skal verificeres.

## 0.1.51

- Retter sidepanelets registrering, så Home Assistant og frontend bruger samme custom-elementnavn.
- Tilføjer en regressionstest for versions- og panelbindingen.

## 0.1.50

- Fjern madplan, indkøbsliste, familieopslag og panelet til netradio og TV-lyd.
- Vis butikstilbud i fuld bredde. Tilbudsoversigten åbnes via **Se alle tilbud**.

## 0.1.49

- Tilføj familiens fælles opslagstavle, en redigerbar ugemadplan med tilbudsbaserede forslag og overførsel af ingredienser til indkøbslisten.
- Styr kompatible afspillere og valgte radiogenveje gennem Home Assistant. Vis valgfri køretid, beskeder, kommende aftaler og kamerabevægelse på vægpanelet.
- Vis bevægelseshændelser med video på 24-timers tidslinjen, og afspil ved 1×, 2× eller 4× med en synlig tilbagevenden til live.
- Tilføj fem temaforhåndsvisninger, solbaseret temaskift, udtryk til vejrikoner samt kildefilter og tekststørrelse i nyhedernes hurtiglæser.

## 0.1.48

- Hent konkrete varetilbud fra Kvickly, 365discount, Lidl og føtex via en valgfri Prej-nøgle i Home Assistants integrationsindstillinger.
- Del daglige opslag mellem skærme, vent ved API-kvotegrænser og vis kildefejl i tilbudsoversigten.
- Fordel visningen på tværs af butikkerne. Fjern også udløbne tilbud fra forsiden ved dansk midnat uden genindlæsning.

## 0.1.47

- Vis kun aktive, daterede varetilbud med produkttekst, pris og billede. Fjern tilbudsavislinks og tomme butiksknapper.
- Hent varer automatisk fra REMA 1000 og Netto. Andre butikker vises kun med en konfigureret kilde, der leverer gyldige varetilbud.
- Bevar gemte indkøbsvarer og fjern udløbne eller ubekræftede priser fra indkøbslistens sum.

## 0.1.46

- Billed-i-billed i udvidet kameravisning med tryk for at bytte, mulighed for at skjule det lille billede og genbrug af streams.
- Dagens optagelser og valgfrit rullende arkiv pr. kamera. En tidslinje viser, hvor der ligger video i de seneste 24 timer. Arkivet holdes inden for lagergrænsen.
- Markér og gem udsnit som separate MP4-klip fra galleriet eller på tværs af sammenhængende arkivsegmenter.

## 0.1.45

- Udvidet vejrudsigt med stedfaner, vindkompas, atmosfære, sol, valgfrie varsler, timegraf, nedbør og ugeprognose.
- Kalender med dag-, firedages-, uge- og månedsvisning, farver, kalenderfiltre og markering af aktuelt klokkeslæt.
- Hurtiglæser til nyheder med søgning, bogmærker og QR til originalartikler. Indkøbslisten kan også overføres som tekst via en lokalt genereret QR-kode.
- Stort medievisningsfelt i galleriet og kameraskift i fokusvisningen.
- Hjem & enheder med valgfri HA-enheder i topbjælken og genvej til Studio.

## 0.1.44

- Vægforsiden viser hurtigadgang til snapshot og kameragalleri, ikoner på informationskortene og den næste aftale.
- Tilbudssiden søger på tværs af seks butikker og viser produktbilleder og kategorier fra kilderne, hvor de er tilgængelige.
- Personlig indkøbsliste med tilbud, egne varer, afkrydsning og deling som tekst. Listen gemmes i Home Assistant og kan åbnes på en anden enhed via samme bruger.

## 0.1.43

- Officielle logoer og daterede tilbudsaviser fra REMA 1000, Netto, Kvickly, 365discount, Lidl og føtex. Vis individuel gyldighed for de REMA- og Netto-varer, der har periodedata.
- Tilbudsvisningen bruger et responsivt gitter med plads til priser og lange produktnavne, samt tydelig genvej til butikkens egen avis.
- Delte kalendere kan vælges som standardskrivemål i Studio. Aftaleformularen forvælger kun kalendere, der kan ændres af den nuværende bruger.

## 0.1.42

- Vis danske helligdage automatisk i kalenderkortet og kalendervisningerne.
- Opret aftaler med klokkeslæt, heldagsbegivenheder og årlige fødselsdage på skærmen. Gem direkte i en valgt Home Assistant-kalender med skriveadgang, herunder Google Kalender.
- Markér dage med begivenheder i månedsoversigten, og genhent den åbne kalender automatisk.

## 0.1.41

- Vægpanellayout med to kameraer, statusbjælke, nyheder og kort til vejr, kalender, priser og tilbud. Fokusvisning og galleri bruger samme visuelle ramme.
- Vejrkortet viser Home Assistants prognoser. Elspotpriser og OK-benzinpriser hentes direkte fra de offentlige kilder uden krav om lokale sensorer.
- Automatiske tilbud fra REMA 1000 og Netto samt officielle tilbudsaviser og valgfri produktdata for Kvickly, 365discount, Lidl og føtex.
- Nyhedsoversigten viser kategorier, hvis feedet leverer dem, billeder fra nyhedskilden og genvej til gemte artikler.

## 0.1.40

- Fordel højden mellem de stablede kameraer oven over den synlige nyhedsbjælke. Bjælkens højde kan justeres med bundkanten fast, og kameraerne bevarer billedformatet.
- Skalér en widgets ramme og indhold med samme faktor. Brug funktionen, når elementets form og indhold er på plads, også når almindelig flytning og størrelsesændring er låst.

## 0.1.39

- Fjern den reserverede topplads på lærredet, så forhåndsvisning og placeringsrammer starter ved skærmens øverste kant. Dashboardets værktøjer ligger oven på visningen.
- Saml Studio-navigation og målskærm på brede skærme. Hold forhåndsvisningen i editorens udkast, og brug hele nyhedsbjælkens højde til ur, dato og nyheder.

## 0.1.38

- Fjern pauseikonet i nyhedsbjælken og vis ur og dato i et separat venstrefelt med egen baggrund. Brug skarpe hjørner.
- Tilføj en bekræftet nulstilling af layouts for alle skærme og profiler. Bevar øvrig opsætning og filer.
- Tilføj en søgbar kortoversigt over Home Assistant-betjeningspaneler og deres visninger med drag and drop og en tilføjelsesknap.

## 0.1.37

- Læg to låste kameraer og en låst nyhedsbjælke ind i standardlayoutet, og saml det valgte elements indstillinger på layoutfanen.
- Gem lokalt redigerede layouts på den registrerede skærm og profil med konfliktkontrol. Vis en tydelig skærmramme og fjern dobbeltvalget for den aktuelle skærm.
- Omdøb medier og kameraernes visningsnavne. Flyt nyhedshandlinger til toppen, tilføj tekststørrelse, og del links eller mediefiler.
- Flyt modtagerlisten og automatisk Google Drev-upload til integrationsindstillingerne. Nye færdige mediefiler uploades fra en lokal kø.
- Vis kommende aftaler via HA-kalenderentiteter, herunder Google Kalender.

## 0.1.36

- Åbn testloggen på den valgte skærm fra Studio. Skærmen bekræfter selv åbningen og starter logning uden genindlæsning.

## 0.1.35

- Tilføj en frivillig testlog i Studio og på målskærmen. Log indlæsning, Lovelace, nyheder, kalender, kameraer, medier og Live Remote Studio.
- Skeln mellem serverens kvittering og et layout anvendt på målskærmen, og mellem bekræftede videoframes og reservebilleder. Tilføj eksport og kopiérbar tekst uden adresser, tokens eller brugerindhold.

## 0.1.34

- Fjern Tiny LiveBoards egen vejrmotor, eksterne vejrkilder og MQTT-afhængighed. Flyt eksisterende vejrwidgets til native Home Assistant-kort med samme layout, når en vejrentitet er konfigureret.
- Genopbyg Studio med kompakt navigation, et særskilt lærred, kategoriserede indstillinger og synlig gemmestatus. Bevar den eksisterende Live Remote-protokol.
- Find Lovelace-kort gennem betjeningspanel og visning. Kopiér enkelte kort eller en samlet kortstak. Vis originalen som webside, når indlejring er mulig.
- Hent profilens nyheder ved direkte Studio-opstart. Bevar standardkilder ved indlæsning af ældre profiler. Vis kildestatus, og læs RSS og Atom fra servere, der mærker deres feeds som HTML.
- Afvis manglende og utilgængelige kameraentiteter, før baggrundsopgaver anmoder Home Assistant om en streamadresse.

## 0.1.33

- Give Studio explicit tabs for cameras, weather, news, calendar and screen profiles. Group related camera controls and move weather icon options alongside weather settings.
- Keep save and import messages visible across tabs. Accept full-width compact news widgets and higher layers when importing a backup.
- Match theme scaling settings to Live Remote Studio and preserve old profiles. Make animation speed presets update the active speed.

## 0.1.32

- Show rendered cards on Studio’s editable canvas with shared layering, selection, positioning, design and visibility controls.
- Added movable news tickers, clock, calendar, text and image widgets. Existing profiles can move the dock into the layout with their settings.
- Added per-element weekly schedules, overnight intervals and a temporary display override.
- Added entity registry filters, weather measurement icons, unit overrides, Kelvin, wind bearing formats and 12/24-hour time.
- Check actual video frame progression, retry stopped streams and report camera status without including stream URLs. Avoid requests for unavailable Home Assistant camera and weather entities.

## 0.1.31

- Extended weather unit choices for precipitation, visibility and air pressure. Wind speed uses the Danish label km/t.
- Preserve small precipitation measurements when choosing metres.

## 0.1.30

- Added standalone weather widgets for current conditions, hourly and daily forecasts, rain and lightning, wind, warnings, sun and moon, DMI measurements, and pollen and advice.
- Improved weather source and freshness feedback, shared forecast caching, and separate MeteoAlarm and WIS2 statuses.
- Added Lovelace card selection from existing dashboards, templates, and validated YAML or JSON. Native cards render through Home Assistant's card factory.
- Added searchable entity selection and optional full-screen controls per widget and for the main weather panel.
- Added selectable units for temperature, wind speed, precipitation and pressure in LiveBoard weather views.
- Added weather and entity icons. News sources show their icon with a text fallback if it cannot load.
- Fixed startup when Home Assistant assigns its connection before the LiveBoard panel finishes loading.

## 0.1.29

- Added automatic, persistent browser registration with viewport and device diagnostics, naming, online status and a primary display.
- Added WebSocket-based Live Remote Studio sessions with per-device and per-profile saves, live undo, rollback, throttled updates and conflict handling.
- Reused the adaptive renderer for the dashboard and Studio preview. Position-only updates retain camera and widget elements.
- Versioned the HA panel entry module and added visible startup diagnostics for older WebViews.

## 0.1.28

- Added an administrator-only Studio sidebar entry that starts without camera streams.
- Kept a Studio shortcut on non-kiosk screen profiles and displayed feedback when Studio opens or fails to open.

## 0.1.27

- Studio can preview the measured viewport of a registered screen, with the same layout geometry and type scale as the dashboard.
- Screen-aware scaling adjusts text and controls while retaining minimum readable text and touch targets.

## 0.1.26

- Added Chromium/WebView 96 fallbacks for Studio configuration cloning, request timeouts and responsive CSS.
- Dashboard now fills the viewport by default, with optional 16:9 and adjustable text and controls per profile. Improved touch targets and ticker readability.
- Improved camera fallback and retry behavior. Capture waits for real video frames, requests a fresh Home Assistant source once when needed and validates saved recordings.

## 0.1.25

- Restored the administrator’s Studio button on the default kiosk dashboard. The toolbar stays within the viewport on narrow screens.
- Added an administrator-only shortcut at `/tiny-liveboard?studio=1`.

## 0.1.24

- Fixed installation on Home Assistant Core with Python 3.14 by allowing the Core-compatible aiomqtt 2.5 series and later compatible 2.x versions.
- Registered the sidebar before starting WIS2. The connector initializes TLS off the event loop, retries broker failures with backoff and leaves MeteoAlarm Atom available independently.

## 0.1.23

- Restored camera signal diagnostics in focused view. Recording status and WebRTC statistics are collected while their controls are visible.

## 0.1.22

- Removed the legacy precipitation overlay and migrated the external weather setting for existing profiles.
- Added public HTML article metadata support, bounded news fetches and corrected weather and warning freshness handling.
- Tightened media, configuration and WebSocket lifecycle management.

## 0.1.21

- Added per-profile Home Assistant access checks and filtered client configuration.
- Moved camera captures into private storage with expiring playback grants. Added direct RTSP support to motion and prebuffer.

## 0.1.20

- Reused the dashboard renderer for Studio live preview and stored themes centrally.
- Centered the 16:9 dashboard in the available viewport.

## 0.1.19

- Added Home Assistant calendar events in Tiny Calendar, bounded archive storage and used publisher publication dates.
