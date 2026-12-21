# Tiny LiveBoard · beslutninger

- **0.1.81 er en testpakke, ikke fysisk accept.** Ny versionsadskillelse for HA-panelet, tavlen, moduler og selvtesten. Udvid ikke offentlig Lovelace-registrering, og hold mulighed for at vende tilbage til 0.1.80 i HACS.


- **Automatisk vejr uden nye tjenester.** Et tomt vejrvalg betyder automatisk lokal kilde. Uden lokal vejr-entitet kan DMI-målinger, radar og timeprognose for temperatur bruges; døgnprognosen kræver en reel kilde til langtidsudsigten. DMI-områder afrundes før forespørgsel, og station vælges lokalt.

- **Døgnplan uden skærm-ID.** En enkel plan knyttes til registreret fysisk enhed og validerede layouts. Layoutet gælder fra eget starttidspunkt til næste; én tavle gælder hele døgnet. Detaljeret eksisterende plan overskrives ikke fra den enkle formular, og gamle delte skærmlinks bevares. Ingen ændring af direkte fastlåste links eller Live Remote-adgang.

- **Hvileur er et lag over den eksisterende tavle.** Det gemmer ingen ændret tavle og kræver verificeret, stille kameraaktivitet for begge kilder. Ukendt status, bevægelse eller berøring lukker uret. Funktionen er et separat valg på målskærmen.

- **Daglig betjening før redigeringsværktøjer.** Telefonens direkte Studio-side viser målskærm, gemt layout og tidsplan uden farvekoder og lag. Skærmskift er en eksplicit handling med separat kvittering. TimeSwitch hører til et skærmlink; et fysisk panelnavn må ikke bruges til at gætte, hvilket link der har en tidsplan. Ingen ændring af udgivne designs, gemte layouts eller eksisterende adgang.

- **Opstart med blandede versioner.** Det aktuelle HA-panel anvender sin versionsnavngivne renderer. En allerede indlæst ældre, offentlig Lovelace-kortklasse forbliver ældre i det samme dokument; den overskrives ikke. Ved ren indlæsning anvender det aktuelle kort den aktuelle renderer. Opstartsloggen er særskilt fra selvtestrapporten og viser kun en grov fejlkode efter aktivt debugvalg. Det er ikke en fysisk godkendelse.

- **0.1.79 er en afgrænset testudgivelse.** Nicolaj har godkendt release efter tjeklisten. Brugermålinger kræver aktivt opt-in; skærmkvittering, optagedækning og manuelle observationer holdes adskilt. Ingen automatisk installation, ingen upload, og en testudgivelse er ikke fysisk accept.

- **Selvtest 18c.1 er opt-in og rapporteres fra telefonen.** Den eksisterende målskærmsforbindelse bærer en kortlivet prøve med kun frisk kvittering fra samme abonnement. HA holder op til otte seneste resultater, ét pr. administratorkonto, i hukommelsen i op til 30 minutter. Ingen persondata i rapporten og ingen skrivning til konfiguration, enheder eller ekstern tjeneste. Buildmærker er adskilt fra HACS-versionen; ingen antaget fysisk accept.

- **GitHub som fælles sandhed.** Main er integrationsgrundlaget. Saml ændringer og test dem lokalt; commit direkte på main med `[skip ci]`. Ingen kørsel af eksisterende Actions og ingen HACS-release under udviklingen. Rebasér eller genanvend ændringer på frisk main ved konflikt; ingen force-push.
- **Én editor og én renderer.** Bevar fungerende Live Remote Studio og eksisterende serverkontrol. Byg virtuelle LiveBoards trinvist oven på profiler og registrerede skærme; ingen tvingende migration i fundamentpakken.
- **Adresselås er en lokal visningsfunktion, ikke en adgangsgrænse.** Adresselås skal stadig lede almindelige HA-sider hjem, men må ikke annullere direkte åbning af Tiny LiveBoard Studio. Home Assistants eksisterende administratorbeskyttelse afgør adgang.
- **Apps og eksterne data.** Genbrug HA-integrationer og renderer. Eksisterende vejr/radar kan bevares som konfigurerbar visning uden at være en forudsætning. Google er en selvstændig, valgfri tilknytning via officielle grænseflader, med isolerede tilladelser og ingen hemmeligheder i frontend.
- **Tilbageløb er vigtigere end et nyt datalager.** Bevar original konfiguration, skærmlink, ID'er og revisioner. Før ændring af lagerformat skal opgradering, idempotens og tilbagevej være testet.

