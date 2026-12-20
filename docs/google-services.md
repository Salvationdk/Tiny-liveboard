# Selvstændige Google-tjenester i Studio

Åbn **Studio → Skærme og profiler → Google-konto** som Home Assistant-administrator. Følg [Google-loginprøven](../tests/google-live-acceptance.md) i en almindelig browser. Det eksisterende HA-login og HA-kalenderen ændres ikke. Aktivér kun de konkrete API'er, du vil bruge, i Google Cloud-projektet. Alle tilvalg skal bekræftes med samme verificerede Google-konto som den primære tilknytning. En tilmelding til én tjeneste aktiverer ikke de andre.

| Tjeneste | Hvad Tiny LiveBoard gør |
|---|---|
| [Google Kalender](https://developers.google.com/workspace/calendar/api/v3/reference/events/list) | Vis egne aftaler privat i Studio. Optaget-tider uden titler kan efter et særskilt valg vises på én autoriseret skærm og ét LiveBoard. |
| [Google Tasks](https://developers.google.com/workspace/tasks/reference/rest/v1/tasks/list) | Vis op til 20 åbne opgaver fra standardlisten, kun titel og evt. frist. Ingen skrivning, noter eller andre lister. |
| [Google Kontakter](https://developers.google.com/people/api/rest/v1/people.connections/list) | Vis op til 20 kontaktnavne. Ingen telefonnumre, adresser eller mailadresser. |
| [Gmail](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.labels/get) | Hent kun total og antal ulæste i indbakken. Google kalder tilladelsen etiketadgang; Tiny LiveBoard har ingen kode til at læse beskeder eller redigere etiketter. |
| [Google Drive](https://developers.google.com/workspace/drive/api/guides/appdata) | Gem og hent en privat JSON-kopi af et gemt LiveBoards placeringer og korttyper. Brug appens egen Drive-mappe, som ikke giver adgang til almindelige Drevs filer. Kopien indeholder ikke en fuld konfiguration og erstatter ikke en HA-backup. Ingen automatisk gendannelse eller direkte Drive-afspilning. |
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
