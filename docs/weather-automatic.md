# Automatisk vejr, DMI og radar

- En vejrvisning uden valgt entitet følger automatisk en anvendelig Home Assistant-vejrkilde. En gemt, eksplicit valgt kilde skiftes ikke ud. Standardskabeloner indlejrer ikke en tilfældigt valgt vejrkilde.
- DMI kan i automatisk tilstand supplere med aktuelle observationer, også uden en Home Assistant-vejrkilde. Den eksisterende DMI-forbindelse forespørger et afrundet område; afstand og stationsvalg beregnes lokalt. Funktionen kan slås fra i kortets avancerede indstillinger.
- Vejrcenteret genbruger en aktiv radar på tavlen. Hvis tavlen ikke har sit eget radarkort, viser Vejrcenteret selv det seneste aktuelle radarbillede. Radar starter ikke animation, før brugeren vælger den, medmindre eksisterende designvalg foreskriver det.
- DMI-observationer er målinger, ikke prognoser. Hvis en automatisk vejrvisning ikke har en egnet lokal timeprognose, kan DMI HARMONIE levere regionale timetemperaturer for op til 48 timer via det [officielle Forecast Data EDR API](https://www.dmi.dk/friedata/dokumentation/forecast-data-edr-api). Kun det afrundede sted (én decimal) bruges. Kilden mærkes DMI; ingen beregnede nedbørsprocenter, skyikoner eller syvdagesudsigt tilføjes. Døgnprognoser viser kun en eksisterende vejrkildes data. Et tomt DMI-svar, en uegnet placering eller en forbindelsesfejl vises uden opdigtede værdier.

Den fysiske kilde- og paneltest gennemføres efter installation af en udgivelse med ændringen. DMI-data: CC BY 4.0.
