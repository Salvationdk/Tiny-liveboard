# Selvtest og fysisk accept (efter designrunden)

**I Studio → Indstillinger → Selvtest** kan du vælge målskærmen, køre en forbindelsesprøve, se tjeklisten og hente én JSON-rapport fra telefonen. En administratorkonto ser kun sit eget seneste resultat. Resultatet gemmes i Home Assistants hukommelse i op til 30 minutter og forsvinder ved genstart; hent rapporten før genstart og gem den næste prøve separat. Der samles ikke data uden en startet test. Der er ikke udført en fysisk godkendelse af dit panel.

Home Assistant sender et kortlivet engangssignal til den konkrete skærms eksisterende Remote Studio-forbindelse. Kun en frisk kvittering fra samme skærm og abonnement kan godkendes. En manglende eller for sen kvittering, forkert softwarebuild eller utilgængelig skærm er **Blokeret**, ikke Bestået. Tjekket ændrer ikke den viste tavle og åbner ikke kamera, logvisning eller andre enheder. Rapporten indeholder kun disse målinger, faste årsagskoder og tidsstempler. Ingen enheds- eller bruger-ID'er, adresser, personlige data eller automatisk upload.

Rapporten angiver separate buildmærker for serverkoden og den faktisk kørende testkode på telefon og målskærm. Det er ikke et fingeraftryk af samtlige frontendfiler. HACS-versionen er uændret; hold backend-/UI-buildmærker og cacheparameterne ensrettet, når selvtestkoden ændres eller udgives. Et manglende mål-buildmærke arves aldrig fra telefonen. HA's indbyggede diagnostikudtræk kan tilføjes i en senere pakke, hvis den særskilte rapport må kunne hentes, når Studio selv ikke starter.

Kameraprøven **Mål døgnarkiv** måler unionen af færdige optageintervaller og største hul **pr. kamera**. Den bruger validerede varighedsmarkører, ikke planlagt optagetid, og tæller ikke samme segment to gange. For Bestået skal to forskellige kameraarkiver hver dække mindst 23 t. 58 min. af det seneste døgn, uden et hul over 90 sek. Mangler arkiv eller måledata, står prøven som Blokeret; ved kortere målt dækning står den som Fejlet. Den viser fælles lagerforbrug og grænse, men udleder ikke årsagen til et hul fra de tal alene. Ingen optagelser ændres eller startes.

## Fra telefonen

1. Vælg den rigtige målskærm, og tryk **Test forbindelsen til målskærmen**. Et bestået resultat dokumenterer frisk kvittering og ens selvtest-build, ikke fysisk udseende.
2. Under **Fjernskift på valgt skærm**, tryk **Klargør fjernskiftprøve**. Skift derefter til en anden tavle fra det eksisterende Kontrolcenter inden tre minutter. Kun en kvittering for det konkrete skift fra samme skærm og adminsessionens mål kan godkende prøven. Intet skiftes af selve testen. Vend tilbage til Selvtest, og sæt den oprindelige tavle tilbage, når du er færdig. Manglende handling er Blokeret; afsendt skift uden kvittering er Fejlet.
3. Ved de to kameraer vælger du **Mål døgnarkiv**. Prøv først den fulde døgnmåling efter et døgns optagelse. Kontrollér synligt billede, lyd, afspilning og spoling separat på panelet.
4. Afprøv de resterende punkter. **Virker**, **Virker ikke** og **Kan ikke prøve** registreres som dine observationer med tidspunkt; integrationen kalder dem ikke automatiske målinger.
5. Tryk **Hent selvtestrapport**. Den samler målinger, fejlårsager, brugerobservationer og punkter, der ikke er testet. Gennemse rapporten, før den deles. Den sendes ikke automatisk.

Oversigten dækker APPC/Studio, tid og fjernstyring, HA og medier, kameraer, vejr/nyheder/kalender/priser, Google og 24/7-drift. Tre punkter har automatisk eller vejledt måling. Billedkvalitet, læsbarhed, fysisk betjening, faktisk Google-samtykke og genstart kræver fortsat afprøvning i dit miljø. Forbindelses- og fjernskiftprøverne beviser ikke, at alle de øvrige funktioner virker.

## Opstartslog før Studio åbner

Hvis v0.1.80 viser en opstartsfejl, og de øvrige Home Assistant-sider virker, åbn én gang `/tiny-liveboard-studio?debug=1` på samme Home Assistant-adresse. Hvis **Testlog** vises, brug **Hent testlog** eller **Vis log til kopiering**. Opstartsloggen er ikke den fysiske selvtestrapport. Hvis der ikke vises en logkontrol, notér den præcise fejltekst; gentagne genindlæsninger er ikke en test.

### Lokal regression med den historiske frontend

Hent én gang den offentlige v0.1.78-tag til et lokalt projekt-checkout: `git fetch --depth=1 origin tag v0.1.78`. Kør derefter browserprøven uden netværksopslag fra testen:

```sh
TLB_LEGACY_078=1 TLB_CHROMIUM=/sti/til/chromium TLB_PLAYWRIGHT=/sti/til/playwright-core \
  node --test tests/panel-bootstrap.test.mjs
```

Den udvidede prøve læser den fastlåste v0.1.78-commit lokalt med Git og serverer dens JavaScript på en separat teststi, så også de relative importer kommer fra den historiske version. Uden `TLB_LEGACY_078=1` køres kun kontrol af den aktuelle frontend og den simulerede fejlsti. Ingen af prøverne erstatter fysisk APPC/HA-test.