- **Kompatibilitetslag først.** Serverudstedte ID'er i `_liveboard_ids` er vedvarende aliaser til eksisterende profiler, ikke adgangsbeviser. Serveren bevarer dem for allerede gemte profilnavne. Gamle navnereferencer og Live Remote-patches flyttes ikke i 02a. Omdøbning og særskilt skærmtildeling får en senere, testet ændring.

- **Registreret skærmvalg og Google som selvstændigt spor.** Et gemt skærmvalg bruger board-ID'et, genbruger den registrerede enheds brugerrettigheder og må ikke tilsidesætte eksisterende direkte links eller tidsplaner. Afslut 02b før et selvstændigt OAuth-fundament. Google-konto knyttes til Tiny LiveBoard, ikke til Home Assistants login, og godkendes fra en almindelig browser, ikke vægpanelets WebView.

- **Google 16a beder kun om identitet.** HA-administrator starter flowet og bekræfter kontoens adresse i Studio efter Googles samtykke. Returadressen accepterer kun ét gyldigt, kortlivet state; hemmeligheder opbevares privat pr. administrator, adskilt fra layouts. Kalender, Gmail, Drive og øvrige tjenester bruger senere separate, frivillige tilladelser.

- **Google 16b viser kun i adminens eget Studio.** Frivillig kalenderlæseadgang begrænses til egne kalenderaftaler hos Google; integrationen forespørger kun den primære kalender. Ingen offentliggørelse til skærme, ingen lagring af events, ingen mail-/drevscope. Annullering af en udvidelse ændrer ikke den eksisterende lokale kontotilknytning.

- **Google 16c skelner afvist kalenderadgang fra midlertidige fejl.** Kun eksplicit afvist refresh grant eller utilstrækkeligt scope kræver nyt samtykke; gem kun ny tilladelse efter bekræftelse af samme Google-identitet. Dokumentér syv dages grænse for External Testing og Personal mode for én oprettende konto. Bak op om nuværende primære egen kalender; adgang til delte kalendere kræver separat beslutning.

- **Omdøbning (02c) ændrer titlen, ikke de gamle profilnøgler.** Titler gemmes pr. stabilt board-ID i serverens konfiguration. Samme ID og legacy-nøgle bevarer gamle URL'er, tidsregler, brugeradgang og eksisterende Live Remote-patches. Omdøbning kræver administrator og den aktuelle konfigurationsrevision; en anden åben editor kan skulle genåbnes.

- **02d normaliserer ved læsning, ikke på disk.** Der er én klientmodel for godkendte profilnøgler, board-ID'er, faste og planlagte skærmvalg og enhedstildelinger. Bevar prioriteten: Studio, eksplicit profil, board-link, eksisterende plan/skærm, enhedstildeling, formatvalg, standard. Kandidater fra manglende eller utilgængelige profiler oprettes ikke igen. Serverens rettigheder, eksisterende opbevaring og Live Remote-nøgler er fortsat uændrede.

- **03a viser den samme Studio-editor på forskellige måder.** Ved højst 660 px tilgængelig editorbredde skifter Layout mellem forhåndsvisning og indstillinger efter brugerens valg, uden at genoprette elementer eller draft. Layoutdata, gemmeflow og Live Remote-protokol deles stadig med bred visning. Ingen container queries eller anden ny browserafhængighed.

- **04a tilføjer temaer uden at overtage ældre valg.** Neon Blue, Purple Glass og Emerald Tech får særskilte ID'er; Midnight bevarer sine farver og oprindelige standarder. Forvalg og egne paletter bruger eksisterende redigerbare temafelter og samme preview/gemmeflow, uden ny lagerstruktur eller tvungen animation.

