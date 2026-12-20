# Selvtest og fysisk accept (efter designrunden)

**18c.1 på main:** I Studio åbner du **Diagnostik → Selvtest**, vælger en registreret målskærm og trykker **Test forbindelsen til målskærmen**. Hent én JSON-rapport fra telefonen, også hvis målskærmens browserfaneblad siden lukkes. En administratorkonto ser kun sit eget seneste resultat. Resultatet gemmes i Home Assistants hukommelse i op til 30 minutter og forsvinder ved genstart; der samles ikke data uden en startet test. Dette er forbindelsesprøven, ikke den fulde fysiske tjekliste. Ingen udgivelse eller fysisk godkendelse endnu.

Home Assistant sender et kortlivet engangssignal til den konkrete skærms eksisterende Remote Studio-forbindelse. Kun en frisk kvittering fra samme skærm og abonnement kan godkendes. En manglende eller for sen kvittering, forkert softwarebuild eller utilgængelig skærm er **Blokeret**, ikke Bestået. Tjekket ændrer ikke den viste tavle og åbner ikke kamera, logvisning eller andre enheder. Rapporten indeholder kun disse målinger, faste årsagskoder og tidsstempler. Ingen enheds- eller bruger-ID'er, adresser, personlige data eller automatisk upload.

Rapporten angiver separate buildmærker for serverkoden og den faktisk kørende testkode på telefon og målskærm. Det er ikke et fingeraftryk af samtlige frontendfiler. HACS-versionen er uændret; hold backend-/UI-buildmærker og cacheparameterne ensrettet, når selvtestkoden ændres eller udgives. Et manglende mål-buildmærke arves aldrig fra telefonen. HA's indbyggede diagnostikudtræk kan tilføjes i en senere pakke, hvis den særskilte rapport må kunne hentes, når Studio selv ikke starter.

Kameraprøven skal senere måle unionen af færdige optageintervaller og største hul **pr. kamera**. Det konfigurerede arkivvindue er ikke optagetid. Læs lagergrænse og faktisk dækning; de to optagere deler budget. Ændr aldrig lagergrænsen under testen.

## Indstillinger → Selvtest

- Én oversigt over alle aftalte brugerfunktioner med automatisk test, vejledt fysisk handling eller manuel vurdering. Gruppér efter APPC og Studio, planlagte skift og fjernstyring, HA-kort og medier, kamera og arkiv, vejret og nyhederne, kalender og priser, Google samt genstart og længere drift.
- Kør sikre målinger automatisk. For punkter der kræver fx et tryk, en ændring i Studio, signaludfald eller en genstart, viser oversigten den konkrete handling. Når brugeren udfører den i en udtrykkeligt startet test, lytter integrationen efter forventet tilstand, kvittering eller fejl og udfylder selv resultat, tidspunkt og konkret årsag. Et tryk alene eller en manglende kvittering er ikke et bestået resultat.
- Vis Bestået, Fejlet, Blokeret og Ikke testet; brug Kræver manuel kontrol til fx læsbarhed, fysisk billedkvalitet og synligt lysniveau, når integrationen ikke har et pålideligt signal. Manuel afkrydsning markeres som brugerens observation og erstatter ikke maskinens resultat.
- Vejledte tests må ikke selv betjene enheder, oprette aftaler, ændre OAuth-samtykker eller flytte den aktive installation uden særskilt valg. De skal kunne afbrydes og genoptages. Et døgns optagelse kræver faktisk tidsdækning.
- Eksportér én lokal, gennemseelig rapport med version, testtid, metode, observeret resultat og konkrete fejl. Brug eksisterende diagnostik og udelad private kameraadresser, adgangsoplysninger, tokens, aftaletekster og anden personlig information. Ingen automatisk upload.

Eksempel: Ved fysisk Live Remote-test bliver et element flyttet og derefter fortrudt. Integrationen kan aflæse ændringen, kvitteringen fra den rigtige skærm og tilbagevenden til den oprindelige placering. At elementet faktisk er behageligt at læse på APPC, bliver et særskilt manuelt punkt.
