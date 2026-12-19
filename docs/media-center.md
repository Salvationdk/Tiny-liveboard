# Mediecenter i Tiny LiveBoard

På panelet vælger du **♫ Medier** i værktøjslinjen øverst til højre. På en smal skærm vises kun **♫**. I **Studio → Layout** ligger knappen ved siden af **Afprøv kort**. På telefonen skal du først vælge **Forhåndsvisning**, hvis du står i indstillingerne. Kioskvisninger med skjult værktøjslinje får ingen ekstra genvej.

Mediecentret åbner i fuldskærm oven på din aktuelle visning. **← Tilbage** eller **Escape** lukker det og giver fokus tilbage til knappen. Panelet og et eventuelt Studio-udkast bliver liggende. Åbning og lukning starter ingen afspilning og gemmer ingen ændringer. Medieknapperne styrer de faktiske enheder, også når du åbner fra Studio. Annullering af et layout fortryder ikke mediehandlinger.

## Brug af enheder

1. Vælg en afspiller. Listen viser Home Assistants `media_player`-entiteter for den aktuelle bruger. Ved første åbning vælges den første tilgængelige enhed efter navn.
2. Se status, titel og kunstner, hvis afspilleren leverer dem. Coveret hentes kun fra en lokal HA-sti. Ved manglende eller utilgængeligt billede står der **Intet cover**.
3. Brug **Afspil** eller **Pause**, når knappen er tilgængelig. Brug skyderen til et bestemt lydniveau eller **−** og **+** på enheder med lydstyrketrin. Skyderen kræver et kendt niveau.
4. Vælg en kilde og tryk **Vælg kilde**. Den viste aktive kilde ændrer sig, når HA melder skiftet tilbage.

Et tv, en højttaler eller en Jellyfin-afspiller kræver en eksisterende HA-integration, som leverer den relevante entitet. Der oprettes ingen konto eller direkte forbindelse til medieserveren. Eksisterende Lovelace-mediekort og vægpanelets enhedsbetjening er uændrede.

| Hvis du ser | Forklaring og næste skridt |
|---|---|
| Ingen tilgængelige medieafspillere | Kontrollér, om skærmbrugeren kan se en `media_player` i HA. |
| Offline, ukendt status, slukket eller standby | Betjening og gamle medieoplysninger skjules. Kontrollér enheden i HA. |
| Kun status | Afspilleren annoncerer ingen af de handlinger, som centret kan bruge i den aktuelle tilstand. |
| Handlingen kunne ikke udføres | Kontrollér skærmbrugerens adgang og forbindelsen til HA. Kommandoen genafsendes ikke automatisk. |

HA afgør rettighederne ved hvert tjenestekald. Afspilleren kontrolleres igen lokalt før afsendelse. En kvittering for afsendelse er ikke en bekræftelse på afspilning. Faktisk status kommer fra HA. Ved skift af bruger eller administratorrolle lukker mediecentret. Mister du administratoradgang, lukkes også Studio med det ugemte udkast.

## Afprøvning

De lokale prøver bruger simulerede afspillere og HA-svar. Sæt `TLB_CHROMIUM` til en lokal Chromium-fil og eventuelt `TLB_PLAYWRIGHT` til Playwright Core. Kør fra projektets rod.

```sh
node --test tests/media-center.test.mjs tests/media-center-browser.test.mjs
python scripts/test-local.py
python scripts/check_local.py
```

Inden fysisk godkendelse skal du med den tiltænkte skærmbruger afprøve et rigtigt tv eller en højttaler, kontrollere lydstyrken ved lavt niveau og sammenligne kilde og status med HA. Prøv også tab af forbindelse, afvist handling og genåbning på APPC med Android 9 og WebView 96. Kontrollér, at ingen kommando afspilles efter genforbindelse. De lokale Chromium-prøver dækker ikke disse fysiske forhold.


### Tilføj en afspiller som kort
I **Studio → Layout → Forhåndsvisning → Mediecenter**, vælg en tilgængelig afspiller og tryk **Tilføj afspiller som kort i udkast**. Et almindeligt Home Assistant-mediekort tilføjes og vælges i layoutet. Brug lagstyring og **Fortryd** som for andre kort. Ingen afspilning eller gemning sker automatisk. Tilføjelse er slået fra under Live Remote, efter tab af adgang/forbindelse og når layoutet allerede har 22 elementer.
