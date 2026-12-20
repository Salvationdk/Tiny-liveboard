# Energicenter og tilbudscenter

## Energi

Tilføj **El- og benzinpriser** i Studio. Vælg DK1, DK2 eller automatisk område ud fra HA-placeringen. Tæt på grænsen mellem prisområderne er det en fordel at vælge manuelt. Åbn **Se energicenter** fra kortet eller brug udvidelsesknappen på vægpanelet.

- Energinets spotpriser er i kr./kWh uden tariffer og afgifter. Aktuel pris kræver det konkrete kvarter. Nul og negative priser er gyldige. Ved manglende data vises en streg.
- Dagens billigste kommende periode vælges blandt de resterende kvarterer, når de er tilgængelige. Gennemsnittet oplyser antal kvarterer. På danske skiftedage kan døgnet have 92 eller 100 kvarterer. I oktober skelner UTC-forskellen mellem de to gentagelser af klokken 02.
- En valgt HA-prissensor beholder sin enhed. Indeholder den en tidsserie, kan den levere grafen. Daterede perioder skal angive tidszone med Z eller forskydning, f.eks. +01:00. Rene talrækker vises som en graf uden gættede klokkeslæt.
- Vælges en effekt- eller energisensor med f.eks. W, kW eller kWh i feltet **Egen elprissensor**, vises målingen særskilt fra spotprisen. En sensor for Blyfri 95 kan erstatte den offentlige benzinpris.
- Alle pristider følger Europe/Copenhagen. Indstillingen påvirker ikke tavlens ur eller kalender.

## Tilbud

Tilføj **Ugens tilbud**. Åbn **Se alle tilbud** for at vælge butik, søge og sortere efter pris eller udløbsdato. REMA 1000 og Netto bruger de eksisterende butikskilder. Andre kæder kan bruge den eksisterende Prej-forbindelse eller egne HA-sensorer.

En sensor kan levere en liste i attributten `offers` eller `items`. For hver vare kræves et navn i `name`, en positiv kronepris i `price`, en indlæselig HTTPS-billedadresse i `image` og gyldige datoer i `valid_from` og `valid_until` som ÅÅÅÅ-MM-DD. `description`, `category` og `note` er valgfrie. Begge datoer tæller med i dansk tid. Kortet skjules, indtil browseren har indlæst billedet. Produkter uden billede, udløbne tilbud og avislinks bruges ikke.

## Fysisk accept

De lokale prøver bruger simulerede svar. Kontrollér efter fælles cacheløft på APPC-15DSKP med Android 9 og WebView 96, at HA-enheder, DK1/DK2, klokkeslæt ved kvartersskift, kildesvar, billedindlæsning, touch og retur fra fuldskærm fungerer med de faktiske kilder. Afprøv også dvale over dansk midnat.
