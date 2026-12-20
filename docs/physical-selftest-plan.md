# Selvtest og fysisk accept (efter designrunden)

Dette er næste fase efter den aftalte designkø, ikke en leveret funktion. Der køres stadig kun lokale udviklertests, indtil designet er klar til næste særskilt aftalte release.

## Indstillinger → Selvtest

- Én oversigt over alle aftalte brugerfunktioner med automatisk test, vejledt fysisk handling eller manuel vurdering. Gruppér efter APPC og Studio, planlagte skift og fjernstyring, HA-kort og medier, kamera og arkiv, vejret og nyhederne, kalender og priser, Google samt genstart og længere drift.
- Kør sikre målinger automatisk. For punkter der kræver fx et tryk, en ændring i Studio, signaludfald eller en genstart, viser oversigten den konkrete handling. Når brugeren udfører den i en udtrykkeligt startet test, lytter integrationen efter forventet tilstand, kvittering eller fejl og udfylder selv resultat, tidspunkt og konkret årsag. Et tryk alene eller en manglende kvittering er ikke et bestået resultat.
- Vis Bestået, Fejlet, Blokeret og Ikke testet; brug Kræver manuel kontrol til fx læsbarhed, fysisk billedkvalitet og synligt lysniveau, når integrationen ikke har et pålideligt signal. Manuel afkrydsning markeres som brugerens observation og erstatter ikke maskinens resultat.
- Vejledte tests må ikke selv betjene enheder, oprette aftaler, ændre OAuth-samtykker eller flytte den aktive installation uden særskilt valg. De skal kunne afbrydes og genoptages. Et døgns optagelse kræver faktisk tidsdækning.
- Eksportér én lokal, gennemseelig rapport med version, testtid, metode, observeret resultat og konkrete fejl. Brug eksisterende diagnostik og udelad private kameraadresser, adgangsoplysninger, tokens, aftaletekster og anden personlig information. Ingen automatisk upload.

Eksempel: Ved fysisk Live Remote-test bliver et element flyttet og derefter fortrudt. Integrationen kan aflæse ændringen, kvitteringen fra den rigtige skærm og tilbagevenden til den oprindelige placering. At elementet faktisk er behageligt at læse på APPC, bliver et særskilt manuelt punkt.
