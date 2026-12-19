# Fælles skærmskift · fysisk accept

Status: 0.1.73 er lokalt testet med Studio og simuleret Home Assistant. Trinene nedenfor er ikke kørt på den fysiske APPC eller en rigtig HA-installation.

1. Brug en separat HA-testinstallation eller et aftalt testvindue. Åbn to registrerede skærme med hver sin almindelige indstilling og Studio fra en tredje enhed med aktiv admin. Gem to tydeligt forskellige testboards, som begge skærme må åbne.
2. I **Studio → Skærme og profiler → Kontrolcenter → Skærmgrupper**: gem en gruppe med testskærmene. Begge skal forblive på deres aktuelle board. Under **Skift skærmgruppe**, vælg gruppen og det andet board. **Forhåndskontrollér** må ikke skifte nogen skærm. Klik derefter **Skift gruppens LiveBoard** én gang. Bekræft, at hver synlig kvittering først kommer efter den pågældende skærm har vist det rigtige board.
3. Gentag med én offline, uden adgang eller optaget i Live Remote. Den berørte skærm skal få en begrundelse, og den anden skal kunne skifte. Genforbind den afviste skærm og kontrollér, at den ikke afspiller det gamle skift. Luk Studio midt i endnu en test: åbn igen og kontrollér, at gamle kvitteringer ikke vises i det nye vindue. Et skift, der allerede er sendt, kan ikke trækkes tilbage ved lukning.
4. Redigér gruppen fra en anden admin-session efter forhåndskontrollen. Skiftet må ikke sendes på den forældede revision, og Studio skal bede om et frisk gruppevalg. Kontrollér efterfølgende, at enkelt-skærmskift, Live Remote-redigering og APPC-start til panelet er uændret, og at intet layout er blevet gemt ved et gruppeskift.

Notér HA-version, enhedernes WebView-version, hvilke trin der faktisk blev kørt, og resultatet pr. skærm. En lokal browsertest erstatter ikke disse kontroller. Ved fejl behold konfiguration og gruppelager, og brug testinstallationens aftalte tilbagevej; ingen HACS-release kræves for at godkende testen.
