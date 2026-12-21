# Tiny LiveBoard · hovedplan

0.1.81 samler den enkle panelplan, det valgfrie hvileur og automatisk vejr til fysisk afprøvning. [Se testpunkter og aktuel status](DEVELOPMENT_STATUS.md).


Aktuel koordinering (21. december 2026): [De 11 designreferencer er afstemt lokalt](docs/design/04e36/README.md), og 12 startlayouts kan indlæses. [Selvtesten og den fysiske tjekliste](docs/physical-selftest-plan.md) indgår i v0.1.80-testudgivelsen med opstartsrettelsen. Se [reservationer](TASKS.md). Fysisk godkendelse af APPC/HA, Google og døgnoptagelse er adskilt fra den lokale verifikation.

Målet er en modulær informations- og betjeningsplatform i Home Assistant. En fysisk skærm kan vise flere virtuelle LiveBoards, og samme LiveBoard kan vises på flere skærme. Vi genbruger den fungerende integration og dens redigeringsforløb. Nedenstående nummerering gør den samlede 18-pakkeplan operationel i GitHub; afledt af dens læsbare krav, ikke gengivet fra dens visuelle roadmap.

| Pakke | Afhænger af | Leverance og accept |
|---|---|---|
| 01. Fundament og regressionskontrol | – | Kortlæg main og dokumentér udgangspunkt. Lokale tests dækker de faktiske frontendmoduler, APPC-routing og eksisterende servergrænser. Ingen CI-kørsel. |
| 02. Fysiske skærme, virtuelle LiveBoards og migration | 01 | Stabilt ID for skærm, LiveBoard og visningsprofil, uafhængigt af navn og browser. Genbrug Live Remote-registrering. Ældre konfiguration migreres idempotent med uændret visning og en dokumenteret tilbagevej. |
| 03. Studio 2.0 og responsiv redigering | 02 | Telefon, tablet og TV kan redigere uden vandret overløb. Daglig mobilbetjening starter med skærm, flueben ved gemte layouts og starttid pr. layout. Lag, præcis placering, lås, synlighed og fortryd ligger adskilt i layoutredigeringen. |
| 04. Designmotor og redigerbare skabeloner | 03 | Neon Blue, Purple Glass, Emerald Tech og Midnight med farver, typografi, kontrast, ikoner, kanter, skygger, glas og animation. Ældre temaer bevares. Skabeloner er data, ikke statiske billeder. |
| 05. Manuel styring og TimeSwitch | 02–03 | Skift med menu og, hvor relevant, swipe. Ugeplan pr. skærm, tidszone, midnat og sommertid testes. Viser årsag til aktivt valg og sikker standardvisning. |
| 06. Rotation og EventSwitch | 05 | Tidsafgrænset rotation, HA-hændelser, brugerprioriteter og sikkert tilbageskift. Ingen hændelsesstorm eller uventet frigivelse af en gammel hændelse. |
| 07. RemoteSwitch, HASwitch og kontrolcenter | 02, 05–06 | Administrér skærmgrupper fra telefon/computer og via HA-automatisering; roller og konfliktadfærd verificeres på serveren. Live Remote Studio bevarer redigering, gemning og rollback. Før gruppekørsel og HA-service skal enkeltskift have separat kvittering fra skærmen. |
| 08. HA-kort og Smart Home | 03–04, 07 | Native Lovelace-kort og kompatible HACS-kort i fælles lagstyring. Genbrug eksisterende HA-visninger og entitetsrettigheder. Kortfejl isoleres. |
| 09. Infotavle, nattilstand og digital billedramme | 04–05 | Redigerbare standardskabeloner, fuldskærm og widgets; kameraer og nyhedsbjælke overlapper ikke. Natskærm dæmper kontrolleret. Hvileur kræver kendt ro fra begge kameraer og kan lukkes med ét tryk. Billedramme virker uden Google. |
| 10. Overvågningscenter | 04, 08 | Genbrug eksisterende streams, billed-i-billed, arkiv/spoling, klip og hændelser. Valider fysisk APPC, to kameraer, lagerloft og løbende drift. Ingen antaget personklassifikation. |
| 11. Vejrcenter | 04, 08 | Genbrug HA-vejrentiteter og bevar eksisterende detaljer, radar og vejrikoner, hvor konfigureret. Kort understøtter manglende eller forældede data uden falske værdier. Automatisk lokal kilde, DMI-observationer og radar uden manuelt entitetsvalg. |
| 12. Nyhedscenter og kommunikationscenter | 04, 08 | Redigerbar bjælke, urindstillinger, kilder, arkiv, hurtiglæser og særskilt fuldskærm. Kommunikationsvisning er opt-in og begrænset til valgte skærme. Ingen familieopslag. |
| 13. Kalendercenter | 04, 08 | Dags-, uge- og månedsvisning, fødselsdage, danske helligdage, læs/opret efter kalenderrettigheder; HA-kalendere virker uden Google. |
| 14. Energicenter og tilbudscenter | 04, 08 | Faktiske energidata, danske pristider og gyldige varekort med produkttekst/billede/pris. Ugyldige eller udløbne varer vises ikke. Ingen indkøbsliste eller avislinks som erstatning for kort. |
| 15. Mediecenter | 04, 08 | HA media_player-enheder som LG, Samsung, Jellyfin, Chromecast og Music Assistant, hvis installeret. Angiv afspilning, lydstyrke og kilder efter egenskaber; cover og afspillerstatus er reelle. Ingen selvstændig netradiomotor. |
| 16. Selvstændig Google-kontotilknytning | 02, 08 | Valgfri officiel OAuth, mindst mulige tilladelser pr. tjeneste/konto, sikker serveropbevaring, tilbagekaldelse og ingen hemmeligheder i layout, eksport eller log. |
| 17. Google-tjenester og visningsadgang | 13, 16 | Kalender, Drive-backup/medie, Gmail, Fotos Picker, Kontakter, Tasks og relevant YouTube-medieinfo via officielle API'er. Individuel aktivering, tilladelser og tilladte skærme. Fejl isoleres fra resten. |
| 18. Stabilisering, sikkerhed og dokumentation | 01–17 | 24/7-reconnect, koldstart, migration, cache, langtidstest og fysisk APPC/WebView 96. README, beslutninger, testresultater og installations-/tilbagevej dokumenteret. |

