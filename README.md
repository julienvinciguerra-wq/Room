<p align="center">
  <img src="public/icons/icon-192.png" width="96" height="96" alt="Tidy" />
</p>

<h1 align="center">Tidy</h1>

<p align="center">
  <strong>Capisci perché il telefono è lento, e libera spazio davvero.</strong><br />
  Analisi del dispositivo, cause in ordine di peso, grafico dello spazio, rimedi passo per passo.
</p>

<p align="center">
  <a href="https://github.com/julienvinciguerra-wq/Room/releases/latest"><img alt="Ultima release" src="https://img.shields.io/github/v/release/julienvinciguerra-wq/Room?label=release&color=e2502a" /></a>
  <img alt="Android 8+" src="https://img.shields.io/badge/Android-8%2B-14453f" />
  <img alt="Windows" src="https://img.shields.io/badge/Windows-10%2F11-14453f" />
  <img alt="macOS" src="https://img.shields.io/badge/macOS-11%2B-14453f" />
  <img alt="iOS" src="https://img.shields.io/badge/iOS%2FiPadOS-16%2B-14453f" />
</p>

---

## Cos'è

Tidy apre su **una sola cosa**: un pulsante. Finché non premi *Analizza questo dispositivo*,
tutto il resto è sfocato e inaccessibile. È voluto: i numeri non si scelgono a mano, si leggono.

Dopo la lettura ottieni:

- **le cause**, ordinate per quanto pesano sul rallentamento;
- **il grafico dello spazio**, con GB occupati, liberi e recuperabili;
- **i rimedi**, dal più efficace al più semplice, con i tocchi esatti nelle Impostazioni;
- **un vault cifrato** per le cose che non puoi perdere, esportabile come file.

## Su cosa si basa

Tidy non indovina e non inventa. Ogni numero ha una fonte dichiarata:

| Dato | Da dove viene | Se non è disponibile |
| --- | --- | --- |
| Spazio interno, RAM, batteria, rete, app installate | API Android native, tramite il guscio WebView dell'app | Su iOS e nel browser resta nascosto |
| Quota di archiviazione dell'app | `navigator.storage.estimate()`, valore reale concesso dal browser | Il grafico non viene disegnato |
| Modello, sistema, browser, schermo | User agent e API standard del browser | — |
| Cause del rallentamento | Pesi per categoria di dispositivo, non una misura di CPU | Sono etichette "stima", non diagnosi |
| Spazio recuperabile | Somma delle pulizie che scegli nel piano | Mostrato come stima |

Le percentuali delle cause sono **pesi tipici** per quella classe di dispositivo: servono a
mettere in ordine le pulizie, non a diagnosticare un guasto hardware. Se un dato non è
leggibile, Tidy lo dice e lascia il grafico vuoto invece di riempirlo con numeri finti.

**Cosa nessuna app può fare:** un sito non può cancellare i file del telefono né leggere le
passkey di sistema. Tidy ti dà il vault cifrato e i passaggi esatti per agire nelle
Impostazioni; non finge di aver cancellato qualcosa.

## Installazione

### Android — il file è pronto

Scarica **`tidy-android.apk`** dall'[ultima release](../../releases/latest) o dalla sezione
*App* dentro Tidy. Aprilo sul telefono e consenti *Installa app sconosciute* per il browser o
per File. Non passa dal Play Store, quindi non si aggiorna da sola: per aggiornare, installa
la nuova versione sopra la precedente.

Verifica del file: accanto all'APK c'è `tidy-android.apk.sha256`. Confrontalo con
`sha256sum tidy-android.apk`.

### Windows — installer `.exe`

Scarica **`Tidy-Setup-2.0.2.exe`** (o la versione più recente) dalla release ed eseguilo. Senza un certificato di
code-signing Windows mostrerà *"Windows ha protetto il PC"*: scegli **Ulteriori informazioni →
Esegui comunque**. L'app parte installata, offline, senza barra del browser.

### macOS — `.dmg`

