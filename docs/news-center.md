# Nyhedscenter og kommunikation

I Studio kan du tilføje en nyhedsbjælke, tilpasse udseende, rulleretning og hastighed samt vælge kilder. Et tomt kildevalg følger profilen. Du kan kopiere bjælken som andre widgets.

Tryk på overskriften for at åbne hurtiglæseren. Tryk på uret eller på vægpanelets **NYHEDER** for at åbne hele nyhedscenteret. På en almindelig tavle skal nyhedsuret være synligt for at bruge denne indgang. Enter og mellemrum virker også. Vælg kilde, søg, gem eller fjern en artikel, og find den igen under **Gemte**. Under **Nyhedsur på denne skærm** kan du vælge tidsformat, sekunder og dato. Urvalget ligger i browseren og gælder dens nyhedsbjælker.

## Driftsmelding på valgte skærme

En administrator kan åbne nyhedscenteret på panelet og vælge **Kommunikation · vælg skærme**. Vælg en Home Assistant-sensor og mindst én registreret skærm, og tryk **Gem skærmvalg**. Slå fra med samme knap efter at have valgt **Slå kommunikation fra**.

- Standard er slået fra. Valget gælder den aktuelle sensor på de valgte skærme på tværs af deres tilladte LiveBoards. Det er en visning af driftsstatus uden fritekstopslag.
- Sensoren læses kun for en aktiv, registreret ejerforbindelse med læseadgang til sensoren og adgang til den aktuelle profil. Under live-redigering og i forhåndsvisning vises ingen driftsmelding.
- Visningen kontrollerer serveren hvert tiende sekund, mens centeret er åbent. Ved afbrydelse skjules meldingen. En tidligere visning udløber efter højst cirka 15 sekunder uden svar.
- Et separat lager indeholder kun revision, entity-id og de valgte skærmes id og ejere. Sensorværdier kommer hverken i dette lager, layoutet eller nyhedsarkivet. Et ejerskift kræver nyt tilvalg.
- Vægpanelets eksisterende valgfrie beskedsensor i topbjælken har sin egen opsætning. Undlad at vælge en skærmbegrænset driftsmelding som fælles topbjælketekst.

## Fysisk accept

Prøv på to registrerede paneler med rigtige HA-rettigheder. Kontrollér ur, læsbarhed og touch på Android 9 med WebView 96, en kilde der fejler, arkivet, fravalg og genforbindelse. Kun den valgte skærm skal vise driftsmeldingen. Lokale browserprøver bruger simulerede HA-svar.