Fuldskærmsvisninger skal kunne åbnes separat, kopieres og ændres i Studio og genbruges som widgets, hvor det giver mening. Ingen madplan, indkøbsliste, familieopslag eller opdigtede datakilder. Den fysiske minimumsplatform er APPC-15DSKP, Android 9, Chrome WebView 96. Ingen GitHub Actions, CI-kreditter eller HACS-release. Direkte, lokalt testede commits på main med `[skip ci]`.

Status for pakke 02a–02d: stabile links, gemt valg pr. registreret skærm, omdøbning og normaliseret læsemodel er implementeret. Læsemodellen bruger kun konfiguration, Home Assistant allerede har frigivet til klienten. Intet lagerformat er ændret; reel flerklienttest på HA og eventuel datamigration er fortsat særskilte. Google 16a har kontotilknytning og frakobling, lokalt testet med simuleret udbyder. Reelt login og tjenestetilladelser er selvstændige kontroller.

Se [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), [TASKS.md](TASKS.md) og [DECISIONS.md](DECISIONS.md).

Status for pakke 16b: frivillig læseadgang til egen primære Google Kalender og privat forhåndsvisning i Studio er implementeret. Før visning på et panel: live OAuth-test, særskilt valg pr. board og skærmens adgangskontrol.

Status 16c: Studio tilbyder fornyet samtykke ved afvist kalenderadgang, uden at frakoble kontoen. Se README om målgruppe og udløb; reel Google/HA-test er stadig åben.

Status for pakke 03a: Studio kan på smalle flader vise forhåndsvisning og indstillinger én ad gangen uden at nulstille udkastet. Brede flader beholder den todelte editor. Fysisk telefon/APPC-test udestår.

Status for pakke 03b i 0.1.64. Studio har lagvalg og finjustering i forhåndsvisningen, med touch, tastatur og fortryd for ufuldstændige elementer. Afprøvet i Chromium med simuleret HA.

Status for pakke 04a: fire redigerbare designforvalg med farver, typografi og flader i den eksisterende Studio-temaeditor. Bevarer ældre layout, tema-ID'er og renderer. Genbrugelige layoutskabeloner og videre designarbejde hører til næste underpakke.

