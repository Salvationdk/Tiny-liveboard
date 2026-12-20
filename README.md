# Tiny LiveBoard

Tiny LiveBoard is a Home Assistant integration for a responsive wall display. The sidebar panel and optional Lovelace card use the same saved configuration and renderer. Studio is available to administrators from the unprofiled sidebar panel.

[Private Google-tjenester](docs/google-services.md) · [Driftsprøve og tilbagevej](tests/operational-recovery.md)

## Installation og opdatering

1. Tilføj dette repository i HACS som en brugerdefineret integration, og installér den ønskede version. Ved manuel installation kopieres hele `custom_components/tiny_liveboard` til Home Assistants `config/custom_components`.
2. Genstart Home Assistant. Gå til **Indstillinger → Enheder og tjenester → Tilføj integration → Tiny LiveBoard**. Vælg eksisterende kameraentiteter, hvis de skal konfigureres med det samme.
3. Åbn **Tiny LiveBoard** i sidebjælken med en administratorbruger. Tryk **Studio**. Brug **Gem** nederst i Studio efter ændringer.
4. Efter opdatering af en manuel installation, genstart Home Assistant og genindlæs vægskærmens browser. Ved opdatering fra en tidligere version flyttes registreringer i den tidligere delte mediemappe til privat lagring, når filsystemet tillader det. Hvis en fil ikke flyttes, viser Home Assistant en advarsel i loggen.

HACS-konfigurationen angiver Home Assistant 2025.6 som minimum. FFmpeg skal være installeret i samme miljø som Home Assistant for direkte RTSP, optagelse, bevægelsesanalyse og videominiaturer.

### Vis Tiny LiveBoard som kort i Lovelace

Tilføj JavaScript-modulressourcen `/tiny_liveboard/display.js?v=0.1.80`. Opret derefter et manuelt kort.

```yaml
type: custom:tiny-liveboard-card
height: 480
profile: Køkken
```

Højde angives i pixels fra 240 til 2400. `profile` er valgfri. Brug én aktiv visning af samme kamera pr. skærm, når videoforbruget skal holdes nede.

### Vælg et design i Studio

Under **Layout → Tema og layoutindstillinger → Dashboardtemaer** kan du vælge **Neon Blue**, **Purple Glass**, **Emerald Tech** eller **Midnight**. **Tilpas paletten** kopierer farverne til et brugerdefineret tema, som du kan redigere. Tryk **Gem** for at anvende udkastet. Temavalget ændrer ikke placering af kort, skærmvalg eller tidsplaner.

### Skift LiveBoard på panelet

Åbn **LiveBoard** i panelets værktøjslinje, vælg en profil, og tryk **Skift**. På touch kan du også stryge i feltet **Stryg til næste eller forrige**. **Følg automatisk** eller genindlæsning skifter tilbage til den hidtidige automatiske visning. Den manuelle tilstand ændrer ingen ugeplaner eller tilladelser og blokeres under Live Remote-redigering. Værktøjslinjen vises ikke, hvis kiosk skjuler den.

### Skift én skærm fra Studio

Som administrator: åbn **Studio → Skærme og profiler → Kontrolcenter**. Vælg en online skærm og et af dens tilladte LiveBoards. Skift ikke under aktiv Live Remote-redigering. Skærmen skal kvittere, før Studio bekræfter et skift. Ved **Skift ikke bekræftet**, kontrollér skærmens status og prøv først igen efter en frisk opdatering; et mistet svar kan ikke afgøre, om layoutet er blevet vist. Fysisk accept skal udføres med et testlayout og en kendt tilbagevej. Gruppevisning er særskilt.

### Brug en layoutskabelon

Åbn **Studio → Layout → Layoutskabeloner**. Vælg en skabelon og **Liggende** eller **Stående** for at se kortenes placering. **Anvend i udkast** erstatter kort og placeringer i det aktuelle udkast; brug **Fortryd** for at gå tilbage, eller **Gem** for at beholde ændringen. Afslut en aktiv Live Remote-redigering, før du anvender skabelonen.

### Brug Studio på telefonen

Åbn **Layout**, og tryk **Forhåndsvisning** eller **Indstillinger** for at skifte visning på en smal skærm. Samme udkast og samme gemmeknap bruges i begge visninger. På en bred skærm er forhåndsvisning og indstillinger synlige samtidig.

Vælg et element direkte i forhåndsvisningen eller i laglisten under den. Listen viser også skjulte elementer og kort, der ligger bag andre kort. **−** flytter det valgte element ét lag tilbage, og **+** flytter det ét lag frem. Tryk **Redigér** for at åbne dets indstillinger.

Brug pilene under forhåndsvisningen til at flytte et synligt, ulåst element. Vælg et trin på **0,1 %, 1 % eller 5 %** af målskærmens layout. Trinet gælder også ved træk. Med tastatur kan du vælge et element med Tab, bruge piletasterne, holde Shift nede for trin på 5 % og åbne indstillinger med Enter. Fortryd med Ctrl+Z og gentag med Ctrl+Shift+Z. På Mac bruges Cmd.