Scarica il **`.dmg`**, aprilo e trascina Tidy in Applicazioni. Al primo avvio fai clic destro
sull'icona → **Apri** (macOS blocca le app non notarizzate). Su Apple silicon funziona
nativamente.

### iPhone e iPad — serve la tua firma Apple

Qui non c'è un file già pronto, e non è pigrizia: iOS installa **solo** app firmate con un
certificato legato al tuo account Apple. Un `.ipa` compilato da altri verrebbe rifiutato.

Due strade, entrambe con il progetto in [`apps/apple`](apps/apple):

- **Apple ID gratuito + Xcode** — apri `apps/apple/Tidy.xcodeproj`, scegli il tuo Team, premi
  Run con l'iPad collegato. L'app resta 7 giorni, poi si reinstalla.
- **Apple Developer (99 $/anno)** — `TEAM_ID=ILTUOID ./build.sh` produce un `.ipa` stabile,
  installabile anche con TestFlight.

### Nel browser, se vuoi solo provarla

Apri il sito e usa *Aggiungi alla schermata Home* (Safari) o *Installa app* (Chrome/Edge).
È la stessa interfaccia, ma resta dentro il browser del sistema: non è il file nativo.

## Produrre i file installabili

Tutti i file si generano da questo repository. Qui sotto il comando esatto per ciascuno, e
cosa serve.

> **Guida passo per passo, anche per iPhone e iPad:**
> [`docs/build-guide/LEGGIMI.md`](docs/build-guide/LEGGIMI.md). Contiene i comandi per
> sistema operativo, i nomi reali dei file prodotti, i digest SHA-256 e cosa fare quando
> una firma manca.

### Android — `.apk` (funziona già qui, nessun certificato richiesto)

```sh
bun run build                        # produce dist/
cd apps/android && ./build.sh        # produce build/tidy.apk, firmato
```

Serve JDK 17 e gli Android SDK (`platforms/android-34`, `build-tools/34.0.0`). Lo script usa
`aapt2`, `javac`, `d8`, `zipalign` e `apksigner`: nessun Gradle, nessun download a sorpresa.
La chiave sta in `apps/android/keystore/tidy.jks` e non va mai committata: se cambia, Android
rifiuta l'aggiornamento sopra l'app già installata.

### Windows — `.exe`

Su Windows, oppure su Linux/macOS incrociando le dita (meglio usare Windows o la CI):

```sh
bun install && bun run build
cd apps/desktop && bun install && bun run dist:win
```

Esce `apps/desktop/release/Tidy Setup 2.0.2.exe`, un installer NSIS con l'app dentro. Per
togliere l'avviso SmartScreen serve un certificato di code-signing (200–400 €/anno), da
impostare in `CSC_LINK` e `CSC_KEY_PASSWORD` prima del comando.

### macOS — `.dmg`

Su un Mac:

```sh
bun install && bun run build
cd apps/desktop && bun install && bun run dist:mac
```

Escono due `.dmg`, uno per Intel (`x64`) e uno per Apple silicon (`arm64`): così nessuno apre
un pacchetto per l'architettura sbagliata. Senza certificato Apple si apre con tasto destro →
*Apri*. Per una distribuzione pulita servono `CSC_LINK`, `CSC_KEY_PASSWORD` e la notarizzazione
(`APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`).

### iPhone e iPad — `.ipa`

Serve un Mac con Xcode 15+ e **il tuo** certificato Apple: iOS non installa app firmate da
altri. Con il progetto già pronto:

```sh
bun install && bun run build
cd apps/apple
TEAM_ID=ILTUOID10 ./build.sh          # aggiungi BUNDLE_ID=com.tuonome.tidy se serve
```

Esce `apps/apple/build/ipa/Tidy.ipa`, che installi trascinandolo sul dispositivo in Finder.
Con un Apple ID gratuito la firma dura 7 giorni; con l'account Developer (99 $/anno) dura un
anno e puoi usare TestFlight.

### Tutti insieme — GitHub Actions

