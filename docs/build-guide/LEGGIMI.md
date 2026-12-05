# Tidy — come si creano i file installabili

Questa cartella spiega, comando per comando, come nascono i file che distribuisci:
`.apk` per Android, `.exe` per Windows, `.dmg` per macOS e come si arriva a Tidy su
iPhone e iPad.

Ogni capitolo dice anche **cosa non è possibile**: un file che non si può installare
non viene presentato come installabile.

## Indice

| File | Cosa spiega |
| --- | --- |
| [01-android.md](01-android.md) | `.apk` firmato, senza Gradle |
| [02-windows.md](02-windows.md) | installer `.exe` con Electron |
| [03-macos.md](03-macos.md) | i due `.dmg`, Intel e Apple silicon |
| [04-iphone-ipad.md](04-iphone-ipad.md) | iPhone e iPad: PWA, `.ipa`, limiti reali |
| [05-automatico.md](05-automatico.md) | GitHub Actions: tutti i file con un tag |
| [FILE-PRONTI.md](FILE-PRONTI.md) | i nomi stabili e dove si scaricano |
| [verifica-checksum.ps1](verifica-checksum.ps1) | controllo SHA-256 su Windows |
| [verifica-checksum.sh](verifica-checksum.sh) | controllo SHA-256 su macOS/Linux |

## La regola che vale per tutto

**Un solo `dist/`.** Prima di qualsiasi pacchetto si compila l'interfaccia web:

```sh
bun install
bun run build
```

Il risultato è `dist/index.html`, un file autonomo con CSS e font dentro, che funziona
anche aperto da `file://`. Lo stesso `dist/` finisce dentro l'APK, dentro l'`.exe`,
dentro il `.dmg` e dentro l'app iOS. Non si compila una seconda volta per ogni
piattaforma.

Se `bun run build` fallisce, fermati: un pacchetto costruito su una build rotta è
peggio di nessun pacchetto. Il build controlla già che l'APK in `public/downloads/`
corrisponda al suo `.sha256`.

## Cosa serve, in breve

| Piattaforma | Sistema per compilare | Strumenti |
| --- | --- | --- |
| Android | Windows, macOS o Linux | JDK 17, Android SDK 34 |
| Windows | Windows (consigliato) | Bun, Electron |
| macOS | un Mac | Bun, Electron |
| iPhone / iPad | un Mac con Xcode | Xcode 15+, un Apple ID |

Non serve un Mac per Android e Windows. Serve un Mac per il `.dmg` e per l'`.ipa`:
i tool di Apple girano solo su macOS (oppure su un runner macOS di GitHub, vedi
[05-automatico.md](05-automatico.md)).