**Fortryd** bevarer også elementer, der mangler en entitet eller kortkode. De findes kun i det åbne udkast. Udfyld dem, før du gemmer.

### Skift automatisk mellem LiveBoards med TimeSwitch

1. Åbn **Studio → Skærme og profiler → Skærmtilknytning**. Vælg et skærm-ID og en allerede gemt profil. Den er skærmens faste valg uden for de planlagte tidsrum.
2. Åbn **Automatiske profilskift · TimeSwitch**. Vælg skærmen og tryk **Tilføj tidsplan**. Vælg LiveBoard, ugedage og tider i Home Assistants tidszone. Fra mandag kl. 22 til kl. 7 betyder mandag aften til tirsdag morgen.
3. Tryk på en dag i ugeoversigten for at læse tidsrum og begrundelser. **Planlagt nu** beregnes ud fra udkastet. Skravering viser overlap. Den første regel vinder. Brug **Flyt op** og **Flyt ned** til at ændre prioriteten på den valgte skærm.
4. Tryk **Gem kun skærmplan**. Det gemmer skærmtilknytninger og ugeplaner for alle skærme. Andre layoutændringer forbliver i dit udkast. Nye profiler skal først gemmes med **Gem som fælles standard**. **Gem på skærm** gemmer kun et lokalt layout.
5. Åbn skærmlinket, fx `/tiny-liveboard?screen=stue`, på den fysiske skærm. En direkte profil eller et direkte board-link har forrang. Ugeoversigten viser planen, mens enhedens faktiske visning også afhænger af forbindelse og brugeradgang.

Regler starter på det valgte minuttal og slutter umiddelbart før sluttidspunktet. Når uret stilles frem, springes de manglende lokale minutter over. Når uret stilles tilbage, gælder reglerne begge gange. Et ugyldigt tidszonenavn giver skærmens faste valg.

### Omdøb et gemt LiveBoard

Åbn **Studio → Skærme og profiler → Dashboardprofiler**, vælg en gemt profil, skriv et nyt visningsnavn, og tryk **Omdøb LiveBoard**. Knappen gemmer kun navnet. Selve profilnøglen er uændret, så tidligere links, Lovelace-opsætning, skærmvalg og tidsplaner fortsat virker. Hvis en editor var åben på en anden enhed, kan den skulle genåbnes før næste gemning.

### Indsæt et Lovelace-kort i Tiny LiveBoard

1. Åbn **Studio → Layout → Vælg og træk Home Assistant-kort** over layoutfladen.
2. Vælg et betjeningspanel og en visning. Du kan bladre i kortene eller søge efter kortets navn, type eller entitet.
3. Træk kortet til den ønskede plads på layoutet. På touch kan du også trykke **Tilføj** og flytte kortet på layoutfladen bagefter. Tryk **Gem** eller **Gem på målskærm**, når du er færdig. Når et element har det ønskede udseende, kan **Position og størrelse → Skalér ramme og indhold (%)** ændre hele elementets størrelse med én faktor, også når placeringen er låst.

Du kan stadig bygge et kort fra en skabelon eller indsætte YAML eller JSON under **Layout → Tilføj element → Lovelace-kort**.

Kortet gemmes som en kopi. **Kopiér visning som kortstak** medtager visningens faste kort. Dashboardets originale layout, navigation, adgangsregler for visninger og automatisk byggede kort følger ikke med. Kopiér kun kort til profiler, hvor den gengivne konfiguration må være synlig. **Vis original som webside** giver en valgfri iframe til en eksisterende visning. Det kræver, at Home Assistant og visningen tillader indlejring. Individuelle kort har ingen vedvarende reference til deres original. HA's kortmotor står for rendering og betjening. Tiny LiveBoard kan vises som kort på andre dashboards. At indlejre det i sig selv giver en fejlbesked. Kort fra et automatisk opbygget dashboard kan kræve YAML fra kodeeditoren. Understøttelse af tredjepartskort afhænger af deres registrerede Lovelace-ressourcer og målskærmens browser. Kort, der kræver en bestemt Lovelace-visning eller funktioner, som WebView 96 mangler, kan have begrænset funktionalitet. For andre HA-elementer vælger du først typen, f.eks. **Tænd / sluk**, og søger på venligt navn eller entitets-ID.

## Vægpanel til APPC og andre landskabsskærme

Åbn **Studio → Layout → Vægpanel fra dine billeder**, anvend vægpanellayoutet og gem på den valgte skærm. Start med dine eksisterende kameraer og nyhedskilder. Layoutet har dato og ur i toppen, to kameraer side om side, fire informationskort og nyheder nederst. Tryk på et kamera eller kort for at åbne detaljevisningen. Top- og nyhedsbjælken bliver synlige.

