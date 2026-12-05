# I file pronti — Tidy v2.0.2

Questi sono i cinque file allegati alla release, i loro nomi stabili e la loro impronta
SHA-256 **reale**, letta da GitHub il 4 dicembre 2026.

Pagina della release:
<https://github.com/julienvinciguerra-wq/Room/releases/latest>

Link diretti (i nomi non cambiano più, anche con versioni future):

| File | Link diretto | Peso | SHA-256 |
| --- | --- | --- | --- |
| Android | `releases/latest/download/tidy-android.apk` | 578 973 B | `fa222aaa36ec038438041fd50fa498205991355b326fc60c83ce39c073327c69` |
| checksum APK | `releases/latest/download/tidy-android.apk.sha256` | 65 B | `76c2141e848249d151db27d537e40db3c1ada93059a33d01bded52a0792add6e` |
| Windows | `releases/latest/download/tidy-windows.exe` | 82 969 903 B | `97af267a1af4c825bdc392dada8c41c83eedafd76c7f9cfdf92595205721d8a1` |
| macOS Intel | `releases/latest/download/tidy-macos-x64.dmg` | 104 431 885 B | `8f7a29f9ef2a48065f3f29911c8f21a32b9f7d494473ff2524df6a00cf29cc78` |
| macOS Apple silicon | `releases/latest/download/tidy-macos-arm64.dmg` | 99 820 742 B | `20e8d8dcd83ef3b4124134835cd84d21fee7fb67ea151d58ad25ec974d32de7c` |

L'indirizzo completo è sempre:

```
https://github.com/julienvinciguerra-wq/Room/releases/latest/download/<nome>
```

`latest` fa risolvere GitHub all'ultima release: il link non va aggiornato a ogni
versione.

## Cosa è firmato e cosa no

| File | Firma | Cosa aspettarsi |
| --- | --- | --- |
| `tidy-android.apk` | autofirmato con la chiave del progetto | Android lo installa; Play Protect può avvisare la prima volta |
| `tidy-windows.exe` | **non firmato** | SmartScreen mostra "Windows ha protetto il PC": *Ulteriori informazioni → Esegui comunque* |
| `tidy-macos-*.dmg` | **non firmato, non notarizzato** | Primo avvio con clic destro → *Apri* |
| `.ipa` | **non presente** | iOS installa solo app firmate dal tuo account: vedi [04-iphone-ipad.md](04-iphone-ipad.md) |

Non dichiarare firmati i file che non lo sono: l'avviso è la conseguenza attesa, non un
guasto.

## Come verificare un file scaricato

Ogni file ha un digest pubblicato da GitHub nell'API della release. In più l'APK ha il
suo `.sha256` accanto.

**Windows (PowerShell):**

```powershell
Get-FileHash .\tidy-windows.exe -Algorithm SHA256
```

**macOS / Linux:**

```sh
shasum -a 256 tidy-macos-arm64.dmg
```

Confronta il risultato con la tabella qui sopra. Se non coincide, il download è
incompleto o alterato: riscarica.

Nella cartella ci sono anche due script pronti:

- `verifica-checksum.ps1` (Windows)
- `verifica-checksum.sh` (macOS/Linux)

## Quando un file manca

Se la release non contiene un asset, il link `latest/download/<nome>` risponde 404. Il
sito controlla l'elenco reale degli asset e, se un file non c'è, manda alla pagina della
release invece di lasciare un link morto.

Un file assente significa che la build per quella piattaforma non è andata a buon fine:
non c'è nessun installer da scaricare, e non va inventato un link.
