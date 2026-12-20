# Overvågning · design 6

Åbn et kamera i fuldskærm på en vægtavle med spoling aktiveret og vælg **Overvågning**. Valget kræver galleri- og afspilningsadgang. Vælg et tidsrum med dækning eller en hændelse. **Gem klip** åbner den eksisterende klipmarkering med optagerettighed. **Live** fjerner arkivvideoen. **Luk** vender tilbage til det fokuserede kamera.

Tilkoblet i surveillance-panel.js. De eksisterende videoflader ændrer placering, og rewind.js leverer den samme afspiller som ved Spol tilbage. Panelet anmoder kun om synlige miniaturebilleder. I Chromium blev to bevægelige teststrømme, genforbindelse, ombytning, miniaturebilleder, afspilning af en lokal videofil, klipkald, adgangstab og lukning afprøvet med simuleret HA. Klipkaldet gemte ingen fil på en rigtig server.

## Tidligere sammenligning af den isolerede komponent

Venstre side viser [originalen](../overvagning.jpg). Højre side viser den kørende, isolerede komponent i Chromium. To bevægelige teststrømme bruger udsnit af originalens kamerabilleder. Hændelser, tider og miniaturebilleder er testdata. Ingen enheder, optagelser eller private data fra en installation er brugt.

## APPC-format · 1664 × 1056

![APPC sammenligning](1664.jpg)

## 16:9 · 1366 × 768

![Bred sammenligning](1366.jpg)

## Telefon · 390 × 844

![Mobil sammenligning](390.jpg)

Hovedkamera, PiP, hændelsesliste, døgnlinje og arkiv følger referencebilledets rækkefølge på brede skærme. På telefonen ligger hændelser under tidslinjen, og betjeningsrækken ruller vandret. Testen måler at begge videoflader slutter over tidslinjen. Ikoner, topbjælkens vejr, kameravalg og indstillinger er ikke færdige. Klip åbner den eksisterende klipfunktion via værten. Ingen PTZ, køretøjsklassifikation eller opløsningsmærkat.

## Tilkobling i det kørende panel

Montér med `mountSurveillance(host, actions)` i frontend/surveillance-view.js. Brug en beholder i fuld størrelse oven på de eksisterende kameraer. Kald `actions.layout(mainRect, pipRect)` via komponentens layoutbesked til at placere de eksisterende flader. Mål er CSS-pixels relativt til beholderen, pipRect er null uden sekundært kamera. Ved lukning kaldes destroy(), og værten gendanner kameraernes placering. Der åbnes ingen ekstra strømme.

Send en aktuel tilstand til update() med slot, name, secondary (tilladt visningsnavn eller null), live, recording, now (epoch-sekunder), zone, summary, position (absolut tidspunkt), speed, paused, preview, allowed og archive. Genbrug samme archive-objekt indtil nye data foreligger, og erstat det ved data- eller adgangsændringer. Ryd gamle data ved kameraskift. Brug det eksisterende filtrerede rewind-svar pr. slot med now, items (file, modified, duration) og markers (time). Kun bekræftet personregistrering må sætte person=true. image er valgfrit og skal være en godkendt inline-miniature. Send udelukkende allerede tilladte flader og metadata.

Værten leverer seek(item, offsetSeconds), skip(seconds), pause(), speed(rate), live(), clip(), snapshot(), swap() og archive(). Hver handling kræver preview=false, funktion og eksplicit allowed[nøgle]=true. Værten og serveren håndhæver fortsat adgang ved hver handling. seek bruger eksisterende afspiller, og clip skal åbne eksisterende klipvalg. Ingen direkte lagring eller nye tjenester.

Afprøvet med simuleret klik på hændelser, personfilter, PiP-skift, arkivrække og hul i optagelser. Kontrolleret at forhåndsvisning spærrer handlinger, at tilbagetrukket adgang fjerner miniaturebilleder, og at destroy bevarer teststrømmene. Fysisk APPC, HA-server og lagring afventer afprøvning.