| Kort | Datakilde og opsætning |
|---|---|
| Vejrudsigt | Åbn kortet for vindkompas, atmosfære og sol, timegraf, nedbørsprognose og syvdagesudsigt. Stedfanerne kommer fra dine `weather.*`-entiteter, fx Met.no. Tilknyt en matchende sol- eller varselsentitet i kortets indstillinger, hvis din vejrentitet mangler disse oplysninger. Varsler vises med deres faktiske kildetekst. |
| Kalender | Viser begivenheder fra de valgte Home Assistant-kalendere, herunder Google Calendar, hvis den er tilsluttet. |
| El- og benzinpriser | Henter dansk spotpris fra Energinet og prisen på Blyfri 95 fra nærmeste OK-station med en offentlig pris. Standardvalget bruger Home Assistants placering. Spotprisen er ekskl. tariffer og afgifter. Benzinhistorik opbygges af de observationer, integrationen selv henter. |
| Ugens tilbud | Vis konkrete varer med tekst, pris, produktbillede og gyldighed. REMA 1000 og Netto hentes automatisk. Med en Prej-nøgle hentes også tilbud fra Kvickly, 365discount, Lidl og føtex. |

På vægpanelet åbner **Galleri** optagelserne for det valgte kamera, og **Dagens optagelser** åbner den lokale dags tidslinje. Kameraet i fokus beholder det andet kamera som **Billed-i-billed**, når begge er synlige og må vises i fuld skærm. Tryk på det lille billede for at bytte. Brug **Billed-i-billed** til at skjule eller vise det igen.

### Tilbagespoling og klip

1. Åbn **Studio → Datakilder → Kameraer → Optagelse, lager og adgang → Rullende arkiv**. Slå tilbagespoling til pr. kamera, og tryk **Gem fælles datakilder**. Brug en stream, som giver video, din browser kan afspille, fx H.264 på APPC.
2. Åbn kameraet i stor visning, og tryk **Spol tilbage**. Den blå del af tidslinjen viser gemt video. Du kan vælge et klokkeslæt eller vælge en optagelse på listen. De seneste billeder vises, når det aktuelle segment er færdigt, typisk efter cirka ét minut.
3. Markér start og slut på tidslinjen, og tryk **Gem markeret klip**. Du kan gemme op til fem minutter hen over flere sammenhængende segmenter. Klippet gemmes i galleriet som en separat MP4-fil. Du kan også markere et udsnit i en allerede gemt video i galleriet.

Arkivet bygges op fra det øjeblik, funktionen aktiveres. Det bruger som standard samlet 8 GiB, som kan ændres i Studio. Ældste segmenter udløber efter 24 timer eller tidligere ved lagergrænsen eller lav fri plads. Ved 1 Mbit/s bruger ét kamera ca. 10 GiB i døgnet. Selve arkivet ligger lokalt. Når Drive-upload er slået til, kommer de klip, du aktivt gemmer, i samme uploadkø som øvrige optagelser.

Kalenderen har dag-, firedages-, uge- og månedsvisning. Åbn nyheder fra bjælken for at se hovedhistorie, overskrifter og hurtiglæser. Du kan scanne artiklens link direkte fra hurtiglæseren.

For **Hjem & enheder** skal du vælge Home Assistant-entiteter i Studio under vægpanelets dato- og urelement. Panelet viser kun enheder på den valgte liste. TV-kilder og tænd/sluk afhænger af funktioner og tilladelser i Home Assistant. Tandhjulet i topbjælken åbner Studio.

### Topbjælke og tema

- Vælg en valgfri køretidssensor og en beskedsensor eller `input_text` i vægpanelets dato- og urelement i Studio. Brug Home Assistant-automatiseringer til tidsstyrede beskeder om fx lys eller elpris. Når beskeden er tom, kan topbjælken vise næste aftale inden for 90 minutter, hvis kalenderkortet har data.
- Kameraets bevægelsessensor kan vise en kort besked med **Se kamera** og **Afvis**. Under **Spol tilbage** kan du vælge hændelser med gemt video, bruge 1×, 2× eller 4× og vende tilbage til live. På en bred vægskærm kan det eksisterende andet kamerabillede følge med ind i afspilningen.
- Vælg vægtema i Studio. **Auto · sol op/ned** bruger `sun.sun`, når den er tilgængelig. Vejrdetaljen har tre visuelle ikonudtryk og valgfri baggrund baseret på den valgte vejrentitets tilstand. Vejr, radar og varsler i referencebillederne har forskellige kilder. Varsler vises kun fra en tilknyttet entitet, og radaren kræver en separat kilde.

Åbn **Ugens butikstilbud** for at søge på tværs af butikkerne og filtrere efter de kategorier, som kilderne leverer.

### Flere butikker via Prej

