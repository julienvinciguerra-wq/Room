# Sito di Tidy

La vetrina di Tidy: la stessa interfaccia dell'app, e i download che puntano sempre
all'ultima release GitHub. Viene costruito da `site/` nella repository `Room` e
pubblicato su GitHub Pages di questa repository.

## Come funzionano i download

Ogni pulsante usa il percorso stabile:

```
https://github.com/julienvinciguerra-wq/Room/releases/latest/download/tidy-android.apk
```

`releases/latest` è risolto da GitHub verso la release più recente, e i file hanno nomi
fissi prodotti dal workflow `Release` di `Room`:

| Piattaforma | File |
| --- | --- |
| Android | `tidy-android.apk` |
| Windows | `tidy-windows.exe` |
| macOS Apple silicon | `tidy-macos-arm64.dmg` |
| macOS Intel | `tidy-macos-x64.dmg` |

Pubblicando una nuova versione non serve modificare questo sito: cambiano i file dietro
agli stessi URL. L'API GitHub viene chiamata **solo** per mostrare numero di versione e
peso; se è irraggiungibile o in rate limit, i link continuano a scaricare il file giusto.

## Sviluppo

```sh
bun install
bun run dev       # anteprima locale
bun run build     # produce dist/
bun run typecheck
```

## Pubblicazione

Il workflow `.github/workflows/site.yml` in `Room` costruisce `site/` e spinge `dist/`
sul ramo `gh-pages` di questa repository. Serve il secret `SITE_DEPLOY_KEY` in `Room`:
una deploy key SSH con permesso di scrittura qui.

Poi, una volta sola: **Settings → Pages → Source: Deploy from a branch → `gh-pages` / root**.

Il sito è su `https://julienvinciguerra-wq.github.io/Site-tidy/`.

## Design

Stessi token dell'app (carta `#edf0e8`, petrolio `#14453f`, corallo `#e2502a`, Bricolage
Grotesque + Instrument Sans), così la vetrina è la superficie del prodotto e non un
template separato. Gli screenshot sono catturati dall'app vera, non ricostruiti.
