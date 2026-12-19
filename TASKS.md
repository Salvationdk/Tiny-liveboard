# Tiny LiveBoard · opgaver

GitHub er fælles arbejdsgrundlag. Læs main, hovedplan, udviklingsstatus og beslutninger før ændringer. Opdatér status og næste afgrænsede opgave i samme commit. Kør lokale kontroller; eskalér kun ved en konkret blokering. Ingen parallelle skrivninger til main og aldrig force-push.

## Næste pakke: 02, identiteter og migration

- [ ] Kortlæg eksisterende `profiles`, `screens`, `schedules`, device registry og Live Remote-patches med en lille ældre fixture.
- [ ] Beskriv kompatibilitetskontrakten: gamle links og profiler, eksisterende lagring og remote revision-konflikt.
- [ ] Indfør normaliseret, idempotent læsemodel for skærm, board og visningsprofil. Ingen skift af lagret dataformat før test af opgradering og fallback.
- [ ] Verificér at to skærme kan pege på samme board, omdøbning ikke bryder referencer, og ufuldstændig konfiguration bevarer gammel visning.
- [ ] Afklar derefter mindste UI-ændring til at vælge board uden at opdele Live Remote Studio.

## Verifikation der kræver installation

- [ ] På fysisk APPC: genstart, aktiv adresselås, direktelink til Studio, fjernredigér fra telefon, gem, annullér og genforbind.
- [ ] Kontrollér to rigtige streams, kamerafokus, billed-i-billed, arkiv og faktisk døgnforbrug.
- [ ] Kontrollér senere Google OAuth med separat testkonto og de valgte tjenester. Skal ikke blokere pakke 02–15.

Alle øvrige 18-pakkekrav og rækkefølge: [MASTER_PLAN.md](MASTER_PLAN.md).
