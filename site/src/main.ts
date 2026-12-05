/**
 * Download page logic.
 *
 * The important rule: every download link points at
 *   https://github.com/<repo>/releases/latest/download/<stable-name>
 * which GitHub always resolves to the newest release. Asset names are kept
 * stable by the release workflow, so no link in this page ever needs editing
 * when a new version ships.
 *
 * The GitHub API is used only to *display* the version and file size. If it is
 * unreachable or rate limited, the links still download the right file: the
 * enhancement fails, the job does not.
 */

const REPO = "julienvinciguerra-wq/Room";

/** Stable asset names, defined by .github/workflows/release.yml in Room. */
const ASSETS = {
  android: "tidy-android.apk",
  windows: "tidy-windows.exe",
  "macos-arm": "tidy-macos-arm64.dmg",
  "macos-intel": "tidy-macos-x64.dmg",
} as const;

type PlatformKey = keyof typeof ASSETS | "ios" | "other";

const latestAsset = (name: string) =>
  `https://github.com/${REPO}/releases/latest/download/${name}`;

const releasesPage = `https://github.com/${REPO}/releases/latest`;

/* ---------------- platform detection ---------------- */

function detectPlatform(): { key: PlatformKey; appleSilicon: boolean } {
  const ua = navigator.userAgent;
  const touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;

  if (/Android/i.test(ua)) return { key: "android", appleSilicon: false };
  if (/iPhone|iPad|iPod/i.test(ua)) return { key: "ios", appleSilicon: false };
  // iPadOS reports itself as a Mac, so it is checked before macOS.
  if (touchMac) return { key: "ios", appleSilicon: false };
  if (/Win(dows|64|32)/i.test(ua)) return { key: "windows", appleSilicon: false };
  if (/Mac OS X|Macintosh/i.test(ua)) {
    return { key: "macos-arm", appleSilicon: false };
  }
  return { key: "other", appleSilicon: false };
}

/* WebGL reports the GPU; Apple silicon Macs report "Apple". Used only to pick
   between the two dmg files, and a wrong guess still installs on Intel via
   Rosetta, so this never blocks the download. */
function looksLikeAppleSilicon(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const renderer = info ? String(gl?.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    return /Apple\s*(M\d|GPU)/i.test(renderer);
  } catch {
    return false;
  }
}

/* ---------------- formatting ---------------- */

const euro = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 });

function humanSize(bytes: number | undefined): string {
  if (!bytes || bytes < 1) return "";
  const mb = bytes / 1024 / 1024;
  return mb >= 1024 ? `${euro.format(mb / 1024)} GB` : `${Math.round(mb)} MB`;
}

/* ---------------- donut ---------------- */

function drawDonut() {
  const used = 82;
  const total = 128;
  const reclaim = 18;
  const r = 96;
  const c = 2 * Math.PI * r;
  const usedLen = (used / total) * c;
  const reclaimLen = (reclaim / total) * c;

  const usedEl = document.querySelector<SVGCircleElement>('[data-donut="used"]');
  const reclaimEl = document.querySelector<SVGCircleElement>('[data-donut="reclaim"]');
  const numberEl = document.querySelector<HTMLElement>("[data-donut-number]");

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const apply = () => {
    if (usedEl) {
      usedEl.style.strokeDasharray = `${usedLen} ${c - usedLen}`;
      usedEl.style.strokeDashoffset = "0";
    }
    if (reclaimEl) {
      // Sits immediately after the used arc, so the coral wedge reads as part
      // of what is occupied: the slice that can be won back.
      reclaimEl.style.strokeDasharray = `${reclaimLen} ${c - reclaimLen}`;
      reclaimEl.style.strokeDashoffset = `${-usedLen}`;
    }
    if (numberEl) numberEl.textContent = String(used);
  };

  if (reduced) {
    apply();
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        apply();
        io.disconnect();
      }
    },
    { threshold: 0.35 },
  );
  const svg = document.querySelector(".hero-gauge svg");
  if (svg) io.observe(svg);
  else apply();
}

/* ---------------- wiring ---------------- */

