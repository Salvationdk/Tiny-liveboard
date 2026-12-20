# Skift en gruppe LiveBoards fra Home Assistant

Gruppeskift fra Studio virker som før. I Home Assistant findes også handlinger til at planlægge, sende og læse kvittering for gruppeskift. Brug [Udviklerværktøjer → Handlinger](https://www.home-assistant.io/docs/tools/dev-tools/) som aktiv administrator. Alle Tiny LiveBoard-handlinger her returnerer et svar; i YAML anvendes Home Assistants [response_variable](https://www.home-assistant.io/docs/automation/action/).

## Manuelt i Home Assistant

1. Opret først gruppen i Studio → Skærme og profiler → Kontrolcenter. Kør **tiny_liveboard.list_group_targets** for gruppe-ID, revision og LiveBoard-ID.
2. Kør **tiny_liveboard.plan_group_switch** med `group_id` og `board_id`. Kontrollér listen. Handlingen sender ikke noget.
3. Kør **tiny_liveboard.switch_group** med de samme ID'er, `revision` og hele `expected_profiles` fra den forhåndsvisning, du har godkendt. `requested` betyder sendt til den konkrete skærm, ikke færdigt skift. Kør **tiny_liveboard.switch_status** som samme administrator med skærmens `request_id`. Kun skærmens kvittering giver `applied`.

## Automatisk på et klokkeslæt eller en HA-hændelse

Home Assistant giver normalt ikke automationskørsler et bruger-ID ([kontekst i HA](https://www.home-assistant.io/docs/automation/trigger-data/)). Derfor accepterer den manuelle handling ikke en automatisering uden brugeridentitet. Giv i stedet netop den ønskede gruppe og det ønskede LiveBoard en separat tilladelse. Som aktiv administrator:

1. Kør **tiny_liveboard.authorize_group_automation** med nøjagtig `group_id`, `board_id` og `revision` fra den aktuelle forhåndsvisning. Svaret indeholder et `grant_id` og en hemmelig nøgle. Nøglen vises kun ved oprettelse.
2. Gem nøglen lokalt i Home Assistants [secrets.yaml](https://www.home-assistant.io/docs/configuration/secrets/) som `tiny_liveboard_aften`. `!secret` holder nøglen ude af den delbare YAML, men er ikke kryptering. Del heller ikke en kørselssporing, log eller et skærmbillede, der kan indeholde nøglen. Undgå at gemme kørselsspor for denne automatisering. Repositoryet må aldrig indeholde en rigtig nøgle.
3. Tilføj eksempelvis denne automatisering i en lokal HA-YAML-fil, som understøtter `!secret`:

```yaml
alias: Tiny LiveBoard - aften på valgte skærme
mode: single
trace:
  stored_traces: 0
triggers:
  - trigger: time
    at: "20:00:00"
actions:
  - action: tiny_liveboard.run_group_automation
    data:
      credential: !secret tiny_liveboard_aften
    response_variable: liveboard_result
```

Den automatiske handling tager ikke et nyt gruppe- eller board-ID. Nøglen kan kun bruges til den godkendte kombination. Ændringer i skærmgruppernes revision eller ejerens administratorstatus stopper nye kørsler. Offline, redigerende og utilgængelige skærme springes over, uden at de andre står i kø. Resultatet aflæses pr. skærm: `applied`, `blocked`, `timeout` eller `unconfirmed`. Intet gammelt skift sendes igen efter afbrydelse. Funktionen viser eller ændrer ikke selve optagelserne, skærmrollerne eller den faste skærmtildeling.

Kør **tiny_liveboard.list_group_automations** for at finde dit `grant_id` uden nøgle, og **tiny_liveboard.revoke_group_automation** for at stoppe fremtidige kørsler. En anmodning, der allerede er sendt, kan ikke trækkes tilbage. Fjern nøglen fra `secrets.yaml`, når den ikke længere bruges.

## Fysisk accept, ikke kørt

Brug en godkendt testinstallation med to aktuelle skærme og en særskilt testgruppe. Kontrollér begge skærme ved manuel kørsel, tidsudløst automation, én offline skærm, aktiv Live Remote og tabt forbindelse. Ændr grupperevisionen og tilbagekald nøglen; begge skal stoppe nye kørsler. Verificér, at den gamle nøgle ikke kan bruges efter tilbagekaldelse eller genstart. Kontrollér APPC med Android 9/WebView 96. Notér status pr. skærm uden at dele nøglen. Se også [den samlede testmatrix](../tests/haswitch-acceptance.md).
