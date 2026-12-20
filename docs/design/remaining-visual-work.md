# Resterende visuel gennemgang

Nicolaj bad 20. december om at færdiggøre det hele. Arbejd mod [de 11 aftalte referencer](README.md) og de [lokale skærmbilleder](status-2026-12-20.md), ikke mod en ny funktionsliste. Det vigtigste er indlæselige layouts og at indhold bevarer billedformat, kan ombrydes og holder sig i sine rammer. Brug ægte valgte kilder; tomme og forældede data markeres. Den gemte tavle ændres ikke automatisk.

| Referencer | Kontrol, før designet kaldes færdigt |
|---|---|
| 1 · Dansk morgenoverblik | 04e.20: kalender, vejrmålinger og energi er tættere på referencen. [04e.31](04e31/README.md) opdaterer topnavigation og separat nyhedsbjælke. [04e.32](04e32/README.md) tilføjer time- og døgnrækker fra eksisterende HA-prognose. Rest: visuel sammenhæng omkring radar og tilbud samt fysisk accept. |
| 11 · Dansk morgendis | [04e.22](04e22/README.md): lige kameraer, TimeSwitch, hjemmekort, kalender, Lovelace/hurtigvalg og separat billednyhed i referenceplacering. [04e.31](04e31/README.md) opdaterer top og bund. Rest: rigtige kilder og fysisk panel. |
| 7 · Designbibliotek | 04e.21: Miniaturer viser genkendelige, skalerede indholdstyper i rigtig skabelongeometri uden privat indhold. [04e.24](04e24/README.md): selvstændigt valgbart Standby er leveret. Rest: tættere visuel lighed i selve biblioteket og fysisk kontrol af natlæsbarhed. |
| 4 · Kontrolcenter | [04e.23](04e23/README.md): genkendelig skitse af aktiv tavle samt TimeSwitch, rotation, hændelsesstatus og medier i egne felter. Ingen ekstra kamerastream og ingen nye rettigheder. Rest: resterende visuelle forskelle og konkret paneltest; styring af andre skærme og regler er fortsat i Studio. |
| 8 · Skærme og ugeplan | [04e.29](04e29/README.md): skærmkort over profiler og ugeplan side om side; søgning og gemt layoutskitse for online skærme. Rest: fysisk læsbarhed og virkelige skærmstatusser. |
| 9–10 · Studio | [04e.30](04e30/README.md): layoutgenveje ved lærredet, målskærm/status, læsbar Live-markering og opsætning i telefonens bundmenu. Rest: visuel sammenligning med virkelige data og betjening på fysisk touchskærm. |
| 2 · Tilbud og energi | [04e.27](04e27/README.md): tre felter til priser, varekort og faktisk opsummering; prisgraf og billedrammer afprøvet. Rest: præcise topdetaljer, visuel mediebjælke og kontrol med virkelige priser. Ingen indkøbsliste eller uverificerede rabatter. |
| 3 · Nyheder og kalender | [04e.26](04e26/README.md): tre hovedhistorier, seneste nyt, hurtiglæser, I dag/Kommende og en ugestribe for viste aftaler. Skjult kalender vises ikke. Rest: præcise topdetaljer, visuel mediebjælke og kontrol med rigtige feeds. |
| 5 · Vejrcenter | [04e.25](04e25/README.md): aktuelt vejr, separat vindfelt, radar og time-/syvdageskort følger referencens rækkefølge. Rest: præcise topdetaljer, atmosfæremåler og visuel kontrol med rigtig radar og vejrdata. |
| 6 · Overvågning | [04e.28](04e28/README.md): 24-timerslinje med klokkeslæt, filtrerede markører, kompakte afspilningsgrupper og type/kamera på rækkerne. De to kameraer forbliver over tidslinjen. Rest: fysisk læsbarhed og virkeligt arkiv. Ingen PTZ, biler eller opløsningsmærker. |

Godkend hver leverance med skærmbilleder fra den kørende visning i APPC-format, 16:9 og 390 px, testdata markeret som sådanne. Afprøv længere tekster, stående/brede medier, fraværende kilder, touch, scroll og uændret Live Remote. Brug kun eksisterende data og UI-handlinger. Fysisk APPC/WebView 96 og distribution via HACS er særskilte trin, ikke noget simulering kan godkende. Ingen Actions eller ny udgivelse uden særskilt aftale.
