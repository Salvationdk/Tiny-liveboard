# Infotavle, nattilstand og digital billedramme

## Indret tavlen

Åbn **Studio → Layout → Layoutskabeloner** og vælg liggende eller stående format. Du kan vælge Kamera og kalender, Dagens overblik, Kalender i fokus, Vejr i fokus eller Digital billedramme. **Anvend i udkast** erstatter placeringer og kort i udkastet. Du kan flytte, kopiere, fortryde og redigere kortene inden du gemmer.

Kameraskabelonen viser kun opsatte, synlige kameraer. Den automatiske tilpasning holder plads fri til nyhedsbjælken og til kort under kamerastakken. Den ændrer ikke det gemte layout. Fuldskærmsknappen udvider et kort. Tryk på returknappen for at gå tilbage.

## Billedramme uden Google

1. Vælg **Digital billedramme** for at fylde hele tavlen. For at bevare de øvrige kort kan du i stedet tilføje **Billede eller billedramme** som widget.
2. Vælg kortets **Indhold** og indsæt én eksisterende billedsti pr. linje, f.eks. `/local/ferie/strand.jpg` og `/local/ferie/havn.png`. Brug kun billeder, som må være tilgængelige via disse adresser. Funktionen ændrer ingen filrettigheder og uploader ingen billeder.
3. Vælg om hele billedet skal vises eller feltet skal fyldes. Indstil skiftet til 5–300 sekunder. Standard er 30 sekunder. Gem tavlen.

Listen har plads til 40 stier og højst 2048 tegn i alt. JPEG, PNG, GIF, WebP og AVIF accepteres, hvis browseren kan vise dem. Undgå links, parametre og procentkodning. Tomme linjer og dubletter springes over. En udfyldt liste erstatter enkeltbilledet. Ryd listen for at bruge feltet Billedadresse igen.

Brug pilene og pauseknappen ved flere billeder. Billedskift følger tavlens synlige opdateringer. En defekt fil springes over i den valgte retning. Hvis ingen billeder kan indlæses, vises en fejl, og automatisk afspilning prøver igen efter mindst ét minut.

## Nattilstand

Gå til **Skærme og profiler → Skærmens drift**. Vælg start, slut og lysstyrke fra 20 til 100 %. Tiderne følger Home Assistants tidszone. Dæmpning gælder fra og med start til lige før slut, også over midnat. Ens tidspunkter eller 100 % slår dæmpningen fra. Standard er 22.00–07.00 og 100 %. Det er tavlens visning, der dæmpes. Panelets egen baggrundsbelysning styres fortsat af enheden.

## Fysisk accept

På APPC-15DSKP med Android 9 og WebView 96 mangler kontrol med to aktive kameraer, rullende nyheder, egne lokale fotos, tryk, læsbarhed i mørke samt tilbagevenden efter dvale. De automatiske browserprøver anvender simulerede HA-svar og lokale testbilleder.