Status for pakke 04b: fire genbrugelige layoutdata er testet i stående og liggende format: Kamera og kalender, Dagens overblik, Kalender i fokus og Vejr i fokus. 04c tilkobler Studio for valg, forhåndsvisning og fortrydelse efter koordinering med den samtidige 05a-pakke.

Status for pakke 05a i 0.1.66. TimeSwitch viser en ugeplan pr. skærmlink og forklarer, hvilken regel der har forrang. Skærmplanen kan gemmes uafhængigt af et lokalt layout. Manuelt skift via menu og swipe ligger i 05b. Skabeloner i pakke 04 kan fortsætte sideløbende.

Status for pakke 04c: de fire skabeloner kan vælges i Studio, forhåndsvises som en skitse i stående/liggende format og anvendes som et fortrydeligt udkast. Ugen, skjulte kameraer og kontoadgang bevares; eksisterende TimeSwitch er uændret.

Status for pakke 05b: manuel valgmenu, afgrænset strygning og retur til automatisk valg er implementeret. Personlig fane-tilstand ændrer ikke fælles tidsplaner eller adgang. Server og klient blokerer manuelt skift under Live Remote-redigering. 06 kan bygges videre på prioriteten uden at ændre 05a.

Status for pakke 06c-klient: filtreret konfiguration, timer og godkendte skift er lokalt testet mod frisk hovedgren. Rotation er endnu ikke klar til brugeropsætning; serverkonfiguration, Studio-tilkobling og fysisk accept er separate trin.

Status 07o (0.1.70): fjernskift af én skærm fra Studio med særskilt skærmkvittering er samlet og lokalt testet. Gruppeintegration, HA-serviceaccept og den fysiske panelprøve er fortsat åbne.

Status 17a: lokal, isoleret adgangs- og visningsmodel til optaget-tider. Kræver særskilt opt-in pr. board/skærm. Ingen forbindelse til Google eller yderligere synlighed indført; privat serverlagring og reel accept følger separat.

Status 08b/15a–15c i 0.1.71: Lovelace-forhåndsvisning kan betjenes, og mediecenter åbnes i fuldskærm fra panel og Studio. Valgt afspiller kan genbruges som kort i et fortrydeligt udkast. Test med rigtige HA-afspillere og fysisk APPC udestår.

Status 17c.1: kalenderlæsningen skelner komplet, afkortet og ikke tilgængelig. 17d skal koble den til den godkendte skærms aktuelle HA-session og board. Fysisk accept skal bruge APPC's normale konto og må ikke kræve en rolleændring.

Status 18a: lokale driftsscenarier og accept-/tilbagevej dokumenteret. Fysisk APPC, rigtig HA-servicekontekst, tilbagevej med matchende backup og 24 timer er fortsat åbne.

Status 07p: navngivne skærmgrupper kan gemmes privat af en administrator. Næste del er gruppekommando med uafhængig skærmkvittering og adgangskontrol pr. medlem, derefter Studio og fysisk accept.

Status 07q/07r.1–2: Studio kan oprette/redigere/fjerne skærmgrupper samt forhåndskontrollere og afsende et gruppeskift med særskilt kvittering pr. skærm. Simuleret browserprøve bestod. Fysisk APPC/HA-accept og HA-servicekontekst udestår.

Status 17d: den valgte registrerede skærms eksisterende HA-forbindelse kan hente minimale optaget-intervaller for sit aktuelle, godkendte LiveBoard. Ingen ændring af roller eller scopes. 17e skal tilføje eksplicit valg i Studio og visning på panelet; fysisk accept og øvrige Google-tjenester udestår.

Status 17e (0.1.74): Studio kan til- og fravælge optaget-tider for ét LiveBoard og én registreret skærm. Standard er fra. Det almindelige kalenderkort viser kun perioder på netop den valgte ejers aktive skærm, uden titler. Rigtig OAuth- og paneltest samt øvrige Google-tjenester udestår. Fælles browsercache er hævet efter 09, 11, 12 og 14.

Status 10/13 (0.1.75): overvågningscenteret er indlemmet i fælles cacheløft. Almindelig HA-kalender har dag/uge/måned, danske helligdage og fødselsdage, ny prøvning af skriveadgang og kvittering uden genoprettelse ved manglende svar. UI og server er lokalt testet uden Google. Rigtig HA, WebView 96, delt kalender og fysisk kamera-/døgnaccept udestår.

