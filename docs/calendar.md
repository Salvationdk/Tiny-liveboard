# Kalendercenter uden Google

I **Studio → Datakilder → Kalender** vælges de Home Assistant-kalenderentiteter, der skal være tilgængelige på LiveBoardet. Tilføj et almindeligt kalenderkort, gem layoutet, og vælg **Åbn kalender** for dag, fire dage, uge og måned. Pilene følger visningen, og ugevisningen begynder mandag. Kilder kan skjules midlertidigt i sidepanelet.

Dagens dato, dagsgrænser og aftaler med klokkeslæt følger Home Assistants tidszone. Heldagsbegivenheder strækker sig gennem den sidste dato, der vælges i Studio. Fødselsdage gentages årligt, og en fødselsdag den 29. februar gentages den sidste dag i februar. De beregnede danske helligdage vises også uden ekstern konto. Store bededag medtages til og med 2023.

## Oprettelse og fejl

**Ny aftale** kan kun vælges, når mindst én konfigureret kalender kan læses og styres af den aktive bruger og understøtter oprettelse. Vælg den rigtige kalender, især hvis den deles. Den eksisterende HA-adgangskontrol ændres ikke. Google-login eller en separat Google-tilknytning er ikke nødvendig for en lokal HA-kalender.

Et tidspunkt, som ikke findes ved skift til sommertid, eller som optræder to gange ved skift til vintertid, afvises ved oprettelse. Vælg et entydigt klokkeslæt. Kalenderoversigten markerer delvise eller fejlede læsninger; et manglende svar betyder ikke, at kalenderen er tom.

Hvis gemning af en aftale ikke kan bekræftes, må du ikke straks oprette den igen. **Tjek samme gemmeforsøg** læser kun kvitteringen; knappen sender ikke en ny oprettelse. Forsøgsstatus holdes midlertidigt i Home Assistants hukommelse og forsvinder ved genstart. Kontrollér altid kalenderen selv, før du erstatter en aftale med ukendt status.

## Fysisk accept

Status: kalenderen og tilladelserne er testet med simuleret Home Assistant og Chromium. Denne fysiske prøve er ikke kørt.

1. Brug en separat HA-testinstallation eller aftalt testkalender med en aktuel administrator, en ikke-administrator med læseadgang og en ikke-administrator med tilladt læse- og styringsadgang. Lad Googles tilknytning være frakoblet.
2. Åbn de samme datoer i dag-, uge- og månedsvisning. Kontroller en heldagsbegivenhed over to dage, et dato-/månedsskift, en bogført fødselsdag og en dansk helligdag. Brug testdata uden personlige oplysninger.
3. Med skriveret: opret en fiktiv aftale i den korrekte delte kalender og kontrollér den fra en anden autoriseret konto. Med kun læseadgang eller ingen adgang: kontrollér, at der hverken kan oprettes eller vises beskyttede aftaler.
4. Afbryd forbindelsen lige efter et gemmeforsøg. Kontrollér først om aftalen findes. Prøv status på samme forsøg; der må ikke komme en ekstra aftale. Ved utilgængelig kalender skal visningen skelne dette fra en tom kalender.
5. Gentag touch og genforbindelse på APPC Android 9/WebView 96. Kør også kameraaccepten fra [Overvågningscenter](surveillance.md) efter opdateringen. Testen må ikke ændre eksisterende kalenderadgang eller optagelser i drift.
