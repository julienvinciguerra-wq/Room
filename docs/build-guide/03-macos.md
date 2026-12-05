# macOS — i due `.dmg`

Su macOS escono **due** immagini disco: una per Apple silicon (M1 e successivi) e una
per Intel. Servono entrambe: chi ha un Mac Intel non può usare il pacchetto arm64, e
viceversa.

## Cosa serve

- Un **Mac** con macOS recente.
- **Bun**: <https://bun.sh>
- Xcode Command Line Tools (per gli strumenti di sistema): `xcode-select --install`.

## Il comando

```sh
bun install
bun run build

cd apps/desktop
bun install
bun run dist:mac
```

`dist:mac` è definito come:

```
electron-builder --mac dmg --publish never --x64 --arm64
```

Quindi produce, in `apps/desktop/release/`:

```
Tidy-2.0.2.dmg          ← Intel (x64)
Tidy-2.0.2-arm64.dmg    ← Apple silicon
```

Attenzione al nome: il pacchetto **senza** suffisso è quello Intel, quello con
`-arm64` è per Apple silicon. È l'opposto di quello che molti si aspettano, ed è la
ragione per cui lo script di release rinomina i file invece di indovinare.

Nomi stabili per il sito:

```sh
cd apps/desktop/release
cp Tidy-2.0.2.dmg       tidy-macos-x64.dmg
cp Tidy-2.0.2-arm64.dmg tidy-macos-arm64.dmg
```

Il workflow fa la stessa cosa con un ciclo `for`, e **fallisce** se una delle due
architetture non è stata prodotta, invece di pubblicare un link morto.

## Firma e notarizzazione

Senza certificato Apple, al primo avvio macOS dice che l'app "non può essere aperta
perché proviene da uno sviluppatore non identificato". Si apre così:

- clic destro sull'app → **Apri** → **Apri**;
- oppure, da Terminale:
  ```sh
  xattr -dr com.apple.quarantine /Applications/Tidy.app
  ```

Per una distribuzione pulita servono un **Apple Developer Program** (99 $/anno), un
certificato *Developer ID Application* e la notarizzazione. I valori vanno in
`CSC_LINK`, `CSC_KEY_PASSWORD` e nelle variabili `APPLE_ID`,
`APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`.

Lo stesso tranello di Windows vale anche qui: un secret assente arriva come stringa
vuota, `electron-builder` lo scambia per un certificato e fallisce con
`... not a file`. Il workflow annulla le variabili vuote prima di compilare.

## Come si installa

1. Scarica il `.dmg` giusto per il tuo Mac (Apple silicon o Intel).
   Il sito prova a riconoscerlo e propone quello corretto, ma puoi sempre scegliere.
2. Aprilo e trascina **Tidy** nella cartella **Applicazioni**.
3. Primo avvio: clic destro sull'icona → **Apri**.
4. I successivi avvii sono normali.

## Limiti

- I `.dmg` pubblicati sono **non firmati e non notarizzati**: l'avviso al primo avvio è
  atteso. Non dichiararli "pronti per la distribuzione" finché non c'è un certificato.
- Su Mac l'app legge la quota concessa e lo spazio disponibile reale; i passaggi per
  liberare spazio restano quelli di macOS, spiegati nella sezione *Guida*.
