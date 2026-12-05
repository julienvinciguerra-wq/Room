# Windows — l'installer `.exe`

Tidy per Windows è un'app Electron: apre `dist/` da dentro il pacchetto, quindi
funziona offline, senza barra degli indirizzi e senza browser in mezzo. L'installer è
NSIS e crea la voce nel menu Start.

## Cosa serve

- **Bun** (o npm): <https://bun.sh>
- Windows 10 o 11 per compilarlo con comodità.

Compilare l'`.exe` da macOS o Linux è possibile ma richiede Wine; la via affidabile è
Windows o il runner di GitHub (vedi [05-automatico.md](05-automatico.md)).

## Il comando

```powershell
bun install
bun run build

cd apps\desktop
bun install
bun run dist:win
```

Il file esce in:

```
apps\desktop\release\Tidy Setup 2.0.2.exe
```

Il numero di versione viene da `apps/desktop/package.json`. Per una nuova versione
cambialo lì (e in `package.json` della radice), poi ricompila.

Per ottenere il **nome stabile** che il sito linka:

```powershell
Copy-Item "apps\desktop\release\Tidy Setup 2.0.2.exe" `
          "apps\desktop\release\tidy-windows.exe"
```

Il workflow di release lo fa da solo, prendendo il primo `.exe` prodotto.

## Firma: perché Windows avvisa

Senza un certificato di code-signing, Windows mostra *"Windows ha protetto il PC"*.
Non è un virus: è Windows che non riconosce l'autore. Si prosegue con **Ulteriori
informazioni → Esegui comunque**.

Per togliere l'avviso serve un certificato **OV/EV code-signing** intestato a te o alla
tua azienda (circa 200–400 €/anno). Non si può generare: lo emette un'autorità di
certificazione dopo aver verificato la tua identità. Con il certificato:

```powershell
$env:CSC_LINK = "C:\percorso\certificato.pfx"
$env:CSC_KEY_PASSWORD = "la-password"
bun run dist:win
```

Nella CI gli stessi valori arrivano dai secret `WINDOWS_CSC_LINK` e
`WINDOWS_CSC_KEY_PASSWORD`.

> Attenzione a un dettaglio che ha già rotto una build: se i secret **non esistono**,
> GitHub li passa come stringa vuota. `electron-builder` interpreta `CSC_LINK=""` come
> "c'è un certificato" e si ferma con `not a file`. Il workflow annulla le variabili
> vuote prima di lanciare il comando. Se compili in locale, non impostare `CSC_LINK`
> a stringa vuota: non impostarla affatto.

## Come si installa

1. Scarica `tidy-windows.exe` (o `Tidy Setup 2.0.2.exe`).
2. Esegui il file. Se compare l'avviso SmartScreen: *Ulteriori informazioni* →
   *Esegui comunque*.
3. Scegli la cartella, se vuoi, e installa.
4. Tidy compare nel menu Start e sul desktop.

L'app è **per utente** (non richiede diritti di amministratore) e funziona offline.

## Limiti

- L'`.exe` è firmato con un certificato di prova solo se lo fornisci tu. Il file
  pubblicato oggi è **non firmato**: l'avviso è atteso, non un errore.
- Su Windows l'analisi del dispositivo legge la quota concessa al browser/app, non
  l'intero disco: il referto lo dice esplicitamente.
