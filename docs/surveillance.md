# Overvågningscenter · pakke 10

## Brug de eksisterende kameraer

1. Vælg de to eksisterende HA-kameraer eller go2rtc-streams i Studio. Brug et vægpanel med statuslinje og begge kameraer synlige. Åbn ét kamera, tryk på det lille kameras udvidelsesknap for at bytte billeder, eller brug **Billed-i-billed** for at skjule og vise det igen. Panelet genbruger de to afspillere.
2. Vælg **Studio → Datakilder → Kameraer → Optagelse, lager og adgang → Rullende arkiv**. Aktivér tilbagespoling pr. kamera, vælg den fælles kvote og tryk **Gem fælles datakilder**. Brug samme motiv i livevisning og optagelse for hvert kameranummer.
3. Åbn **Spol tilbage** i stor visning. Vælg 1, 6, 12 eller 24 timer. De farvede perioder viser afsluttede optagelser. Vælg en hændelse eller et tidspunkt, og afspil med 1×, 2× eller 4×. Det andet kamera kan stå til venstre eller højre, trækkes med håndtaget eller skjules. Små skærme kan skjule det for at give plads til tidslinjen.
4. Markér start og slut i sammenhængende video fra samme kamera. **Gem markeret klip** gemmer 1–300 sekunder i galleriet som en selvstændig MP4. Klip hen over huller afvises. **Gå til live** frigiver arkivafspilleren. Ved en afbrudt stream forsøger optageren selv at hente kilden igen. Huller under udfald kan ikke genskabes.

Bevægelse kan komme fra den eksisterende billedanalyse eller en valgt HA-binærsensor. Historikken rummer op til 200 hændelser på tværs af kameraerne. Tidslinjen viser kun hændelser for det valgte kamera, når der er tilhørende video. Markeringerne siger intet om personer eller identitet.

## Forudsætninger for et rullende døgn

- HA-værten skal køre uafbrudt og have FFmpeg, adgang til videokilden og skrivbar lokal plads i `.tiny_liveboard_media/rolling` under HA-konfigurationen. Arkivet starter ved aktivering. Panelet kan sove, mens serveren optager.
- En WebSocket-adresse til livevisning alene giver ikke nødvendigvis en optagekilde. Brug en HA-kameraentitet med en streamadresse, som FFmpeg kan læse, eller vælg den eksisterende RTSP(S)-restream i administratorens optageindstillinger. Peg gerne på samme go2rtc-kilde for at begrænse forbindelser til selve kameraet. Hver aktiv arkivkilde kræver en serverlæser ud over visningen. Kontrollér også kapacitet til eventuel bevægelsesanalyse.
- Optageren kopierer videospor uden lyd til MP4. Brug eksempelvis H.264 med hyppige nøglebilleder, og efterprøv afspilning på panelet. Et segment bliver normalt synligt efter cirka et minut, afhængigt af nøglebillederne. Klip kræver FFmpeg med libx264 og tilstrækkelig CPU til at kode dem.
- Almindelige brugere skal have adgang til HA-kameraet, galleriet og afspilning samt særskilt optagetilladelse for at gemme klip. Aktivér også kameraets almindelige optagelsesfunktion, så begrænsede brugere kan se de eksporterede filer i galleriet. Et direkte RTSP-arkiv kræver administratoradgang.

### Beregn lageret

Læg **optagekildernes** gennemsnitlige videobitrater sammen. Hver Mbit/s giver 1.000.000 × 86.400 / 8 byte pr. døgn, cirka **10,06 GiB**. Mål over både dag og nat. Livevisningens bitrate kan afvige. Tabellen har 20 % planlægningsmargin, rundet op til hele GiB.

| To kameraer | Samlet bitrate | Video pr. døgn | Forslag til fælles arkivkvote |
|---|---:|---:|---:|
| 2 × 1 Mbit/s | 2 Mbit/s | 20,1 GiB | 25 GiB |
| 2 × 2 Mbit/s | 4 Mbit/s | 40,2 GiB | 49 GiB |
| 2 × 4 Mbit/s | 8 Mbit/s | 80,5 GiB | 97 GiB |

Studio tillader **1–128 GiB samlet**. Standardens 8 GiB rækker til ca. 9½ time ved samlet 2 Mbit/s før overhead. Hvis behovet overstiger 128 GiB, så vælg en lavere bitrate eller en eksisterende understream. Afse yderligere **mindst 1 GiB fri disk** samt plads til HA, metadata, midlertidige filer, galleri og øvrig drift. Kontrollér den faktiske dækning efter et døgn.

Arkivet fjerner de ældste segmenter på tværs af kameraer ved 24 timers alder, pladsmangel eller kvotepres. Videoens faktiske filstørrelser tæller med, også igangværende `.part`-filer. Der kontrolleres før udgivelse og normalt hvert tiende sekund under skrivning. Mellem kontrollerne kan aktive filer kortvarigt overskride grænsen. En igangværende eksport beskytter sine kildefiler. Hvis der stadig mangler plads, stopper optageren og prøver igen. Løbende video, metadata og åbne slettede filer kan derfor kræve ekstra fysisk plads. Der kan mangle op til omtrent et segment i hver ende af tidslinjen.

Eksporterede klip følger galleriets separate oprydning, som normalt kører hver time med 30 dage og 5 GiB. Låste filer er beskyttet. Ved aktiveret Drive-upload kan gemte klip gå i uploadkøen. Det rullende arkiv forbliver lokalt.

## Lokal accept

- `python -m pytest -q tests/test_surveillance.py` bruger midlertidige filer. FFmpeg og ffprobe bruges til to samtidige lokale optagere, procesudfald, genstart, stop og kontrol af varighed og billedindhold i et klip hen over to segmenter. Lagerprøven bruger 2.880 små minutsegmenter med simuleret tid og en nedskaleret bytegrænse. Lav fri disk simuleres særskilt. Kontroller også, at ingen videoprøve er sprunget over.
- `node --test tests/surveillance.test.mjs` bruger Chromium angivet i `TLB_CHROMIUM`, Playwright Core via `TLB_PLAYWRIGHT` eller modulstien og FFmpeg med libvpx. Det rigtige panel vises med simuleret HA og go2rtc-signalering, to bevægelige canvas-streams og en lokal søgbar video. Prøven springes over uden browsersti.

## Fysisk accept · udestår

- [ ] APPC-15DSKP, Android 9, WebView 96 og to rigtige HA/go2rtc-kameraer. Kontrollér flydende samtidige billeder, skift, træk, skjul, touch og dvale/opvågning.
- [ ] Afbryd én kilde og kontrollér, at den anden fortsætter, den første kommer igen, og hullet i arkivet vises korrekt. Kontrollér frigivelse ved stop og efter genstart af HA.
- [ ] Lad begge kameraer køre i mindst 24 timer. Notér faktisk bitrate, valgt kvote, diskforbrug, fri plads, CPU, ældste og nyeste afspillelige tid pr. kamera samt eventuelle udfald. Bekræft, at gamle segmenter udløber, og at der fortsat kommer nye.
- [ ] Kontrollér en kendt bevægelse, spoling, ét klip hen over et segmentskift og afspilning i galleriet. Kontrollér rettigheder med en begrænset bruger. Afprøv en lav kvote på et separat testarkiv, da oprydning sletter de ældste segmenter.
