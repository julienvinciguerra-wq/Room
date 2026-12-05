# iPhone e iPad — come si usa Tidy

Questa è la parte che varia di più, perché iOS è l'unica piattaforma che **non accetta**
un file preconfezionato da un'altra persona. Non è una scelta del progetto: è Apple che
verifica la firma contro il *tuo* account prima di installare qualcosa.

Ci sono due strade vere. La guida le distingue sempre.

| Strada | Costo | Risultato | Serve |
| --- | --- | --- | --- |
| **PWA** dal sito | 0 € | Icona nella schermata Home, funziona offline | Solo Safari |
| **`.ipa`** firmato da te | 0 € con Apple ID gratuito, 99 $/anno con Developer | App nativa, icona e dati propri | Un Mac con Xcode |

## Strada 1 — installare Tidy come app dal sito (nessun Mac)

Il sito è <https://julienvinciguerra-wq.github.io/Site-tidy/>. Su iPhone e iPad
l'installazione **parte solo da Safari**: se il link si apre dentro Instagram, Gmail o
un'altra app, non compare il menu giusto.

1. Apri **Safari** e vai su <https://julienvinciguerra-wq.github.io/Site-tidy/>.
2. Tocca **Condividi** (il quadrato con la freccia verso l'alto).
3. Scorri e tocca **Aggiungi alla schermata Home**.
4. Tocca **Aggiungi**.

L'icona compare tra le app e si apre a tutto schermo, senza barra degli indirizzi.
Funziona offline dopo la prima apertura.

**Cosa resta dentro Safari:** i dati (vault compreso) stanno nello spazio locale di
Safari. Se cancelli i dati dei siti, li perdi. Per questo il vault ha l'esportazione:
esporta un backup cifrato ogni volta che aggiungi qualcosa che non vuoi perdere.

**Cosa questa versione non può fare:** cancellare foto dalla libreria, leggere le
passkey di iCloud Keychain, svuotare la cache di altre app. Nessuna app può farlo senza
i permessi di sistema. Tidy mostra i tocchi esatti in *Impostazioni → Generali → Spazio
iPhone*, e non finge di aver cancellato nulla.

## Strada 2 — l'app nativa `.ipa` (serve un Mac)

`apps/apple/` contiene un progetto Xcode completo: SwiftUI + WKWebView, con l'interfaccia
web **dentro** il pacchetto, così funziona offline e legge lo spazio libero reale del
dispositivo.

### Con un Apple ID gratuito (0 €)

1. Su un Mac, installa **Xcode 15+**.
2. Nella cartella del progetto:
   ```sh
   bun install && bun run build
   ```
3. Apri `apps/apple/Tidy.xcodeproj`.
4. Seleziona il target **Tidy** → *Signing & Capabilities* → imposta **Team** sul tuo
   Apple ID. Se Xcode chiede un bundle identifier unico, cambialo (per esempio
   `com.tuonome.tidy`).
5. Collega iPhone o iPad col cavo, scegli il dispositivo come destinazione, premi **Run**.

L'app si installa e resta sul dispositivo, ma con un account gratuito **smette di
aprirsi dopo 7 giorni**: basta ricollegare il dispositivo e premere Run di nuovo per
rinnovarla.

### Con Apple Developer (99 $/anno)

Serve per un `.ipa` stabile, per TestFlight e per la firma annuale. Il progetto è già
pronto:

```sh
bun install && bun run build
cd apps/apple
TEAM_ID=ILTUOID10 ./build.sh
```

Opzioni utili:

```sh
BUNDLE_ID=com.tuonome.tidy ./build.sh     # se com.tidy.app è già usato
METHOD=development ./build.sh             # predefinito: installazione su dispositivo
```

Il file esce in `apps/apple/build/ipa/Tidy.ipa`. Non viene firmato "da me": `build.sh`
usa il tuo team e il tuo profilo di provisioning, con `-allowProvisioningUpdates`.

### Installare l'`.ipa` sul dispositivo

1. Collega iPhone o iPad al Mac col cavo.
2. Apri **Finder** e seleziona il dispositivo nella barra laterale.
3. Trascina `Tidy.ipa` nella finestra del dispositivo.
4. Al primo avvio, se iOS chiede di fidarti dello sviluppatore:
   *Impostazioni → Generali → VPN e gestione dispositivo → il tuo Apple ID → Fidati*.

Su iPad il trascinamento funziona allo stesso modo; in alternativa si usa Apple
Configurator o Xcode → *Window → Devices and Simulators*.

## Perché non c'è un `.ipa` già pronto da scaricare

Un `.ipa` firmato da un altro account viene **rifiutato** dal dispositivo: la firma non
corrisponde al team che possiede l'ID. Pubblicarne uno "pronto" sarebbe pubblicare un
file che non si installa. Il workflow di GitHub compila e archivia un `.ipa` solo se i
secret Apple sono configurati; altrimenti salta il passo, e lo dice.

## Riepilogo

| Vuoi | Fai questo | Tempo |
| --- | --- | --- |
| Provare subito su iPhone/iPad | Safari → Condividi → Aggiungi alla schermata Home | 1 minuto |
| App nativa sul tuo dispositivo | Xcode + Apple ID gratuito, Run | 10 minuti, si rinnova ogni 7 giorni |
| `.ipa` stabile, TestFlight | Apple Developer + `TEAM_ID=... ./build.sh` | 30 minuti |
