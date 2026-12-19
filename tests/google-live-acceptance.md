# Google-konto og kalender: accept på en rigtig HA-installation

**Status:** Klar til afprøvning, ikke kørt mod en rigtig Google-konto. Gælder pakke 16a–16c. Pakke 17 (visning af Google-kalender på godkendte paneler) er ikke omfattet.

## Klargøring

- Brug helst en særskilt Home Assistant-testinstallation og en godkendt Google-testkonto. Notér Tiny LiveBoard-commit, HA Core-version og browser. Gem et HA-øjebliksbillede, hvis du tester på en installation med eksisterende indhold.
- Opret en OAuth-klient af typen **Web application**, og registrér præcis den HTTPS-adresse, som Tiny LiveBoard bruger, inklusive `/api/tiny_liveboard/google/callback`. Aktivér Google Calendar API. Følg [Googles webservervejledning](https://developers.google.com/identity/protocols/oauth2/web-server) og [reglerne for målgruppe og testudløb](https://support.google.com/cloud/answer/15549945?hl=en).
- På testkontoen: læg en fiktiv aftale inden for 14 dage på den primære kalender, en efter dag 14 og én på en sekundær kalender. Brug ikke personlige kalenderdata eller kontoidentifikatorer i testnotater.
- Åbn **Studio → Skærme og profiler → Google-konto** som HA-administrator i en almindelig browser, ikke på panelets WebView. Hold den eksisterende vægvisning åben separat. Indtast oplysningerne i Studio, ikke i en chat eller GitHub. Undlad at gemme callbackens forespørgselsparametre i proxylog og testbilag.

## Accept

| Trin | Handling | Bestået når |
| --- | --- | --- |
| 1 · Udgangspunkt | Åbn Studio, vægvisning og almindelig HA-kalender uden tilknytning. | Alt fungerer uden Google; almindelig HA-bruger har ikke adgang til Google-opsætningen. |
| 2 · Identitet alene | Vælg **Forbered Google-login**. Åbn samtykket, godkend, og vælg derefter **Tjek kontostatus** i Studio. Bekræft kontoen. | Google viser kun identitet og mailadresse som formål. Kontoen bliver først tilknyttet efter Studio-bekræftelse. Ingen kalenderdata er læst. |
| 3 · Afvisning | Start separat kalenderadgang, men annullér hos Google. | Den allerede tilknyttede konto og den almindelige vægskærm fungerer uændret; preview er ikke aktiveret. |
| 4 · Læseadgang | Vælg **Godkend læseadgang til Google Kalender**, brug samme testkonto, bekræft i Studio og åbn **Se de næste 14 dage**. | Kun den primære aftale inden for perioden vises. Højst 20 aftaler; ingen skriveadgang, sekundære kalendere, Gmail eller Drev. Intet Google-preview på vægpanelet. |
| 5 · Genstart | Genindlæs browseren og genstart testinstallationen. Åbn kalenderpreview igen. | Tilknytningen og preview overlever, og HA-kalender samt Live Remote Studio virker stadig. |
| 6 · Tilbagekaldelse | Fjern appens Google-adgang i testkontoens officielle indstillinger. Gentag preview efter adgangstokenets udløb, hvis Google ikke afviser det straks. Brug **Godkend Google Kalender igen**, når Studio tilbyder det. | Ingen gamle kalenderdata vises som friske efter afvisning. Genforbindelse gennemføres med samme konto; en afvisning må ikke overlade konto eller adgang til en anden i HA. En almindelig serverfejl må ikke blive til et krav om nyt samtykke. |
| 7 · Frakobling | Vælg **Frakobl Google-konto** i Studio og genindlæs. | Konto og Google-preview er væk; HA-kalender, panel og Live Remote fungerer fortsat, uden ændring af HA-login. |

## Resultat og oprydning

Notér pr. trin: **bestået**, **fejl** eller **ikke kørt**, samt dato og en kort anonymiseret observation. Del ikke kalenderaftaler, Google-mailadresse, klienthemmelighed, tokens, cookies eller hele retur-URL'en. Slet kun de aftaler, du selv oprettede til testen, og frakobl testkontoen bagefter. En kørt lokal regression er ikke denne accept. Aktivér ikke pakke 17 på vægpanelet ud fra en ufuldstændig accept.
