# Standbyur på et vægpanel
Vælg panelet efter navn i Studio, og slå standby til kun for dette panel.
Det kræver begge aktuelle kameraer og deres fungerende Tiny LiveBoard-bevægelsessensorer i Home Assistant. Ukendt status, manglende sensorer, frakoblet kamera, aktiv Live Remote eller mistet HA-forbindelse må ikke skjule tavlen.
1. Vælg APPC i Studio fra telefonen. Aktivér standby. Bekræft, at en anden skærm bliver på sin egen tavle.
2. Hold begge kameraer uden bevægelse i to minutter. Uret skal fylde panelet, uden nyheder eller kamerafelter.
3. Tryk én gang på panelet. Tavlen vises igen, uden at trykket også åbner et kamera eller aktiverer en kontrol. Der skal gå to nye rolige minutter før uret kommer tilbage.
4. Afprøv bevægelse, skærmskift og afbrudt kamerakilde. Bevægelse eller ukendte sensortilstande skal fjerne uret. Standardtavle, tidsplaner og gemt layout må ikke ændres af standby.
5. Åbn Live Remote. Standby skal slippe tavlen og først tælle igen efter afsluttet redigering.

Lokale JavaScript- og Chromium-prøver dækker tilstande samt touch og tilbagevenden til samme tavle med simuleret Home Assistant. Fysisk APPC/WebView 96 er ikke testet her.
