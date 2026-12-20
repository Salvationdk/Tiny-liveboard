# 04e.3 · Seneste nyheder og hurtigbetjening

Venstre side viser udsnit af [design 1](../morgen.jpg). Højre side viser de isolerede komponenter i Chromium med simuleret Home Assistant, erstatningsikoner og samme lokale testfoto i alle historier. Testdata følger ikke med i produktkoden.

## APPC · 1664 × 1056

![APPC](1664.jpg)

## 16:9 · 1366 × 768

![16:9](1366.jpg)

## Telefon · 390 × 844

![Mobil](390.jpg)

På brede flader vises tre nabohistorier og otte knapper i to rækker. Telefonen har fire rækker, og pilene bladrer mellem historierne. Kortene bruger egne mål, så det endelige resultat afhænger af den plads, morgenlayoutet giver dem. Ikoner, lyskanter, billedbeskæring og typografi er ikke identiske med originalen. Endelig kontrol skal ske efter tilkobling med rigtige HA-ikoner, data og APPC.

## Tilkobling for A.I.O

Montér én gang i hver sin beholder med fast højde. Importér fra frontend/morning-cards.js. Kald update ved nye data og destroy ved fjernelse. Brug stabile callbacks.

```js
const news = mountMorningNews(newsHost);
const controls = mountMorningControls(controlsHost);
news.update({items, openArticle, zone});
controls.update({widgets, hass, preview});
```

Brug kun allerede filtrerede artikler og valgte, synlige og tilladte entitetskort i den ønskede rækkefølge. openArticle modtager den oprindelige artikel. Kun eksplicit preview=false tillader handlinger. Kun eksisterende toggle- og button-kort med understøttet domæne og HA-tjeneste kan aktiveres. Øvrige værdier er skrivebeskyttede. Fjern aldrig rettigheds- og synlighedsfiltre i værtsvisningen.
