# Selvstændige Google-tjenester i Studio

Åbn **Studio → Skærme og profiler → Google-konto** som Home Assistant-administrator. Følg [Google-loginprøven](../tests/google-live-acceptance.md) i en almindelig browser. Det eksisterende HA-login og HA-kalenderen ændres ikke. Aktivér kun de konkrete API'er, du vil bruge, i Google Cloud-projektet. Alle tilvalg skal bekræftes med samme verificerede Google-konto som den primære tilknytning. En tilmelding til én tjeneste aktiverer ikke de andre.

| Tjeneste | Hvad Tiny LiveBoard gør |
|---|---|
| [Google Kalender](https://developers.google.com/workspace/calendar/api/v3/reference/events/list) | Vis egne aftaler privat i Studio. Optaget-tider uden titler kan efter et særskilt valg vises på én autoriseret skærm og ét LiveBoard. |
| [Google Tasks](https://developers.google.com/workspace/tasks/reference/rest/v1/tasks/list) | Vis op til 20 åbne opgaver fra standardlisten, kun titel og evt. frist. Ingen skrivning, noter eller andre lister. |
| [Google Kontakter](https://developers.google.com/people/api/rest/v1/people.connections/list) | Vis op til 20 kontaktnavne. Ingen telefonnumre, adresser eller mailadresser. |
| [Gmail](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.labels/get) | Hent kun total og antal ulæste i indbakken. Google kalder tilladelsen etiketadgang; Tiny LiveBoard har ingen kode til at læse beskeder eller redigere etiketter. |
| [Google Drive](https://developers.google.com/workspace/drive/api/guides/appdata) | Gem og hent en privat JSON-kopi af et gemt LiveBoards placeringer og korttyper. Brug appens egen Drive-mappe, som ikke giver adgang til almindelige Drevs filer. Kopien indeholder ikke en fuld konfiguration og erstatter ikke en HA-backup. Ingen automatisk gendannelse; medieadgang er et separat samtykke. |
| [Google Fotos Picker](https://developers.google.com/photos/picker/guides/get-started-picker) | Åbn et frivilligt valg i Google Fotos. Kontrollér valget manuelt og se op til tre valgte billeder i Studio. Ingen søgning i biblioteket, videoafspilning, automatisk import, gemning eller vægvisning. Det kortvarige fotovalg lukkes efter hentning eller ved ”Luk fotovalget”. |
| [YouTube Data API](https://developers.google.com/youtube/data/reference/rest/v3/videos/list) | Indtast præcis ét 11-tegns video-id og se titel, kanal og varighed. Ingen aktivitetshistorik, søgning, upload, download eller afspilning. |

Andre Google-tjenester end kalenderens valgte optaget-tider vises **kun privat i Studio**. Indhold og tokens kopieres ikke til layout, eksport, vægpanel eller diagnostik. Ved ”Slå … fra her” slettes den enkelte tjenestes adgang lokalt. Det er ikke en tilbagekaldelse hos Google. Det fulde ”Frakobl Google-konto” forsøger at tilbagekalde alle resterende tilladelser; du kan også fjerne appen under Google-kontoens adgangsstyring. Del aldrig klienthemmeligheden eller et OAuth-link.

## Rigtig accept, ikke kørt

1. Brug helst en separat test-HA og en aftalt Google-testkonto. Notér OAuth-projekt, konfigurerede API'er og appens målgruppe uden at kopiere hemmeligheder. Google kan kræve bekræftelse af appen eller testbrugeropsætning for konkrete scopes.
2. Prøv den eksisterende identitet og kalender først. Godkend derefter én tjeneste ad gangen og bekræft, at andre tjenester forbliver slukket. En fejl eller afvisning må ikke ændre de andre. Prøv også en anden konto, som skal afvises.
3. Med syntetiske data: sammenlign opgavefrist, navn og Gmail-tal, og slå ét testvideo-id op. Bekræft, at ingen mailindhold, kontaktdetaljer eller andre Google-data vises på et vægpanel.
4. Vælg konkrete testbilleder i Google Fotos, og luk derefter valget. Kontrollér, at ingen ikke-valgte billeder eller videoer hentes. Kontrollér UI-fejl ved udløbet valg, afvist adgang og netafbrydelse.
5. Gem en testkopi af et LiveBoard og hent JSON-filen igen. Kontrollér, at kun placeringer, korttyper og lag er med, og at der ikke er konto-, kamera-, bruger-, kilde- eller URL-felter. Et visuelt snapshot er ikke en automatisk gendannelsesfil.
6. Slå hver tjeneste fra igen før hele kontoen frakobles. Gentag efter HA-genstart. Afprøv [kalender på skærm](../tests/google-screen-acceptance.md), almindelig HA-kalender og Live Remote særskilt. Del kun teststatus, aldrig personlige data eller tokens.

### Privat afspilning af Drive-medier

1. Aktivér Drive API og konfigurér [Drive-brugerfladens integration](https://developers.google.com/workspace/drive/api/guides/enable-sdk) i samme Google Cloud-projekt som den eksisterende OAuth-klient. Angiv Tiny LiveBoards HTTPS-side som Open URL. Registrér de MIME-typer, du vil åbne (MP4, MP3, WAV, WebM eller Ogg-lyd); undlad automatisk import og konvertering.
2. I normalt browserlogin som Home Assistant-administrator: **Studio → Skærme og profiler → Google-konto → Andre private Google-tjenester → Google Drive-medier**. Giv det særskilte samtykke til `drive.file` og `drive.install` (til menupunktet Åbn med) med den samme Google-konto. Vælg **Åbn med → Tiny LiveBoard** på den konkrete fil i Google Drev for at give appen adgang. Vælg derpå **Brug filen valgt i Google Drev** i samme fane; du kan også indsætte filens Drev-link eller id. Et kopieret link alene giver ikke adgang.
3. Tryk **Indlæs medie fra Drev**, og start afspilleren. Der gives ingen adgang til mapper eller alle filer. Tiny LiveBoard læser den valgte fil via [Drive API](https://developers.google.com/workspace/drive/api/guides/manage-downloads), skriver intet tilbage og ændrer ikke filens deling. Den gemmes ikke af Tiny LiveBoard. Afspilleren ryddes ved lukning, anden Google-handling i Studio eller registreret tab af adgang/forbindelse. Filen overføres helt før afspilning (maks. 8 MiB); større filer og automatisk vægvisning understøttes ikke.

**Live-accept, ikke kørt:** Brug en særskilt Google-testkonto og mindst tre små testfiler. Bekræft, at filen, der er åbnet med appen, afspilles; at et ikke-åbnet fil-id og en fil med blokeret download afvises; at et større medie og et andet format afvises; at Google-frakobling forhindrer et nyt opslag; og at backup- og kalenderadgang ikke aktiveres af mediesamtykket. Gentag touch og lokal afspilning i WebView 96, hvis den rigtige opsætning skal bruges der.