1. Hent din personlige API-nøgle under [Min konto hos Prej](https://prej.dk/konto).
2. Åbn **Indstillinger → Enheder og tjenester → Tiny LiveBoard → Konfigurer**. Indsæt nøglen i **API-nøgle til Prej** og gem. Feltet kan stå tomt ved senere ændringer. Brug **Fjern gemt Prej-nøgle** for at slå kilden fra.
3. Genindlæs dashboardet og åbn **Ugens butikstilbud**. Butikker vises, når de har aktuelle varer med pris, et indlæseligt produktbillede og både start- og slutdato. Datoerne gælder til og med den viste slutdato i dansk tid. For føtex vises et udvalg af dagligvarer. Lokale priser og betingelser kan variere.

Home Assistant deler dagens hentede udvalg mellem skærmene. Integrationen henter op til 100 kandidater pr. butik pr. opdatering, og den afventer automatisk ved kvotegrænser. Nøglen gemmes i integrationsindstillingerne og sendes kun til Prej. Billeder vises fra kendte billedværter, og [Prejs API-vilkår](https://prej.dk/vilkaar-api) beskriver, at Prej ikke giver en licens til tredjepartsbilleder. Afklar billedrettigheder med kilden, hvis visningen skal bruges uden for hjemmet eller deles offentligt. Gratisplanen er til ikke-kommerciel brug.

En Home Assistant-entitet kan fortsat levere varer for en butik via attributten `offers` eller `items`. Hver række har `name`, `price`, `image` (HTTPS), `valid_from` og `valid_until` (`YYYY-MM-DD`). `description` og `category` er valgfrie.

## Live Remote Studio

1. Åbn **Tiny LiveBoard** på APPC'en. Standardadressen registrerer automatisk browseren, også uden et skærm-ID i URL'en.
2. Åbn **Tiny LiveBoard Studio** på telefonen som administrator. Vælg APPC'en under **Målskærm**. Enhederne har hvert sit ID, selv med samme HA-login. Første gang kan du genkende APPC'en på målene og gemme navnet samt markere den som **Primær skærm**.
3. Tryk **Start live-redigering**. Studio henter målskærmens aktive profil og eventuelle tidligere gemte tilpasninger. Træk, størrelse, eksisterende widgets, tema og den manuelle nyhedstekst virker live på målskærmen. Den manuelle tekst vises i nyhedsbjælken, når feeds ikke viser overskrifter.
4. Tryk **Gem på målskærm** for at gemme layoutet for den aktuelle profil på den valgte enhed. **Fortryd** sender det foregående layout tilbage til skærmen. **Annullér live** genskaber det gemte layout. Hvis en af forbindelserne brydes, genskabes det gemte layout og en ny live-session kan startes efter genforbindelse.

Skærm-ID og sidste mål bevares efter genstart. Browserdata skal bevares, og den samme HA-adresse skal bruges på målskærmen for at genkende dens browser-ID. Studio viser viewporten i CSS-pixel, enhedens rapporterede skærmmål, DPR, orientering og frontendversion. Skærmpixel beregnes ud fra browserens skærmmål og DPR. Hvis to faner i samme browser åbner et dashboard, repræsenterer den sidst åbnede visning den browser.

## Studio og skærmprofiler

APPC-15DSKP med Android 9 og WebView 96 er det primære kompatibilitetsmål. Under **Studio → Layout** fylder **Tilpas automatisk** skærmen i stående og liggende format. **16:9** kan vælges til en bestemt skærmprofil. **Tekst og betjening** kan sættes til 90–150 %. Eksisterende brugerdefinerede placeringer beholder deres relative koordinater. Nyhedsbjælken får en separat linje til overskrifter på smalle skærme.

Studio måler det tilgængelige visningsområde i browseren i CSS-pixel. En skærm rapporterer sine mål til Home Assistant. Vælg den under **Målskærm** for at se en forhåndsvisning i dens mål. Studio skalerer hele forhåndsvisningen ned, hvis editoren er smallere. Live-redigering indlæser den valgte skærms aktuelle layout. Tekst og betjening skaleres automatisk efter visningsområdet, og profilens procent finjusterer den automatiske skalering.

Som administrator kan du åbne **Tiny LiveBoard Studio** direkte fra Home Assistants sidebjælke eller via `/tiny-liveboard-studio`. Studio åbner uden at starte dashboardets videostreams. Den tidligere adresse `/tiny-liveboard?studio=1` virker også. På standardpanelet vises Studio-knappen også, når kiosk er slået til.

- **Layout** har flytning, størrelsesændring, lag, synlighed, fortryd og gentag. Hold Shift for et grovere gitter. Forhåndsvisningen bruger dashboardets renderer og viser de aktuelle entitetstilstande. Kamerafelter repræsenteres af navn og billedformat. Brug **Forhåndsvis** under kameraopsætningen til en rigtig kameratest.
- **Design** indeholder temaer, farver og typografi. Gem et tema i det centrale bibliotek og indlæs det i et andet layout eller en anden profil. Tryk **Gem** nederst for at gemme biblioteket på serveren.
- **Skærme og profiler** gemmer layout og indstillinger under et navn. Tildel et skærm-ID, fx `kitchen`, og åbn `/tiny-liveboard?screen=kitchen` på skærmen. Tidsplaner bruger Home Assistants tidszone, understøtter intervaller over midnat og vælger den første regel, der passer. En tilladt eksplicit profil kan vælges med `?profile=Køkken`.
- Angiv de tilladte Home Assistant-bruger-ID’er på hver profil, som skal have begrænset adgang. Et tomt felt tillader alle aktive HA-brugere. Sidebjælkens standardkonfiguration kan tildeles på samme måde. Brug en almindelig Home Assistant-bruger på vægskærmen.
- **Kiosk** skjuler LiveBoards værktøjslinje på skærmen. Fuldskærm styres af browseren og kræver normalt et tryk. Home Assistant-menuen og enhedens strømstyring håndteres via klienten eller operativsystemet.
- **Diagnostik** viser skærmenes seneste livstegn. En skærm markeres offline efter 90 sekunder. Studio kan eksportere og importere konfigurationsbackup. Backup fra en administrator kan indeholde private adresser og legitimationsoplysninger og skal opbevares privat.

### Find indstillingerne i Studio

| Sektion | Indhold |
|---|---|
| Layout, Tilføj element og Lag | Placering, forhåndsvisning, nye kort og lagrækkefølge. |
| Elementindstillinger, Design og Tidsstyring | Den valgte komponents indhold, udseende og synlighed. |
| Datakilder | Fælles kameraer, nyhedskilder og kalendere. |
| Skærme og profiler | Enhedsnavn, profilskift, kiosk og backup. |
| Diagnostik | Browseroplysninger, frontendversion og seneste livstegn. |

### Placering, lag og tidsstyring

Under **Studio → Layout** vises dashboardets faktiske indhold på layoutfladen. Vælg et element på fladen eller i **Lagoversigt**. Navn, lås, position, lag, duplikering, fjernelse, design og tidsstyring findes ved det valgte element. Rammen viser målets layoutgrænse, og målene står over lærredet. Træk i elementet eller dets nederste højre håndtag, eller indtast procentmål under **Position og størrelse**. Træk rækkefølgen i lagoversigten, eller brug knapperne til at flytte forrest, bagest, ét lag frem eller ét lag tilbage. Elementer kan ligge oven på hinanden. Vælg **Afprøv kort** for at betjene de indsatte Lovelace-kort i forhåndsvisningen og **Redigér placering** for at genoptage layoutredigering.

**Elementindstillinger** viser navn, synlighed, lås og fuldskærm for det valgte element. **Design** og **Tidsstyring** følger det samme valgte element. Under **Tilføj element** kan du søge i korttyper. Ved valg af Home Assistant-entitet kan du søge eller filtrere efter entitetstype, område, enhed og integration, når oplysningerne findes i HA-registret. Den centrale temafarve gælder som udgangspunkt. Hvor elementet understøtter det, kan du sætte blandt andet baggrund, gradient, indholdets gennemsigtighed, ramme og typografi. Indlejrede Lovelace-kort styrer fortsat deres eget indre design.

Et element uden tidsintervaller er synligt hele døgnet, når det er aktiveret. Vælg ugedage og et eller flere intervaller i **Tidsstyring**. Ved et interval fra 22.00 til 04.00 hører tiden efter midnat til den valgte startdag. Klokkeslættene følger Home Assistants lokale tidszone. Brug **Vis planlagte i 15 min.** på dashboardet for midlertidigt at vise ellers skjulte planlagte elementer. Faste hovedkameraer frigiver visningsforbindelsen, mens deres tidsstyring skjuler dem. Hovedkameraer kan skjules og låses. Duplikerede hovedkameraer oprettes som et Lovelace-kamerakort og bruger Home Assistants kortfunktioner.

De to hovedkameraer deler automatisk den ledige højde, når de er stablet over en synlig nyhedsbjælke. Kameraerne bevarer videobilledets format. Ved en bjælke langs bunden kan du ændre **Højde (%)**, også når placeringen er låst.

### Nulstil kun layout

Åbn **Studio → Skærme og profiler → Nulstil layout på alle skærme**. Bekræft i afkrydsningsfeltet, og tryk **Nulstil alle layouts**. Det genskaber standardplaceringer, synlighed og widgets for fælleslayoutet, profiler og individuelle skærme. Dine eksisterende Home Assistant-kort og betjeningspaneler, kameraopsætningen, visningsnavne, temaer, optagelser, nyhedskilder og skærmregistreringer bevares.

## Nyheder og Tiny Calendar

Standardlayoutet viser to låste kameraer til venstre og en låst, firkantet nyhedsbjælke nederst. Ur og dato vises i venstre side med en separat baggrundsfarve, som kan ændres under bjælkens **Design**. Højre side er ledig til dine kort. Ældre faste nyhedsbjælker vises automatisk som et element i layoutet. Profiler med fravalgt fast bjælke og egne widgets bevares. Vælg bjælken på lærredet, og lås den op for at flytte den. Brug **Layout → Tilføj element → Nyhedsbjælke** til ekstra bjælker.

Hver bjælke har egne indstillinger for hastighed, retning, ur, overskrift, beskrivelse, tidspunkt, kildeikon og kildenavn. Ikon og kildenavn styres hver for sig. Tryk på pause eller på en overskrift for at klikke sig videre til nyheden.

Under **Studio → Datakilder → Nyheder** kan du vælge danske kilder og tilføje egne med `Navn | https://eksempel.dk/feed` pr. linje. Brug **Kontrollér gemte nyhedskilder** til at se status for den valgte profil. RSS, Atom og offentlige HTML-sider med struktureret artikelmetadata understøttes. Google News-kilder kan levere links uden synlig udgiveradresse. Artikler åbnes fra tickeren. Den tilgængelige beskrivelse og udgiverens link bruges, hvis siden kræver abonnement eller mangler åbne artikeldata. Breaking kræver en eksplicit kategori i feedet og en gyldig, aktuel udgivelsesdato.

Gem en artikel i læseren og åbn kalenderikonet i tickeren. Arkivet er personligt. Det bruger udgivelsesdatoen eller en markeret gemmedato. Arkivet har højst 500 gemte artikler pr. bruger og et fælles lagringsbudget på ca. 32 MiB. Ved overskridelse fjernes de ældste gemninger først. Du kan også fjerne artikler manuelt.

### Helligdage og aftaler

Danske helligdage vises automatisk, også uden en tilknyttet kalender. Bevægelige helligdage følger påsken. Store bededag vises i historikken til og med 2023. Helligdagene vises i Tiny LiveBoard og oprettes ikke som aftaler i Google Kalender.

1. Opret fx en **Familie**-kalender i [Google Kalender](https://calendar.google.com/). Invitér familien, og giv den Google-konto, du bruger i Home Assistant, ret til at ændre aftaler på kalenderen. Acceptér invitationen fra den konto, hvis kalenderen ejes af en anden.
2. Tilføj [Google Kalender](https://www.home-assistant.io/integrations/google/) med **læse- og skriveadgang** i Home Assistant. Brug [Lokal kalender](https://www.home-assistant.io/integrations/local_calendar/) til aftaler, der kun skal ligge i Home Assistant.
3. Vælg den delte kalender under **Studio → Datakilder → Kalender**, vælg den også under **Standardkalender til nye aftaler**, og tryk **Gem fælles datakilder**.
4. Åbn kalenderkortet, og tryk **+ Ny aftale**. Kontrollér navnet i feltet **Kalender**, inden du gemmer. Du kan vælge klokkeslæt, heldagsbegivenhed eller en fødselsdag, der gentages årligt. Fødselsdage den 29. februar vises den sidste dag i februar i år uden skuddag.

Familien kan åbne den samme kalender i Google Kalender. Aftaler fra skærmen skrives direkte til den valgte kalender via Home Assistant. Ændringer fra Google vises efter Home Assistants synkronisering. Hvis kalenderen vises i Home Assistants kalenderoversigt, men ikke kan vælges til nye aftaler, så kontrollér både delingstilladelsen i Google og adgangstypen i Home Assistant. Datoer og tider følger Home Assistants tidszone.

## Kameraer, bevægelse og medier

HA-kameraentiteter er den anbefalede afspilningsvej for vægskærme. Ved eksisterende go2rtc kan administratoren angive serveren og vælge en stream. Til HTTPS skal go2rtc være tilgængelig via HTTPS/WSS. Discovery kræver browseradgang og CORS. go2rtc's egen adgang skal konfigureres hos udbyderen.

Ved udfald prøver direkte go2rtc-visning WebRTC, MSE og MJPEG. Hvis profilen også har et Home Assistant-kamera, kan visningen fortsætte dér. Ved længere udfald kan HA-visningen vise et stillbillede og prøve livevideo igen. Kontrollér kamerakilden i Home Assistant eller go2rtc ved vedvarende RTSPS 404 eller timeout. Tiny LiveBoard henter en ny HA-streamadresse ved et mislykket første optageforsøg og validerer video før den melder en fil gemt.

RTSP(S) bruges på serveren til optagelse og bevægelsesanalyse. Brug en HA-kameraentitet eller go2rtc til at vise selve streamen i browseren. Bevægelse kan komme fra billedanalyse eller en HA-binærsensor. Prebuffer på op til 30 sekunder bruger FFmpeg og kræver en fungerende stream. Arkivet gemmer snapshot- og optagelsesfilernes tid, størrelse og låsestatus. Låste filer er undtaget oprydning. Standardoprydning kører hver time med 30 dages opbevaring og 5 GiB kvote.

Galleriet kontrollerer profilens tilladelser og HA-kameraadgang. Afspilningslinks er tidsbegrænsede og filspecifikke. Del dem kun med brugere, der må se optagelsen.

## Vejrkort fra Home Assistant

Tilføj et native vejrkort eller et installeret HACS-kort via **Studio → Layout → Vælg og træk Home Assistant-kort**. Kortet følger Home Assistants og kortets egne enhedsindstillinger.

Fra 0.1.34 migreres gemte vejrwidgets med en HA-vejrentitet til Home Assistants vejrkort. Placering, lag, synlighed, lås, design og tidsstyring følger med. Hvis en widget mangler en entitet, får dens plads et kort med en vejledning. Egen vejrberegning, varsler og vindkort er fjernet. Home Assistants integrationer og entiteter beholdes.

### Modtagere, deling og Google Drev

Åbn **Indstillinger → Enheder og tjenester → Tiny LiveBoard → Konfigurer**. Skriv én modtager pr. linje som `Navn | mail@eksempel.dk`. De vises som valg i deling fra nyhedslæseren og mediegalleriet for administratorer. Nyhedslæserens øverste linje har ikoner til at gemme, dele, åbne originalen og ændre tekststørrelsen. Omdøb billeder og optagelser i galleriet. Visningsnavnet ændrer ikke den interne filnøgle eller kameratilladelserne.

**Del med en app** bruger enhedens delingsmenu, når den understøttes. Modtagere behøver ingen adgang til Home Assistant. Nyheder deles som offentlige links. Kameraoptagelser deles som filer eller hentes til manuel vedhæftning. En mailkladde indsætter modtageren, men vedhæfter ikke mediet automatisk.

Tilføj [Google Drev i Home Assistant](https://www.home-assistant.io/integrations/google_drive/) og vælg kontoen i Tiny LiveBoards integrationsindstillinger. Nye snapshots og færdige videoer kopieres automatisk til mappen **Tiny LiveBoard** i kontoens Mit drev. Optagelsen gemmes først lokalt. Køen bevares ved genstart og forsøger igen ved forbindelsesfejl. Indstillingen gælder nye optagelser, og lokale oprydningsregler gælder fortsat. Se kø og status i **Studio → Diagnostik → Vis status for Google Drev**.

### Fejlsøg kamera og vejr

- **Kamera ikke fundet eller Tuya kræver godkendelse.** Genautentificér Tuya under **Indstillinger → Enheder og tjenester**. Kontrollér, at kameraentiteten findes og kan afspilles i et almindeligt HA-kort, før den vælges i Studio. [Tuya i Home Assistant](https://www.home-assistant.io/integrations/tuya/)
- **RTSPS 404, EOF eller ingen videopakker.** Kontrollér den oprindelige kilde i Home Assistant eller go2rtc. Tiny LiveBoard opretter en ny afspilning efter forbindelsesfejl og viser den seneste bekræftede videoframe under **Signal**. Åbn kameraet i fokus og brug **Genstart kamera** til at prøve manuelt. MJPEG og stillbilleder er markeret særskilt, fordi en billedvisning alene ikke bekræfter, at frames fortsat kommer frem.
- **Manglende vejrentitet.** Vælg en tilgængelig `weather.*` i Lovelace-kortets opsætning. Prognosetyper og målinger afhænger af vejrtjenesten. [Vejr i Home Assistant](https://www.home-assistant.io/integrations/weather/)

### Testlog fra telefon og vægskærm

1. På telefonen åbner du **Studio → Diagnostik → Testlog** og trykker **Start logning**.
2. Vælg APPC'en under **Målskærm**, og tryk **Diagnostik → Åbn testlog på målskærmen**. Skærmen skal være online med 0.1.36 eller nyere. Den åbner testloggen og starter logning uden at genindlæse dashboardet. Lokalt på APPC'en virker `?debug=1` stadig.
3. Genskab fejlen. Tryk **Hent testlog** på hver enhed, der indgår i testen. Hvis browseren ikke henter filen, brug **Vis log til kopiering**.

Loggen bliver i browserfanen, rummer op til 180 hændelser og kan stoppes og ryddes. Rapporten indeholder frontendversion, browserens hovedversion, viewport, tidsstempler og tekniske resultater. Den udelader adresser, tokens, enheds- og entitetsnavne samt kort-, kalender- og artikelindhold.

Ved live-redigering viser `server_ack` på telefonen, at Home Assistant har svaret. `applied` under `remote_preview` på APPC'en viser, at dashboardet har anvendt ændringen. `native_attached` eller `custom_attached` betyder, at kortet blev sat ind på layoutet. Kortets egne betjeningsfunktioner afprøves ved at bruge dem. Kun `frames_ha`, `frames_webrtc` og `frames_mse` bekræfter videoframes.

## Lokal kontrol

Installér Python, Node.js og de deklarerede Python-pakker samt pytest. Kør fra roden:

```sh
python scripts/test-local.py
```

### Praktisk accepttest i Home Assistant

| Område | Test | Forventet resultat |
|---|---|---|
| Installation | Opdatér fra 0.1.18 på en testinstallation og genstart | Sidebar og tidligere dashboard åbner. Tidligere skærmprofiler og layout kan indlæses. |
| A | Vælg et fungerende RSS-/Atom-feed og en struktureret HTML-kilde. Gem en artikel, genstart, og find den på udgivelsesdatoen. Vælg en kalender med en heldagsaftale og en tidsbestemt aftale omkring et tidszoneskift. | Arkivet bevarer artiklen. Kalenderen viser korrekt lokaldato og eksklusiv slutdato. Fejl på én kalender er synlig. |
| B | Flyt og skalér felter, brug Shift, skift lag, fortryd, anvend tema og gem. Genindlæs med to skærmopløsninger. | Preview og dashboard viser samme layout og tema. Automatisk format fylder skærmen uden dashboard-scroll. Valgt 16:9 holder billedformatet. |
| C | Opret to profiler med hver sin adgang, en plan over midnat og en almindelig bruger. Prøv begge webadresser og gem et profil-eksport/import-forløb. Afbryd og genetablér forbindelsen. | Brugeren ser tilladte profiler, og skærmen skifter efter planen. Dashboardet genoptager opdatering. |
| D | Vis HA- og go2rtc-kamera, afbryd streamen, og genetablér den. Optag via bevægelse med prebuffer. Afspil og søg i optagelsen, test galleritilladelser og oprydning. | Streamen kommer tilbage. Optagelsen bevares på tværs af genstart, og afspilning kræver gyldig adgang. |
| Vejr og Lovelace | Opdatér et 0.1.33-layout med indbygget vejrfelt. Kopiér derefter et native kort og en visning fra et eksisterende dashboard. | Vejrkortet genbruger HA-entiteten og det gemte layout. Kopierne kan redigeres individuelt. |
| F–G | Lad den fysiske skærm køre et døgn. Genindlæs integrationen og browseren under testen. Kontroller CPU, diskplads og antal videoforbindelser før og efter. | Dashboardet genoptager drift, og antal forbindelser stiger ikke for hver genindlæsning. |

Ved fejlsøgning skal du kontrollere **Indstillinger → System → Logfiler** og Studio → Diagnostik. Tjek HA-brugerens entitetsadgang, skærm-ID og profilnavn, hvis et dashboard mangler indhold. Ved videofejl kontrolleres stream fra samme klient, TLS, FFmpeg og plads på konfigurationsdisken.


## Valgfri Google-kontotilknytning

Åbn **Tiny LiveBoard Studio → Skærme og profiler → Google-konto** fra en almindelig browser med en HA-administratorkonto. Opret en OAuth-klient af typen **Web application** i dit Google Cloud-projekt. Registrér din installations eksakte HTTPS-adresse med stien `/api/tiny_liveboard/google/callback` som godkendt returadresse. Brug HTTPS på dit eget HA-domæne, og undgå at logge query-parametre på den rute i proxyen. Følg [Googles vejledning](https://developers.google.com/identity/protocols/oauth2/web-server).

1. Gem klient-id, klienthemmelighed og returadresse i Google-indstillingerne. Del aldrig klienthemmeligheden i GitHub eller i en chat.
2. Vælg **Forbered Google-login** og åbn Google-godkendelsen i den almindelige browser. Brug ikke vægskærmens indlejrede WebView.
3. Gå tilbage til Studio, vælg **Tjek kontostatus**, og bekræft den viste konto. Under **Frakobl Google-konto** kan du fjerne tilknytningen igen.

Google-login alene beder kun om kontoidentitet og mailadresse. Vil du se kalenderen i Studio, skal du også aktivere **Google Calendar API** i Cloud-projektet og vælge **Godkend læseadgang til Google Kalender** i Studio. Gennemfør det særskilte samtykke i browseren, tjek kontostatus, og bekræft den samme konto. **Se de næste 14 dage** viser op til 20 aftaler fra din egen primære kalender. Delte kalendere, sekundære kalendere, Gmail og Drev læses ikke. Der ændres ingen aftaler, og forhåndsvisningen vises ikke på vægpanelet. Home Assistants kalender og panelet fungerer stadig uden denne forbindelse.

Vælg OAuth-projektets målgruppe, før du sætter den i drift:

- **Personal mode** er et valg for et nyt projekt, når kun den oprettende Google-konto skal give samtykke. Tilstanden kan ikke skiftes til eller fra External/Internal og har ikke den syv dages testgrænse. Andre kan stadig bruge Home Assistant uden at være Google-brugere af den forbindelse. Se [Googles vejledning til Personal mode](https://support.google.com/cloud/answer/15544987?hl=en#personal).
- **External → Testing** kan bruges til en prøve med registrerede testbrugere, men tilladelse til Kalender udløber efter syv dage. Identitet alene kan virke længere. Se [Googles regler for målgruppe og testudløb](https://support.google.com/cloud/answer/15549945?hl=en).

Hvis Google afviser det eksisterende kalendersamtykke, tilbyder Studio **Godkend Google Kalender igen**. Brug samme Google-konto, og bekræft den i Studio. En almindelig serverfejl udløser ikke dette krav. Forbindelsen med en rigtig Google-konto og Home Assistant-installation mangler stadig praktisk verifikation.

## Midlertidig tilbagevenden efter 0.1.79-opstartsfejl

Hvis panelet viser *kunne ikke indlæse frontend* efter genindlæsning, kan du i HACS vælge **Tiny LiveBoard → ⋮ → Hent igen** og vælge den sidste version, der virkede hos dig. Genstart derefter Home Assistant. Behold integrationen og dine gemte tavler; afinstallér ikke integrationen for at skifte version.
