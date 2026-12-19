# Vejrcenter

Vælg en Home Assistant-vejrentitet i Studio, eller lad tavlen vælge automatisk. Tryk på vejret for at se sted, vind, atmosfære, prognoser og eventuelt radar. Valg af lokale sensorer, DMI-supplement, ikoner og skjulte sektioner bevares.

## Hvordan data vises

- Efter to timer skjules gamle observationer, også ved sensoroverstyring. Tidsgrænsen følger DMI-supplementet. Home Assistant bruger først `last_reported`, dernæst `last_updated`. Et uændret vejrsymbol kan have nye målinger. Derfor tæller `last_changed` ikke med.
- Ugyldige tider og tider over fem minutter fremme afvises. Uden tidsstempel på hovedkilden står der ”Måletidspunkt ukendt”. Sensorer uden tidsstempel kan stadig bruges. DMI skal altid angive observationstid.
- Kortet viser en streg ved manglende temperatur. Nul er en måling. Friske lokale data og DMI kan supplere mangler. Statuslinjen udelader utilgængeligt vejr.
- Prognoser har deres egen gyldighed. Udløbne timer og tidligere lokale datoer fjernes også fra cachen. Når en ny forespørgsel fejler, vises den manglende dækning. Radar kan åbnes uafhængigt af vejrobservationerne.

## Accept

Kør `node --test tests/weather-center.test.mjs` med TLB_CHROMIUM og TLB_PLAYWRIGHT sat til browser og Playwright. Browserprøven bruger simulerede HA-svar og radarbillede.

På APPC-15DSKP med Android 9 og WebView 96 mangler fysisk kontrol af tryk, læsbarhed, ikonbevægelse, radarindlæsning fra HA og tilbagevenden til tavlen efter netudfald.