- **04b holder skabeloner adskilt fra gemning.** Skabelonbyggeren returnerer kun nye layoutfelter, kort og synlighed, med eksisterende tilladte kameravalg og aktiv nyhedskonfiguration. Ingen nye kilder, skærmvalg eller rettigheder tilføjes. Studio skal tilbyde skabelonen som et udkast, der kan fortrydes; ingen automatisk publikation.

- **04c lader brugeren vælge og anvende hver skabelon i to trin.** Skitsen bruger udelukkende lokale layoutfelter; et klik ændrer kun det eksisterende Studio-udkast efter et fortrydelsespunkt. Under en Live Remote-redigering anvendes ingen skabelon automatisk. Navne, rettigheder, skærmtilknytninger og TimeSwitch gemmes stadig via deres egne flows.

- **05b gør manuel prioritet midlertidig og lokal.** Ingen ændring af gemte skærmplaner, tildelinger eller profilrettigheder. Brug altid den tilsluttede skærms egen forbindelse og serverens atomiske bekræftelse af profil og sessionsstatus. Strygning aktiveres kun i det viste skiftefelt, ikke på video, kort eller Studio. Kioskregler bevares.

- **06c bevarer kun en bekræftet, synlig rotation.** Den aktuelle rotation og den almindelige fallback slås ikke sammen. Efter genindlæsning kontrolleres det bekræftede board mod den nyeste filtrerede profilmodel, og ændringer går gennem det samme serverbekræftede skift som manuelt valg. Almindelig synkronisering afbryder ikke tidsgrundlaget; skjult fane, manuel anvendelse og Live Remote kan gøre det.

- **07h bruger serverbekræftelse og fastholder stabilt ID.** Kun det valgte panel kan tage imod anmodningen på sin aktive forbindelse, og det bruger sit eget filtrerede opslag. `client_switch` kan kontrollere et valgfrit board-ID sammen med forventet profil; uden ID bevares den eksisterende kontrakt. Et bekræftet fjernvalg holder visningen som et manuelt valg. Eksplicit URL-valg og Live Remote kan ikke overstyres. Backendens `requested` betyder fortsat ikke, at skærmen har skiftet.

- **07i adskiller anmodning og kvittering.** Status er pr. anmodning/bestiller og kortlivet. Vent højst 15 s på skærmens kvittering, og vis ved udløb "ikke bekræftet"; genindlæs skærmens status før genforsøg. Ukorreleret, gammel eller genforbundet skærm må ikke bekræfte en tidligere anmodning.

- **Google 17a bruger privat og eksplicit tildeling.** Intet offentliggøres via gemte layouts, eksport eller almindelig Google-login. Første panelvariant er optaget-tider uden titler, kun på én valgt board/skærm-kombination for samme HA-/Google-ejer; dette kan senere udvides med særskilt valg om detaljer og deling. Fremtidigt serverkald kontrollerer aktuel skærm og samtykke igen efter afventet Google-svar.

- **Google 17b gemmer kun særskilt, revisionsstyret panelvalg.** Serveren bestemmer Google-ejer fra HA-login og matcher LiveBoard og registreret skærm. Ukendt revision eller skærm tilhørende en anden bruger afvises. Frakobling sletter tildelingen og ugyldiggør gamle kladder. Konto- og aftaledata er ikke del af svaret for indstillinger.

