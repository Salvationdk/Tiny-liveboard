# 04e.36 · Samlet visuel afstemning

Alle 11 [originale designreferencer](../README.md) er sammenholdt med den kørende frontend fra samme main-grundlag (04e.35, `88cfb6f`) i lokal Chromium. Browseren blev fodret med testdata fra en simuleret Home Assistant, ikke et rigtigt hjem. Størrelser: 1664 × 1056, 1366 × 768 og 390 × 844. Det er tre testformater, ikke tre fysiske skærme.

| # | Find visningen | Afstemning |
|---|---|---|
| 1 | [Dansk morgenoverblik](../04e33/README.md) | Samme opdeling i kamera, vejr/radar, kalender, nyheder, energi, tilbud, hurtigvalg og ur. Sidebilleder og varer skaleres, frem for at selve billedet beskæres. Ved lav højde ruller kortet; døgnprognosen ligger under timerne, når feltet ikke er bredt nok. Ingen opdigtede værdier, varsler eller kilder. |
| 2 | [Tilbud og energi](../04e27/README.md) | Tre felter på bred skærm, priskurve og varebilleder. Faktisk rapporterede priser og tilbud i stedet for referenceeksemplets forbrug, estimerede rabatter og indkøbsliste. Mobil har egne to kolonner til varerne. |
| 3 | [Nyheder og kalender](../04e26/README.md) | Tre hovedhistorier, kildevalg, seneste nyt, hurtiglæser og kalenderens dag/uge. Mobil kan bladre i historier og rulle til kalenderen. Den viser alene tilladte aftaler, ikke referenceeksemplets personer eller fødselsdage uden en kilde. |
| 4 | [Kontrolcenter](../04e23/README.md) | Aktiv tavle, nav, redigeringsgenvej, TimeSwitch, rotation og hændelsesstatus. Lokal skitse i stedet for at åbne nye kameraer eller hente skærmindhold; tværgående skærmstyring og regelændringer bliver i Studio. |
| 5 | [Vejrcenter](../04e25/README.md) | Separat vejr, målinger, vind, radar samt timer og syv dage. [Topbjælke og trykskala](../04e35/README.md) er opdateret. DMI-eksempelbilledet er ikke en baggrund og tilsidesætter ikke valgte vejrdata. Ekstra detaljer nås ved at rulle. |
| 6 | [Overvågning](../04e28/README.md) | Hovedvideo med billed-i-billed, sidepanel og betjening omkring 24-timerslinjen. Viser faktisk registrerede hændelser og arkivdækning, ikke mockuppens uafhængige tællere, køretøjer, PTZ eller opløsningstekst. |
| 7 | [Designbibliotek](../04e34/README.md) og [Standby](../04e24/README.md) | 12 redigerbare startlayouts med 3/2/1 kolonner. Miniaturer viser tavlernes geometri uden at vise private billeder eller starte afspillere. Bibliotek, editor og center-oversigter er ikke særskilte startlayouts én til én. |
| 8 | [Skærmstyring og ugeplan](../04e29/README.md) | Søgning, gemt tavleskitse, profilvalg og ugeplan. Skærmkort over planen på brede skærme; panelerne følger efter hinanden ved mindre bredde. Kun kendte, aktuelle statusser vises. |
| 9 | [Studio på computer](../04e30/README.md) | Målskærm, genveje, lærred og egenskaber. Lærredet viser det valgte layout, så det kan afvige fra referenceudkastet; Live-status kræver en bekræftet session. |
| 10 | [Studio på telefon](../04e30/README.md) | Forhåndsvisning, indstillinger og navigation i bunden. Brugeren kan vise hele tavlen eller forstørre den uden at ændre gemte koordinater. Kontrollerne er fordelt på faner, ikke fanget i sideordnede paneler. |
| 11 | [Dansk morgendis](../04e31/README.md) | To lige kameraer, TimeSwitch, Hjemmet, kalender, hurtigvalg og billednyhed. Tidslinjens klokkeslæt er holdt på én linje og inde på linjen, også tæt på midnat. |

De opdaterede visninger er ikke pixelkopier: farver følger valgt tema, kildeafhængigt indhold kan være tomt, og seerens rettigheder begrænser, hvad der vises. Skærmbilleder i den tidligere dokumentation viser den respektive leverances tidspunkt. [Morgendis efter rettelsen](morgendis-1366.jpg) og [mobilens tilbudskort](morgen-390.jpg) og [skærmoversigten](skaerme-1366.jpg) er nye testbilleder fra denne runde.

Fysisk APPC/WebView 96, touch, læsbarhed på afstand, rigtige streams og aktuelle eksterne kilder er endnu ikke godkendt. Denne afstemning erstatter ikke de prøver. Næste pakke er [selvtest og fysisk testliste](../../physical-selftest-plan.md), ikke GitHub Actions, installation eller release.
