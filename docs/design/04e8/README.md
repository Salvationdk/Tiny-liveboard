# Dansk morgenoverblik

Vælg Dansk morgenoverblik i Studio. Sammenlign med [design 1](../morgen.jpg). Uret henter de næste solhændelser og læser de otte kendte faser fra Home Assistants [Moon](https://www.home-assistant.io/integrations/moon/) via sensor.moon_phase eller sensor.moon. Omdøbte sensorer kræver fortsat tilpasning. Den smalle visning prioriterer ugedag, dato og tid.

Hele panelet i Chromium med simuleret Home Assistant. Lokale billedudsnit fra referencerne er testindhold i to canvas-streams og nyhedsfeedet. Andre kilder som vejr, priser og tilbud er frakoblet her. Ingen eksempeldata i produktet. Testen visual-board.test.mjs genindlæser serialiseret konfiguration fra browserlager, måler kortene og afprøver Hurtigvalg. Den beviser ikke lagring i fysisk HA eller live redigering mellem enheder. Uden TLB_FIXTURES bruges farvefelter.

![Panel ved 1664 px](1664.jpg)

![Panel ved 1366 px](1366.jpg)

![Panel ved 390 px](390.jpg)