- **Google 17c.1 skelner tom, ufuldstændig og utilgængelig.** En tom [Google Calendar-side](https://developers.google.com/workspace/calendar/api/v3/reference/events/list) kan have en efterfølgende side. Hent højst tre sider i fast vindue med adgangskontrol før og efter hvert kald. Afgræns visningen til 20 intervaller, og vis kun ledig ved komplet tom dækning. Google-fejl eller mistet adgang giver ingen intervaller. Ingen ændring af scope eller kioskrolle.

- **18a adskiller lokal regression fra fysisk driftsaccept.** Genstart og genforbindelse må gendanne gemte layouts, men ikke udkast eller tidligere fjernordrer. Anmodet er ikke anvendt. Fysisk tilbagevej kræver en kendt tidligere version og matchende HA-backup.

- **07p adskiller gruppemedlemskab fra skærmstyring.** Grupperegistret er privat og adskilt fra skærmregisteret. Et gruppenavn eller medlemskab er ikke et adgangsbevis. En gruppeændring kræver den aktuelle revision, og må aldrig ændre aktiv profil, layout eller gruppeadfærd automatisk.

- **07q kvitterer pr. skærm, ikke pr. gruppe.** Fælles skift er ikke en alt-eller-intet-ændring. Kun gemte medlemmer, som er valgt med en aktuel forhåndsbetingelse, får en separat og kortlivet anmodning. Det ændrer ikke lagrede planer eller layout. Genforbundne skærme modtager ikke gamle kommandoer.

- **07r.1 adskiller grupperedigering fra gruppeskift.** Tilføjelse, fjernelse og omdøbning ændrer kun gruppeopbevaring. Fjernelse kræver særskilt bekræftelse. Kun serverens nye revision bekræfter en ændring; ved konflikt/ubekræftet svar skal Studio genindlæse frem for at genafspille et skriv.

- **07r.2 er et bekræftet skift pr. skærm, ikke pr. gruppe.** Studio sender kun til medlemmer vist som klar, som stadig består frisk kontrol af gruppe, profil og adgang. Intet genafspilles, hentede profiler er ikke kvitteringer, og udløb er ubekræftet. Selve Studio-skærmen udelades. En grupperevision skal forhåndskontrolleres igen efter ændring.

- **Google 17d frigiver kun optaget-tider til den aktive, valgte skærmforbindelse.** Serveren bruger den eksisterende registrering og den aktuelle profil, ikke et board-ID påstået af klienten. Ingen genbrug af data mellem forbindelser eller cache. Kun en ejer med aktiv administratorrolle og vedvarende, præcist samtykke. 60 sekunders pause efter et providerforsøg er ikke lig med et tomt kalenderresultat.

- **Google 17e er et aktivt valg og ikke del af almindelig kalendersynkronisering.** Ingen aftaletitler uden for privat Studio-preview. Panelindhold er kortlivet, optaget-tider fjernes når betingelserne skifter, og et afkortet eller utilgængeligt svar er ikke ledigt. Ingen ændring af skærmens rolle, Google-scope eller layouts.

- **Kalender 13 bruger Home Assistants aktuelle adgang.** Tvetydige lokale tider ved vintertid afvises frem for at vælge forkert instans. Oprettelse bruger et forsøgskendetegn pr. bruger og kalender; kvitteringsopslag kan aldrig oprette noget nyt. Der beholdes kun et kortlivet fingeraftryk og en status, ikke aftalens tekst.

- **07s: En HA-automation uden bruger-ID har ingen generelle administratorrettigheder.** Kun en aktiv administrator kan oprette en tilbagekaldelig nøgle til én bestemt grupperevision og ét bestemt board. Nøglen må ikke udvide valg i kaldet; den oprindelige ejers rolle og målskærmenes rettigheder genkontrolleres. Gem kun nøglens fingeraftryk privat. En almindelig eller anonym handling uden den snævre tilladelse får fortsat intet skift.

- **Google 17f er privat og formålsbegrænset.** Separate scopes og samme verificerede Google-identitet. Gennemlæs den aktive HA-rolle og den valgte konto/tjenestes revision igen ved netværksgrænser. Ingen Google-udvidelse til skærme. Drive gemmer kun udtrykkeligt valgt, redigeret layoutgeometri og korttype i appDataFolder; Fotos preview bruger valgte medier, uden permanent kopi. Lokalt fravalg sletter kun tjenestens lokale adgang; fælles tilbagekaldelse kræver fuld frakobling.
- **18b adskiller testdøgn fra fysisk døgn.** Virtualiser et døgn med livstegn, forbindelsesfejl og tilbagevej i det lokalt automatiserede forløb. Fysisk 24/7-accept må først markeres efter HA/APPC, rigtige kameraer og sikker tilbageførsel. En afbrudt WebSocket må ikke afbryde oprydning for andre.

## 17g · Afgrænset Drive-afspilning

Brug separat OAuth `drive.file` og Googles Åbn med frem for bred Drive-læseadgang. Kontrollér id, appadgang, downloadrettighed, størrelse og mediecontainer før levering til privat Studio. Overfør kun den valgte fil, maks. 8 MiB, uden offentlig afspilningsrute eller lagring. Prioritér isolering af vægvisning og andre Google-tilvalg.

## 18c · Én godkendt testudgivelse, fysisk godkendelse særskilt

[v0.1.78](https://github.com/Salvationdk/Tiny-liveboard/releases/tag/v0.1.78) refererer til den uændrede testede kode på `a2fb982`. Behold `v0.1.54` og øvrige refs til sammenligning og mulig tilbagevej. Testudgivelsen er et engangstilsagn og er ikke et mandat til udgivelse, workflowændring, installation, Google-samtykke eller gendannelse på brugerens vegne. Markér fysisk accept først når den relevante prøve er observeret på rigtig HA/APPC. Brug en backup fra samme version, hvis konfigurationen skal gendannes.

## 04e.1 · To forskellige morgenlayouts og genbrug af PiP

Behold nr. 1 og 11 som separate presets. Kamerapositioner for nr. 1 gemmes som almindelige redigerbare rektangler i samme layout. Kun et tydeligt mindre kamera med alle kanter inde i det større, når begge er synlige, giver et indlejret billede i vægoverblikket. Brug det eksisterende kameraelement, lag og udvidelsesknap; åbn ikke en ekstra stream eller en ny adgangsvej. Delvise overlap behandles ikke som PiP. Nr. 11 bevarer lige store kameraer. Begge skal stadig gennemgås mod referencebillederne på de faktiske skærme.

## 04e.2a · Navigation genbruger de virkelige visninger

Topmenuen er et eksplicit boolesk valg på statuskortet. Morgenoverblik vælger den, mens eksisterende tavler og Morgendis beholder deres statuslinje som før. Ingen knap opretter datakilder, henter et andet profileret nyhedsfeed eller omgår rettigheder. Nyhedsknappen bruger den aktive bjælkes eksisterende læser og filtrering. Manglende/ikke konfigurerede funktioner giver et inaktivt menupunkt. HA's eksisterende Studio- og fuldskærmskontroller beholder deres plads.

## 04e.4 · Forsiden viser de samme filtre som artikellæseren

Billedkortet er en visning af det eksisterende nyhedsmodul og bruger sin egen eksplicitte kildeliste; tom liste efter succes eller fejl må ikke fyldes med artikler fra en anden konfiguration. Hurtigbetjeningskortet har en redigerbar, eksplicit enhedsliste. Kortet viser kun enheder tilgængelige i den aktuelle HA-session og genvaliderer deltager, tavle, element og HA-tjeneste ved klik. Ingen nye kilder, tjenestetilladelser eller automatisk betjening. Ændringer af gemte tavler foretages ved at indlæse i udkast og selv gemme.

## 04e.2b · Radar er ikke en vejrentitet

Et redigerbart radarkort bruger Home Assistants eksisterende adgangskontrollerede DMI-opslag, uafhængigt af vejrentiteten. Intet DMI-svar vises som driftstilstand, ikke som et tomt kort der kunne betyde tørvejr. Vis ikke koordinat eller hjemmemarkør i oversigten. Genbrug fuldskærmsradaren til animation og detaljer. Ingen nye kilder eller ændring af eksisterende tavler.

## Videre udvikling med Work4

Efter Nicolajs ønske står Work4 for udvikling og reserverer både egne og nødvendige fælles filer. A.I.O følger projektets kriterier og teststatus uden overlappende ændringer.
