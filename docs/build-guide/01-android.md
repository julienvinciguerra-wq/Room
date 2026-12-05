# Android — il file `.apk`

L'APK di Tidy è un guscio WebView: apre `dist/index.html` da dentro l'app e in più
espone i dati reali del telefono (spazio, RAM, batteria, app installate) tramite il
ponte `window.TidyNative`.

Si compila **senza Gradle**, con gli strumenti dell'SDK chiamati direttamente. Meno
cose da scaricare, e il risultato è riproducibile.

## Cosa serve

- **JDK 17** (Temurin va bene): <https://adoptium.net>
- **Android SDK** con:
  - `platforms;android-34`
  - `build-tools;34.0.0`

  Il modo più semplice è Android Studio → SDK Manager. In alternativa
  `sdkmanager "platforms;android-34" "build-tools;34.0.0"`.
- **Bun**: <https://bun.sh>
- Su Windows serve anche **Git per Windows**, perché lo script è in bash.

Le variabili d'ambiente devono puntare agli strumenti:

```powershell
$env:JAVA_HOME   = "C:\percorso\jdk-17"
$env:ANDROID_HOME = "C:\percorso\Android\Sdk"
```

## Il comando

### Windows

```powershell
powershell -File scripts/build-android.ps1
```

Lo script fa tutto: build web, APK, copia in `public/downloads/tidy-android.apk`,
scrive il `.sha256` e verifica che i due coincidano.

### macOS / Linux

```sh
bun run build
cd apps/android
./build.sh
```

Il file esce in `apps/android/build/tidy.apk`. Per pubblicarlo col nome stabile:

```sh
cp apps/android/build/tidy.apk public/downloads/tidy-android.apk
sha256sum public/downloads/tidy-android.apk | cut -d' ' -f1 \
  > public/downloads/tidy-android.apk.sha256
node scripts/check-apk.mjs
```

`check-apk.mjs` esce con errore se APK e checksum non combaciano. È già dentro
`bun run build`, quindi un hash sbagliato blocca il build.

## La chiave di firma: non rigenerarla mai

L'APK è firmato con `apps/android/keystore/tidy.jks`. Quel file **non è nel
repository** (è in `.gitignore`) e non deve mai essere rigenerato: Android installa un
aggiornamento solo sopra un'app firmata con la **stessa** chiave. Se la chiave cambia,
l'utente deve disinstallare e perdere i dati del vault.

Lo script tiene il keystore fuori da `build/` proprio perché `build.sh` fa `rm -rf
build`: se stesse lì dentro, ogni build ruoterebbe la chiave.

Password e alias hanno valori predefiniti (`tidykeystore`, `tidy`) e si possono
sovrascrivere:

```sh
KEYSTORE=keystore/tidy.jks \
KEYSTORE_PASSWORD=... \
KEY_ALIAS=tidy \
./build.sh
```

Se il keystore non c'è, `build.sh` ne genera uno nuovo. Va bene per una prova, **non**
per un aggiornamento: in quel caso l'APK pubblicato sarebbe un'app diversa per Android.

## Come si installa sul telefono

1. Copia `tidy-android.apk` sul telefono (cavo, Drive, Telegram a te stesso).
2. Aprilo dal gestore file.
3. Alla richiesta, consenti *Installa app sconosciute* per il browser o per File.
4. Conferma.

Non passa dal Play Store, quindi non si aggiorna da sola: per aggiornare installa la
nuova versione **sopra** la precedente, senza disinstallare.

Verifica del file, prima di installarlo:

```sh
sha256sum tidy-android.apk
```

Il valore deve essere identico al contenuto di `tidy-android.apk.sha256`.

## Limiti, detti chiaramente

- Firma **autofirmata**: Play Protect può mostrare un avviso la prima volta.
  È normale per un APK fuori dal Play Store.
- Non è pubblicabile sul Play Store così com'è: servirebbe una chiave gestita da
  Google Play App Signing e una traccia di test.
- L'app **legge** i dati del dispositivo. Non cancella file di sistema al posto tuo:
  i passaggi per liberare spazio sono nella sezione *Guida*, con i tocchi esatti.