function setPrimary(key: PlatformKey) {
  const primary = document.querySelector<HTMLAnchorElement>("#primary-download");
  const label = document.querySelector<HTMLElement>("[data-primary-label]");
  const title = document.querySelector<HTMLElement>("[data-primary-title]");
  const fileEl = document.querySelector<HTMLElement>("[data-primary-file]");
  if (!primary) return;

  const names: Record<string, string> = {
    android: "Android",
    windows: "Windows",
    "macos-arm": "macOS",
    "macos-intel": "macOS",
    ios: "iPhone e iPad",
    other: "desktop",
  };

  if (key === "other") {
    primary.href = releasesPage;
    if (label) label.textContent = "Ultima release";
    if (title) title.textContent = "Apri la pagina dei download";
    if (fileEl) fileEl.textContent = "tutte le piattaforme";
    document.querySelector("[data-primary-size]")?.remove();
    return;
  }

  if (key === "ios") {
    primary.href = "#ios";
    if (label) label.textContent = "iPhone e iPad";
    if (title) title.textContent = "Serve la tua firma Apple";
    if (fileEl) fileEl.textContent = "due strade, nessun file preconfezionato";
    document.querySelector("[data-primary-size]")?.remove();
    return;
  }

  primary.href = latestAsset(ASSETS[key]);
  if (label) label.textContent = `Per ${names[key]}`;
  if (title) title.textContent = "Scarica l'ultima versione";
  if (fileEl) fileEl.textContent = ASSETS[key];

  document
    .querySelectorAll<HTMLLIElement>(".platforms li")
    .forEach((li) => {
      const link = li.querySelector<HTMLAnchorElement>("a");
      const plat = link?.dataset.plat ?? "";
      const isMatch = plat === key || (plat === "macos" && key.startsWith("macos"));
      li.classList.toggle("is-current", isMatch);
    });
}

function wirePlatformLinks() {
  document.querySelectorAll<HTMLAnchorElement>(".platforms a[data-plat]").forEach((a) => {
    const plat = a.dataset.plat;
    if (plat === "ios") return;
    if (plat === "android") a.href = latestAsset(ASSETS.android);
    if (plat === "windows") a.href = latestAsset(ASSETS.windows);
    if (plat === "macos") {
      const silicon = looksLikeAppleSilicon();
      const file = silicon ? ASSETS["macos-arm"] : ASSETS["macos-intel"];
      a.href = latestAsset(file);
      a.querySelector<HTMLElement>('[data-file="macos"]')?.replaceChildren(file);
      const note = a.querySelector<HTMLElement>('[data-note="macos"]');
      if (note) note.textContent = silicon ? "Apple silicon rilevato" : "Intel e Apple silicon";
    }
  });
}

/** Display-only: version number and asset sizes from the GitHub API. */
async function enhanceWithReleaseInfo() {
  const line = document.querySelector<HTMLElement>("[data-release-line]");
  const inline = document.querySelector<HTMLElement>("[data-latest-inline]");
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as {
      tag_name?: string;
      published_at?: string;
      assets?: { name: string; size: number }[];
    };
    const tag = data.tag_name ?? "";
    if (inline && tag) inline.textContent = `Ultima versione ${tag}.`;

    if (line) {
      const date = data.published_at
        ? new Date(data.published_at).toLocaleDateString("it-IT", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })
        : "";
      line.textContent = tag
        ? `${tag}${date ? `, pubblicata il ${date}` : ""}.`
        : "Prende sempre la versione più recente.";
    }

    const byName = new Map((data.assets ?? []).map((a) => [a.name, a]));
    const primary = document.querySelector<HTMLAnchorElement>("#primary-download");
    const primaryName = primary?.href.split("/").pop() ?? "";
    const primaryAsset = byName.get(primaryName);
    const sizeEl = document.querySelector<HTMLElement>("[data-primary-size]");
    if (sizeEl && primaryAsset) sizeEl.textContent = humanSize(primaryAsset.size);

    // A stable name only exists once the Release workflow has produced it. A
    // build for one platform can be missing (macOS needs a runner, the .ipa
    // needs Apple certificates), and clicking a link to an absent asset is a
    // dead 404. Any such link goes to the release page instead, and its row
    // says so, rather than promising a file that is not there.
    const present = new Set(byName.keys());
    if (present.size === 0) return;

    document
      .querySelectorAll<HTMLAnchorElement>("a[href*='/releases/latest/download/']")
      .forEach((a) => {
        const name = a.href.split("/").pop() ?? "";
        if (!name.startsWith("tidy-") || present.has(name)) return;
        a.href = releasesPage;
        const row = a.closest(".platforms li");
        if (row) {
          row.classList.add("is-missing");
          const note = row.querySelector<HTMLElement>(".p-note");
          if (note) note.textContent = "non in questa release — apri la pagina";
        }
        if (a === primary) {
          const title = document.querySelector<HTMLElement>("[data-primary-title]");
          if (title) title.textContent = "Apri i file di questa release";
          const meta = document.querySelector<HTMLElement>("[data-primary-file]");
          if (meta) meta.textContent = "scelta manuale del file";
          sizeEl?.remove();
        }
      });
  } catch {
    if (line) line.textContent = "I link puntano sempre all'ultima release.";
  }
}

/* ================= init ================= */

drawDonut();

const detected = detectPlatform();
const platform = detected.key === "macos-arm" && !looksLikeAppleSilicon()
  ? "macos-intel"
  : detected.key;

setPrimary(platform);
wirePlatformLinks();
void enhanceWithReleaseInfo();

/* Smooth in-page navigation without hijacking modified clicks. */
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (event) => {
    const id = a.getAttribute("href");
    if (!id || id === "#" || event.metaKey || event.ctrlKey) return;
    const target = document.querySelector(id);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});
