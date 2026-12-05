# Tutti i file in una volta — GitHub Actions

Il workflow `.github/workflows/release.yml` costruisce Android, Windows e macOS (e
l'`.ipa`, se ci sono i secret Apple) su macchine GitHub, e li allega a un'unica release.

Si avvia in due modi.

## Con un tag

```sh
git tag -a v2.0.3 -m "Tidy 2.0.3"
git push origin v2.0.3
```

Il workflow parte da solo. Il tag deve iniziare con `v`.

## A mano, dall'interfaccia

*Actions* → **Release** → *Run workflow*, indicando il tag da pubblicare (per esempio
`v2.0.2`). Utile per rigenerare i file di una release esistente senza creare un tag
nuovo.

Da terminale, con l'autenticazione già presente:

```sh
node scripts/dispatch-release.mjs v2.0.2
```

Lo script legge il token dal credential helper di git e non lo scrive in nessun file.

## Cosa fa ogni job

| Job | Runner | Produce |
| --- | --- | --- |
| `android` | `ubuntu-latest` | `tidy-android.apk` + `.sha256` |
| `windows` | `windows-latest` | `tidy-windows.exe` |
| `macos` | `macos-15-intel` | `tidy-macos-arm64.dmg`, `tidy-macos-x64.dmg` |
| `ipa` | `macos-15-intel` | `Tidy.ipa` **solo** con i secret Apple |
| `publish` | `ubuntu-latest` | crea la release e allega tutto |

Il job `publish` parte anche se una piattaforma fallisce (`if: always()`), ma solo se
`android` è andato a buon fine: l'APK è il file principale.

## Tre trappole già incontrate (e risolte)

1. **`secrets.*` non si può usare in `if:`.** GitHub rifiuta l'intero workflow alla
   validazione, con zero job eseguiti. I secret vanno esposti in `env` e testati da lì,
   oppure passati tramite `steps.<id>.outputs`.
2. **`macos-14` è stato ritirato** il 2 novembre 2026, e `macos-15` è un'immagine
   **arm64** il cui pool è spesso saturo: i job restano in coda e vengono annullati dopo
   15 minuti con *"The job was not acquired by Runner of type hosted"*, senza eseguire
   nemmeno uno step. `macos-15-intel` usa un pool separato (x64) e produce comunque
   entrambi i `.dmg`.
3. **Un secret assente è una stringa vuota.** `electron-builder` legge `CSC_LINK=""`
   come "certificato fornito", prova a importarlo e fallisce con
   `apps/desktop not a file`. Il workflow annulla le variabili vuote prima di compilare.

## I secret, e cosa succede senza

Nessun secret è obbligatorio: senza, la release esce comunque con i file non firmati.

| Secret | Serve per | Senza |
| --- | --- | --- |
| `ANDROID_KEYSTORE_BASE64` + `ANDROID_KEYSTORE_PASSWORD` | firmare l'APK in CI con la chiave del progetto | viene pubblicato l'APK già committato in `public/downloads/`, con la firma giusta |
| `WINDOWS_CSC_LINK` + `WINDOWS_CSC_KEY_PASSWORD` | togliere l'avviso SmartScreen | `.exe` non firmato |
| `MACOS_CSC_LINK` + `MACOS_CSC_KEY_PASSWORD` | firmare e notarizzare i `.dmg` | `.dmg` non firmati, apribili con tasto destro → Apri |
| `APPLE_TEAM_ID`, `BUILD_CERTIFICATE_BASE64`, `P12_PASSWORD`, `PROVISIONING_PROFILE_BASE64`, `KEYCHAIN_PASSWORD`, `APPLE_BUNDLE_ID` | produrre l'`.ipa` | il job salta la firma e non pubblica l'`.ipa` |

L'APK merita una nota: senza keystore, il workflow **non** pubblica quello appena
compilato (avrebbe una chiave nuova e non si installerebbe sopra Tidy), ma quello
committato in `public/downloads/`, che è firmato con la chiave originale.

## Controllare l'esito senza aprire il browser

```sh
node scripts/dispatch-release.mjs v2.0.2
```

poi, con `gh` installato:

```sh
gh run list --limit 5
gh run watch
```

Oppure dall'API, che è quello che usa lo script di dispatch: l'elenco degli asset di una
release si legge da
`https://api.github.com/repos/julienvinciguerra-wq/Room/releases/latest`.

Il controllo che conta davvero: **ogni link del sito deve rispondere 200**. Il sito ha
già una protezione: se un asset manca, sposta il link sulla pagina della release e lo
dichiara, invece di lasciare un 404.
