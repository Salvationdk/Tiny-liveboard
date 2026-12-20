# Google Kalender på vægskærmen, pakke 17e

Status: lokalt prøvet med simuleret Home Assistant og Google. Ikke installeret eller accepteret på den fysiske APPC.

1. Følg [Google-loginprøven](google-live-acceptance.md) i en almindelig browser med en godkendt testkonto. Brug kun en fiktiv aftale inden for 48 timer. Lav også en gennemsigtig aftale og én heldagsbegivenhed med eksklusiv slutdato.
2. Åbn ét navngivet LiveBoard med et almindeligt kalenderkort på to registrerede skærme. Begynd uden tilvalg. HA-kalenderen skal virke som før; ingen Google-tider på nogen skærm.
3. I Studio → Skærme og profiler → Google-konto → Google Kalender på skærm: hent skærme og LiveBoards. Vælg én skærm og ét LiveBoard, bekræft advarslen og aktivér. Den aktive HA-administrator skal være samme ejer som skærmens eksisterende registrering. Giv **ikke** en eksisterende kioskbruger en administratorrolle for at få visningen til at virke. Hvis APPC kører som en anden eller en almindelig bruger, er HA-kalenderen fortsat den rigtige visning; dette er en bevidst adgangsgrænse.
4. Kun den valgte skærm og det valgte board må vise tidsrum. Intet navn, sted, link, noter, deltagere eller Google-ID. Den anden skærm, et andet board, Studio-layoutpreview og et målkort under Live Remote må ikke vise tidsrum. Ved hurtige skift eller genforbindelse må et gammelt svar ikke blive genbrugt.
5. Forlad visningen, skift aktiv bruger, eller afbryd forbindelsen. Optaget-tider skal forsvinde, og almindelig HA-kalender må ikke ændres. Slå visning fra i Studio og se, at den berørte aktive skærm rydder tiderne. En nylig forespørgsel kan give op til cirka to minutters ventetid før ny visning.
6. Med fejl hos Google, tilbagekaldt samtykke eller afkortet resultat: vis aldrig en ufuldstændig eller utilgængelig kalender som ledig. Notér forskellen på fuldendt, afkortet, utilgængelig og throttled uden at gemme Google-data i testloggen.
7. Test også kamera, vejr, nyheder og eksisterende Live Remote på APPC Android 9/WebView 96 efter cacheløft. Ved afvigelse: slå skærmvisning fra, og brug den normale HA-kalender. Tilbagestil i et aftalt testmiljø, ikke direkte i drift.

Log version, enhedstype og status pr. trin. Ingen aftaletitler, mailadresser, adgangskoder, tokens eller kontoidentifikatorer i log, fejlrapport eller skærmbilleder.
