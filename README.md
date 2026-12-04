# Tidy

Un'app per fare ordine nel telefono: **prima guarda cosa occupa spazio davvero**, poi ti
propone un piano di pulizia, e ti dà un posto cifrato dove spostare quello che vuoi tenere.

Il punto di partenza è un pulsante solo: **Analizza questo dispositivo**. Da lì arrivano
capacità, spazio occupato, RAM, batteria e app più pesanti — e i numeri dell'app sono
quelli veri, non quelli scelti a mano.

## Come si usa

| Sezione | Cosa fa |
| --- | --- |
| **Checkup** | Analizza il dispositivo e mostra un punteggio, cosa pesa di più, e consigli in ordine di resa |
| **Sweep** | Trasforma l'analisi in un piano: quanti GB liberi, cosa togliere prima, cosa dopo |
| **Vault** | Cassaforte locale cifrata (PBKDF2 310 000 iterazioni + AES-256-GCM) per foto, documenti e note |
| **Sync** | Cifra tutto in un file `.json` da portare su un altro dispositivo; il file è inutile senza password |
| **Guida** | I passaggi esatti, per iOS e Android, per cancellare cache e dati dal sistema |
| **App** | I file installabili, con checksum |

## Cosa è vero e cosa no

Tidy dichiara i suoi limiti invece di fingere:

- **Un browser non può cancellare file del telefono.** Nessuna pagina web può farlo, su
  nessun sistema. Gli interventi veri si fanno da Impostazioni, e la Guida ti dice quali.
- **Un browser non può leggere le passkey del sistema.** Il Vault cifra quello che ci metti
  tu, con una password che conosci solo tu.
- **iOS non espone lo spazio per-app né un elenco app.** Su iPhone/iPad l'app nativa legge
  lo spazio libero reale del volume, e nient'altro.
- Android nativo legge spazio interno, RAM, batteria, rete e app installate con la loro
  dimensione APK. Nient'altro: niente contatti, foto, messaggi.

## Struttura

```
src/                 UI React + TypeScript (Vite)
  lib/diagnostics.ts    motore dell'analisi
  lib/native.ts         bridge verso il guscio nativo
  lib/crypto.ts         PBKDF2 + AES-GCM
  views/                Checkup, Sweep, Vault, Sync, Guida, App
apps/android/        guscio Android nativo (WebView) + build.sh senza Gradle
apps/apple/          progetto Xcode (SwiftUI + WKWebView) per iPhone/iPad/Mac
apps/desktop/        app Electron per Windows/macOS
.github/workflows/   build automatiche: APK, IPA, installer desktop
public/downloads/    APK firmato già pronto
```

## Sviluppo

```sh
bun install
bun run dev      # http://localhost:5173
bun run build    # produce dist/
```

Il build web usa percorsi relativi (`base: "./"`), così lo stesso `dist/` funziona in
HTTP, dentro l'APK (`file://`) e dentro le app desktop e iOS.

## File installabili

| Dispositivo | File | Come |
| --- | --- | --- |
| Android | `public/downloads/tidy-android.apk` | Già compilato e firmato qui. Si installa direttamente |
| iPhone / iPad | `.ipa` | Serve una firma Apple legata al tuo ID: `apps/apple/README.md` |
| Windows | `Tidy Setup.exe` | `apps/desktop/README.md` (o il workflow desktop) |
| Mac | `Tidy.dmg` | idem |

Apple e Windows accettano solo app firmate con certificati legati a un account. Non è una
scelta stilistica: il sistema operativo rifiuta il file senza quella firma. I progetti in
`apps/` sono completi proprio perché tu possa produrre quei file con la tua firma, in
locale o con GitHub Actions.

## Web

La stessa UI gira anche come sito: è utile per provarla, e su Android il sito può installarsi
come PWA. Ma il file fisico è l'APK, non il sito.

## Licenza

Codice tuo: fai quello che vuoi. Le icone sono generate per il progetto.