Il workflow **Release** fa tutto su macchine GitHub: si avvia con un tag (`git tag -a v2.0.2
&& git push origin v2.0.2`) e pubblica una release con APK, `.exe`, `.dmg` e, se i secret
Apple ci sono, anche l'`.ipa`. Senza certificati i file escono non firmati: l'APK funziona
comunque, `.exe` e `.dmg` mostrano un avviso al primo avvio, l'`.ipa` viene saltato.

### Tabella riassuntiva

| File | Comando | Serve | Senza certificato |
| --- | --- | --- | --- |
| `tidy-android.apk` | `cd apps/android && ./build.sh` | JDK 17 + Android SDK | funziona (autofirmato) |
| `Tidy Setup *.exe` | `cd apps/desktop && bun run dist:win` | Windows (o CI) | si installa, avviso SmartScreen |
| `Tidy-*.dmg` | `cd apps/desktop && bun run dist:mac` | macOS (o CI) | tasto destro → Apri |
| `Tidy.ipa` | `cd apps/apple && TEAM_ID=... ./build.sh` | macOS + Xcode + Apple ID | **non installabile** |

## Come è fatto

```
src/                 interfaccia React + TypeScript (Vite)
  lib/diagnostics.ts    motore dell'analisi
  lib/native.ts         ponte verso il guscio nativo
  lib/crypto.ts         PBKDF2 310k + AES-256-GCM
  views/                Gate, Report, Sweep, Vault, Sync, Guide, Apps
apps/android/        guscio Android (WebView) + build.sh senza Gradle
apps/apple/          progetto Xcode (SwiftUI + WKWebView)
apps/desktop/        app Electron per Windows e macOS
.github/workflows/   build automatiche e release
public/downloads/    APK firmato
scripts/             icone, controllo checksum, pubblicazione
```

## Sviluppo

```sh
bun install
bun run dev      # http://localhost:5173
bun run build    # produce dist/ e verifica il checksum dell'APK
```

Il build usa percorsi relativi (`base: "./"`), così lo stesso `dist/` funziona in HTTP,
dentro l'APK (`file://`), in Electron e nell'app iOS.

Per le icone: `node scripts/make-icons.mjs` rigenera tutti i PNG dal logo SVG.

## Release

Un tag `v*` fa partire il workflow **Release**, che compila Android, Windows, macOS e (se i
secret Apple esistono) l'`.ipa`, e pubblica tutto in un'unica release:

```sh
git tag -a v2.0.2 -m "Tidy 2.0.2"
git push origin v2.0.2
```

Se il secret `ANDROID_KEYSTORE_BASE64` non c'è, il workflow pubblica l'APK **già committato**
in `public/downloads/`, non quello appena compilato: una firma nuova renderebbe impossibile
installare l'aggiornamento sopra Tidy già presente sul telefono. Con il secret, invece,
compila e pubblica un APK firmato con la stessa chiave.

Secret opzionali, per firmare i file:

| Secret | Serve per |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` + `ANDROID_KEYSTORE_PASSWORD` | aggiornamenti APK con la stessa firma |
| `WINDOWS_CSC_LINK` + `WINDOWS_CSC_KEY_PASSWORD` | togliere l'avviso SmartScreen |
| `MACOS_CSC_LINK` + `MACOS_CSC_KEY_PASSWORD` | firmare e notarizzare il `.dmg` |
| `APPLE_TEAM_ID`, `BUILD_CERTIFICATE_BASE64`, `P12_PASSWORD`, `PROVISIONING_PROFILE_BASE64`, `KEYCHAIN_PASSWORD`, `APPLE_BUNDLE_ID` | produrre l'`.ipa` |

## Pubblicare il codice

```sh
./scripts/push-github.sh git@github.com:TUO-UTENTE/tidy.git
```

Lo script rifiuta un ramo diverso da `main`, rifiuta modifiche non committate, verifica la
build, integra l'eventuale storia già presente sul remoto (senza `--force`) e pubblica
`main` e i tag. Non chiede né salva token: usa l'autenticazione che hai già.

## Licenza

Codice tuo: fai quello che vuoi. Le icone sono generate per il progetto.