Status 07s (0.1.76): Gruppeskift kan også køres som almindelig HA-handling og som hjemmeautomatisering med en separat, tilbagekaldelig tilladelse til præcis én grupperevision og ét LiveBoard. Afprøvet lokalt med uafhængig skærmkvittering; fysisk HA/APPC-accept udestår.

Status 17f/18b (0.1.77): Google-tjenesterne har særskilte frivillige samtykker. Privat Studio kan nu vise åbne opgaver, kontaktnavne og Gmail-indbakketal, gemme/hente en visual-only Drive-kopi, åbne Google Fotos Picker med kortlivet billedpreview samt slå én YouTube-videos metadata op. Ingen nye Google-data på panelet, direkte Drive-afspilning eller fuld HA-gendannelse via Google. Rigtig OAuth og fysisk skærmtest udestår. Live Remote lukker afbrudte abonnementer uden at blokere andre; et simuleret døgn med genstart/tilbagevej bestod. Fysisk HA/APPC-døgn og rollback udestår.

Status 17g (0.1.78): Direkte afspilning af én udtrykkeligt valgt Drive-fil i privat Studio er leveret til korte klip (maks. 8 MiB), særskilt `drive.file`, uden vægvisning. Rigtig Google/HA-accept og større streaming står særskilt.

Status 18c: [v0.1.78](https://github.com/Salvationdk/Tiny-liveboard/releases/tag/v0.1.78) er publiceret som godkendt engangs-testudgivelse fra `a2fb982`. Se [opdatering og næste fysiske trin](DEVELOPMENT_STATUS.md#0178--opdatering-via-hacs-og-fysisk-accept). Min. Home Assistant 2025.6.0. Udgivelsen tæller ikke som fysisk accept, og den ændrer ikke reglen om ingen yderligere udgivelser eller Actions uden særskilt tilladelse.

Status 04e.1: Studio kan indlæse to forskellige redigerbare morgenlayouts. Dansk morgenoverblik har et stort kamera med andet kamera som billede-i-billede, mens Dansk morgendis holder de to kameraer lige store. Vejr, kalender, priser, tilbud og ur har egne pladser, og nyhedsbjælken ligger under kamerafladen. Kun synlige konfigurerede kameraer bruges; ingen ekstra stream eller kilde vælges. Anvendelse er et udkast med Fortryd/Gem, ikke en automatisk ændring af en gemt tavle. Originalbillederne forbliver acceptmål. Næste 04e.2: Virkende topnavigation og separat radarpanel til nr. 1. Derefter billednyheder/hurtigbetjening og den særskilte tidsprofilkolonne til nr. 11. Ingen cacheændring, release eller installation.

Status 04e.2a: Dansk morgenoverblik har fast topnavigation med rigtige genveje til de eksisterende fuldskærmsvisninger. Overblik lukker detaljen; skjulte eller ikke opsatte kilder tvinges ikke frem. På en smal skærm kan menuen rulles vandret, uden at Studio og Fuldskærm overlapper den. Dansk morgendis beholder sin statuslinje. Det nye valg kan slås til eller fra i Studio på statuskortet. Næste 04e.2b: en separat radartile med ærlig tilstand ved manglende DMI-data. Work4s billednyheder/hurtigbetjening er leveret som isolerede komponenter og afventer separat tilkobling.

Status 04e.4: Dansk morgenoverblik har Work4s billednyheder i midten og hurtigbetjening nederst til venstre. Billedkort og nyhedsbjælke er separate; hvert kort bevarer sine egne valgte kilder. Artiklen åbner i den eksisterende læser med samme filtrerede artikler. Kun eksplicit valgte enheder med tilgængelige HA-tilstande vises. Toggle/tryk begrænses til understøttede HA-tjenester på den aktive tavle; forhåndsvisning er skrivebeskyttet. Hent skabelonen igen i et udkast for at indlæse de nye kort. Visuel gennemgang af renderingen: midter- og bundrækkerne følger reference nr. 1. Radaren mangler i den øverste række, og ur/tæthed/typografi er endnu ikke på niveau med originalen. Ingen cacheændring, installation eller udgivelse.
