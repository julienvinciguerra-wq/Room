/**
 * Device check-up: what this device actually is, what can be measured from a
 * browser, and what to clean. Every number is either measured (marked
 * "measured") or an estimate for the device class (marked "estimated").
 */

import { isNativeShell, readNativeDevice, bytesToGb, type NativeDevice } from "./native";

export type Finding = {
  id: string;
  label: string;
  value: string;
  detail: string;
  status: "ok" | "warn" | "bad" | "info";
  measured: boolean;
};

export type Advice = {
  id: string;
  title: string;
  why: string;
  action: string;
  impact: "high" | "medium" | "low";
  view?: "sweep" | "vault" | "guide" | "apps" | "sync";
  /** Cleaning guide step id to jump to, when relevant. */
  guideStep?: string;
  estimatedGb?: number;
};

export type DeviceReport = {
  platform: string;
  osLabel: string;
  browserLabel: string;
  isMobile: boolean;
  installed: boolean;
  findings: Finding[];
  advice: Advice[];
  /** Share of the slowdown causes we can attribute to each bucket. */
  buckets: { id: string; label: string; share: number; note: string }[];
  storage: {
    quotaBytes: number | null;
    usageBytes: number | null;
    persisted: boolean | null;
    freeBytes: number | null;
  };
  scores: { speed: number; storage: number; privacy: number };
  apiSupport: { label: string; ok: boolean; note: string }[];
  native: NativeDevice | null;
  checkedAt: string;
};

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

function fmtBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return "not reported";
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function osFromUa(ua: string): { platform: string; osLabel: string; isMobile: boolean } {
  const touchMac = navigator.maxTouchPoints > 1 && /Macintosh/.test(ua);
  if (/iPhone|iPod/.test(ua)) return { platform: "iPhone", osLabel: "iOS", isMobile: true };
  if (/iPad/.test(ua) || touchMac) return { platform: "iPad", osLabel: "iPadOS", isMobile: true };
  if (/Android/.test(ua)) {
    const version = ua.match(/Android ([\d.]+)/)?.[1] ?? "";
    return { platform: "Android", osLabel: `Android ${version}`.trim(), isMobile: true };
  }
  if (/Macintosh|Mac OS X/.test(ua)) {
    const match = ua.match(/Mac OS X ([\d_]+)/)?.[1]?.replace(/_/g, ".");
    return { platform: "MacBook", osLabel: `macOS ${match ?? ""}`.trim(), isMobile: false };
  }
  if (/Windows/.test(ua)) {
    const nt = ua.match(/Windows NT ([\d.]+)/)?.[1] ?? "";
    const map: Record<string, string> = { "10.0": "10 or 11", "6.3": "8.1", "6.2": "8" };
    return { platform: "Windows PC", osLabel: `Windows ${map[nt] ?? nt}`.trim(), isMobile: false };
  }
  if (/CrOS/.test(ua)) return { platform: "Chromebook", osLabel: "ChromeOS", isMobile: false };
  if (/Linux/.test(ua)) return { platform: "Linux PC", osLabel: "Linux", isMobile: false };
  return { platform: "This device", osLabel: "Unknown OS", isMobile: false };
}

function browserFromUa(ua: string): string {
  if (/Edg\//.test(ua)) return `Edge ${ua.match(/Edg\/(\d+)/)?.[1] ?? ""}`.trim();
  if (/OPR\//.test(ua)) return `Opera ${ua.match(/OPR\/(\d+)/)?.[1] ?? ""}`.trim();
  if (/SamsungBrowser/.test(ua)) return `Samsung Internet ${ua.match(/SamsungBrowser\/(\d+)/)?.[1] ?? ""}`.trim();
  if (/Firefox\//.test(ua)) return `Firefox ${ua.match(/Firefox\/(\d+)/)?.[1] ?? ""}`.trim();
  if (/CriOS\//.test(ua)) return `Chrome iOS ${ua.match(/CriOS\/(\d+)/)?.[1] ?? ""}`.trim();
  if (/Chrome\//.test(ua)) return `Chrome ${ua.match(/Chrome\/(\d+)/)?.[1] ?? ""}`.trim();
  if (/Safari\//.test(ua)) return `Safari ${ua.match(/Version\/(\d+)/)?.[1] ?? ""}`.trim();
  return "Browser";
}

export async function runDeviceCheck(): Promise<DeviceReport> {
  const native = readNativeDevice();
  const ua = navigator.userAgent;
  const { platform, osLabel, isMobile } = osFromUa(ua);
  const browserLabel = browserFromUa(ua);
  const standalone = isNativeShell() ||
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  // Storage estimate for this origin (real, measured where supported).
  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;
  let persisted: boolean | null = null;
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      quotaBytes = est.quota ?? null;
      usageBytes = est.usage ?? null;
    }
    if (navigator.storage?.persisted) persisted = await navigator.storage.persisted();
  } catch {
    /* not supported */
  }

  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null;
  const cores = navigator.hardwareConcurrency ?? null;
  const dpr = window.devicePixelRatio;
  const screenPx = `${window.screen.width}×${window.screen.height}`;
  const network = (navigator as Navigator & { connection?: { effectiveType?: string; saveData?: boolean; downlink?: number } }).connection;
  const saveData = Boolean(network?.saveData);
  const effectiveType = network?.effectiveType ?? null;

  const vaultCount = (() => {
    try {
      const raw = localStorage.getItem("tidy.settings.v1");
      return raw ? Number(JSON.parse(raw).count ?? 0) : 0;
    } catch {
      return 0;
    }
  })();
  const hasVault = Boolean(localStorage.getItem("tidy.vault.meta.v1"));
  const planRaw = localStorage.getItem("tidy.sweep.capacity.v1");
  const planGb = (() => {
    try {
      if (!planRaw) return 0;
      const parsed = JSON.parse(planRaw) as { plan?: Record<string, number>; skipped?: string[] };
      const skipped = new Set(parsed.skipped ?? []);
      return Object.entries(parsed.plan ?? {}).reduce(
        (total, [id, gb]) => (skipped.has(id) ? total : total + (Number(gb) || 0)),
        0,
      );
    } catch {
      return 0;
    }
  })();

  const findings: Finding[] = [
    {
      id: "device",
      label: "Device",
      value: platform,
      detail: `${osLabel} · ${screenPx} at ${dpr}× · ${isMobile ? "touch device" : "desktop"}`,
      status: "info",
      measured: true,
    },
    {
      id: "browser",
      label: "Browser",
      value: browserLabel,
      detail: standalone ? "Running as an installed app" : "Running in a browser tab",
      status: standalone ? "ok" : "info",
      measured: true,
    },
    {
      id: "memory",
      label: "Declared memory",
      value: deviceMemory ? `${deviceMemory} GB` : "not reported",
      detail: cores ? `${cores} logical CPU cores visible to the page` : "CPU count not exposed",
      status: deviceMemory && deviceMemory <= 2 ? "warn" : "info",
      measured: Boolean(deviceMemory),
    },
    {
      id: "storage",
      label: "Space this app may use",
      value: fmtBytes(quotaBytes),
      detail:
        usageBytes != null
          ? `${fmtBytes(usageBytes)} already used by Tidy on this device`
          : "The browser did not report an origin quota",
      status: quotaBytes && usageBytes != null && usageBytes / quotaBytes > 0.8 ? "warn" : "ok",
      measured: quotaBytes != null,
    },
    {
      id: "persistence",
      label: "Storage protected from auto-cleanup",
      value: persisted == null ? "not supported" : persisted ? "yes" : "no",
      detail: persisted
        ? "The browser will not silently evict the vault."
        : "Browsers may clear site data when space runs low — export a vault backup.",
      status: persisted ? "ok" : "warn",
      measured: persisted != null,
    },
    {
      id: "network",
      label: "Connection",
      value: saveData ? "Data saver on" : effectiveType ? effectiveType.toUpperCase() : navigator.onLine ? "online" : "offline",
      detail: "App still works offline once installed; only cloud export needs a connection.",
      status: navigator.onLine ? "ok" : "warn",
      measured: true,
    },
    {
      id: "plan",
      label: "Cleanup plan",
      value: planGb > 0 ? `${Math.round(planGb * 10) / 10} GB planned` : "not set",
      detail: planGb > 0 ? "From your Sweep selections, saved on this device." : "Build a plan in Sweep to get a target.",
      status: "info",
      measured: true,
    },
    {
      id: "vault",
      label: "Encrypted vault",
      value: hasVault ? `${vaultCount} entries` : "not set up",
      detail: hasVault ? "Locked with your password in this browser." : "Passwords, passkeys and files are not protected yet.",
      status: hasVault ? "ok" : "warn",
      measured: true,
    },
    {
      id: "backup",
      label: "Cloud backup",
      value: (() => {
        try {
          const raw = localStorage.getItem("tidy.sync.settings.v1");
          if (!raw) return "not configured";
          const parsed = JSON.parse(raw) as { cloudFolder?: string; lastBackup?: string | null };
          if (!parsed.cloudFolder) return "no folder set";
          return parsed.lastBackup ? `exported ${new Date(parsed.lastBackup).toLocaleDateString()}` : "folder set, never exported";
        } catch {
          return "not configured";
        }
      })(),
      detail: "A second copy is what makes a cleanup reversible.",
      status: "info",
      measured: true,
    },
  ];

  // What actually slows a device down, by device class. These are the usual
  // suspects, weighted — not measurements from this browser.
  const slowBuckets = isMobile
    ? [
        { id: "storage", label: "Disco quasi pieno", share: 34, note: "iOS e Android rallentano molto quando lo spazio supera il 90%: il sistema ha meno margine per cache e aggiornamenti." },
        { id: "background", label: "App in background che sincronizzano", share: 26, note: "Chat e social continuano a sincronizzare foto e indici in sottofondo, occupando CPU e disco." },
        { id: "cache", label: "Cache delle app accumulata", share: 18, note: "Le cache grandi non occupano solo spazio: rallentano avvio e ricerca." },
        { id: "updates", label: "Aggiornamenti di sistema in sospeso", share: 12, note: "Mentre prepara un aggiornamento il telefono limita le risorse, e sembra lento finché non finisce." },
        { id: "battery", label: "Batteria usurata o risparmio energetico", share: 10, note: "Con batteria vecchia o risparmio energetico attivo la CPU va a frequenza ridotta." },
      ]
    : [
        { id: "startup", label: "Programmi all'avvio", share: 30, note: "Le app che partono all'accesso competono per disco e CPU nei primi minuti." },
        { id: "storage", label: "Disco quasi pieno", share: 26, note: "Sotto il 10% libero, file di paging e cache lavorano male e tutto rallenta." },
        { id: "browser", label: "Schede e cache del browser", share: 20, note: "Ogni scheda occupa memoria; una cache da gigabyte rallenta la prima apertura." },
        { id: "background", label: "Sincronizzazione e indicizzazione", share: 14, note: "Librerie foto, Spotlight/Ricerca Windows e client cloud leggono il disco in continuazione." },
        { id: "updates", label: "Aggiornamenti in sospeso", share: 10, note: "I processi di aggiornamento usano CPU e disco finché non vengono applicati." },
      ];

  if (native) {
    findings.unshift(
      {
        id: "native-device",
        label: "Hardware",
        value: `${native.manufacturer} ${native.model}`,
        detail: `Android ${native.androidVersion} · patch ${native.securityPatch || "unknown"} · ${Math.round(native.refreshRate)} Hz display`,
        status: "info",
        measured: true,
      },
      {
        id: "native-storage",
        label: "Internal storage",
        value: `${bytesToGb(native.internalFreeBytes).toFixed(1)} GB free`,
        detail: `${bytesToGb(native.internalUsedBytes).toFixed(1)} of ${bytesToGb(native.internalTotalBytes).toFixed(1)} GB used in data partition`,
        status: native.internalFreeBytes / native.internalTotalBytes < 0.1 ? "bad" : native.internalFreeBytes / native.internalTotalBytes < 0.2 ? "warn" : "ok",
        measured: true,
      },
      {
        id: "native-ram",
        label: "Memory",
        value: `${bytesToGb(native.totalRamBytes).toFixed(1)} GB total`,
        detail: `${bytesToGb(native.availRamBytes).toFixed(1)} GB available right now${native.lowMemory ? " · system reports low memory" : ""}`,
        status: native.lowMemory || bytesToGb(native.availRamBytes) < 0.8 ? "warn" : "ok",
        measured: true,
      },
      {
        id: "native-battery",
        label: "Battery and thermals",
        value: `${native.batteryLevel}%${native.powerSaveMode ? " · power save on" : ""}`,
        detail: `Thermal status: ${native.thermalStatus}. Power save and heat both cap CPU speed.`,
        status: native.thermalStatus === "severe" || native.thermalStatus === "critical" ? "bad" : native.powerSaveMode ? "warn" : "ok",
        measured: true,
      },
    );
    if (native.volumes.length > 1) {
      const external = native.volumes.find((v) => v.removable);
      if (external) {
        findings.push({
          id: "native-sd",
          label: "Removable storage",
          value: `${bytesToGb(external.freeBytes).toFixed(1)} GB free`,
          detail: `SD card or USB storage at ${external.path}`,
          status: external.freeBytes / external.totalBytes < 0.1 ? "warn" : "ok",
          measured: true,
        });
      }
    }
  }

  const advice: Advice[] = [];
  if (native) {
    const freeGb = bytesToGb(native.internalFreeBytes);
    const heavyApps = [...native.apps].filter((a) => !a.system).slice(0, 5);
    const ramGb = bytesToGb(native.totalRamBytes);
    if (freeGb < 6) {
      advice.push({
        id: "native-free",
        title: `Libera spazio interno: restano ${freeGb.toFixed(1)} GB`,
        why: "Sotto i 6 GB liberi Android rallenta, le app si chiudono e gli aggiornamenti falliscono. Il dato è letto dalla partizione dati del telefono.",
        action: "Apri Impostazioni → Archiviazione (dal pulsante qui sotto) e svuota cache e file scaricati.",
        impact: "high",
        view: "guide",
      });
    }
    if (heavyApps.length > 0) {
      advice.push({
        id: "native-apps",
        title: "App più pesanti installate",
        why: heavyApps.map((a) => a.label).join(", ") + " occupano più spazio sul disco. Se non le usi, disinstallarle è il guadagno più diretto.",
        action: "Controlla l'ultima apertura nell'elenco app di Android e disinstalla quelle ferme da mesi.",
        impact: "high",
        view: "guide",
        estimatedGb: Math.max(0.3, heavyApps.reduce((sum, a) => sum + a.apkBytes, 0) / 1024 ** 3),
      });
    }
    if (ramGb <= 4) {
      advice.push({
        id: "native-ram",
        title: `Solo ${ramGb.toFixed(0)} GB di RAM`,
        why: "Con 4 GB o meno le app in background vengono chiuse e riaprono da zero: questa è la vera sensazione di lentezza.",
        action: "Riduci i widget, disattiva l'animazione delle app in background che non usi, e riavvia una volta a settimana.",
        impact: "medium",
      });
    }
    if (native.powerSaveMode || native.thermalStatus === "severe") {
      advice.push({
        id: "native-power",
        title: "Risparmio energetico o calore attivo",
        why: "In risparmio energetico Android limita la CPU; con il telefono caldo la frequenza scende ancora. Sembra un telefono lento ma è una protezione.",
        action: "Chiudi le app che scaldano il telefono, toglielo dalla custodia durante la ricarica e lascia finire gli aggiornamenti.",
        impact: "medium",
      });
    }
  }
  if (isMobile) {
    advice.push(
      {
        id: "offload",
        title: "Lascia che il telefono ottimizzi le foto",
        why: "Le foto sono di solito il blocco più grande. Tenere sul telefono copie a dimensione schermo libera più spazio senza perdere gli originali, che restano nel cloud.",
        action:
          platform === "iPad" || platform === "iPhone"
            ? "Settings → [your name] → iCloud → Photos → Optimize iPhone Storage"
            : "Google Photos → profile → Photos settings → Backup → Storage saver",
        impact: "high",
        view: "guide",
        guideStep: platform === "Android" ? "and-photos" : "ios-photos",
        estimatedGb: 18,
      },
      {
        id: "dupes",
        title: "Unisci le foto duplicate",
        why: "Chat, modifiche e raffiche lasciano più copie della stessa immagine.",
        action: platform === "Android" ? "Files by Google → Clean → Duplicates" : "Photos → Albums → Utilities → Duplicates",
        impact: "medium",
        view: "guide",
        guideStep: platform === "Android" ? "and-files" : "ios-dupes",
        estimatedGb: 2.5,
      },
      {
        id: "cache",
        title: "Svuota le cache, non i dati delle app",
        why: "Le cache si ricostruiscono da sole: svuotarle non ti costa nulla tranne un primo avvio un po' più lento.",
        action:
          platform === "Android"
            ? "Settings → Apps → [app] → Storage & cache → Clear cache"
            : "Offload and reinstall the heaviest social apps",
        impact: "medium",
        view: "guide",
        guideStep: platform === "Android" ? "and-cache" : "ios-cache",
        estimatedGb: 4,
      },
      {
        id: "unused",
        title: "Togli le app ferme da più di 60 giorni",
        why: "Anche le app che non apri conservano documenti, cache e slot di aggiornamento in background.",
        action: platform === "iPhone" || platform === "iPad" ? "Settings → General → iPhone Storage → Offload Unused Apps" : "Settings → Apps → sort by size",
        impact: "medium",
        view: "guide",
        guideStep: platform === "Android" ? "and-apps" : "ios-offload",
        estimatedGb: 3,
      },
      {
        id: "trash",
        title: "Svuota il cestino delle foto",
        why: "Le foto cancellate occupano spazio per altri 30 giorni.",
        action: "Photos → Recently Deleted → Delete all",
        impact: "low",
        view: "guide",
        guideStep: platform === "Android" ? "and-files" : "ios-recent",
      },
      {
        id: "passkeys",
        title: "Metti al sicuro passkey e codici di recupero",
        why: "Prima di cancellare, assicurati che un telefono perso non ti chiuda fuori dagli account.",
        action: "Attiva Portachiavi iCloud o Google Password Manager, poi metti i codici di recupero nel Vault.",
        impact: "high",
        view: "vault",
      },
    );
  } else {
    advice.push(
      {
        id: "startup",
        title: "Riduci i programmi all'avvio",
        why: "Gli elementi di accesso sono la causa più comune di un computer lento nei primi minuti.",
        action:
          platform === "MacBook"
            ? "System Settings → General → Login Items — remove what you do not need at login"
            : "Task Manager → Startup apps — disable heavy entries",
        impact: "high",
      },
      {
        id: "browser",
        title: "Chiudi schede e svuota la cache del browser",
        why: "Il browser è l'app più pesante nell'uso quotidiano e ogni scheda aperta occupa memoria.",
        action: "Chiudi le schede che non usi, poi svuota solo immagini e file in cache (non le password).",
        impact: "medium",
      },
      {
        id: "bigfiles",
        title: "Scansiona le cartelle per duplicati e file pesanti",
        why: "Downloads, installers, offline maps and old exports are the easiest real wins, and Tidy can measure them right here.",
        action: "Use Sweep → Choose folder, review duplicates and the heaviest files, then delete the copies yourself.",
        impact: "high",
        view: "sweep",
      },
      {
        id: "indexing",
        title: "Lascia finire l'indicizzazione e la sincronizzazione",
        why: "Librerie foto e indici di ricerca lavorano a pieno regime finché non hanno finito: è carico temporaneo, non un guasto.",
        action: platform === "MacBook" ? "Controlla l'avanzamento di Foto e Spotlight nella barra dei menu." : "Controlla lo stato di sincronizzazione di OneDrive/Foto e lascialo completare prima di giudicare la velocità.",
        impact: "low",
      },
      {
        id: "disk",
        title: "Tieni almeno il 10% del disco libero",
        why: "Sia macOS sia Windows rallentano bruscamente quando il disco è quasi pieno.",
        action: platform === "MacBook" ? "Menu Apple → Impostazioni di Sistema → Generali → Archiviazione" : "Impostazioni → Sistema → Archiviazione",
        impact: "medium",
        estimatedGb: 12,
      },
      {
        id: "vault",
        title: "Proteggi password e file importanti",
        why: "Se stai per cancellare e riordinare, rendi prima portabili le cose che non puoi perdere.",
        action: "Crea il Vault cifrato ed esporta un backup nella tua cartella cloud.",
        impact: "high",
        view: "vault",
      },
    );
  }

  if (quotaBytes != null && usageBytes != null && usageBytes / quotaBytes > 0.7) {
    advice.unshift({
      id: "quota",
      title: "Lo spazio di Tidy è quasi pieno",
      why: "Questa app è vicina alla quota che il browser le concede: i nuovi file del Vault non si salverebbero.",
      action: "Esporta un backup, rimuovi i file grandi dal Vault, poi ripristina se serve.",
      impact: "high",
      view: "sync",
    });
  }

  const speedPenalty = native
    ? Math.min(60, Math.round((1 - native.internalFreeBytes / native.internalTotalBytes) * 55) + (native.lowMemory ? 15 : 0) + (native.powerSaveMode ? 8 : 0))
    : isMobile
      ? 34
      : 26;

  const scores = {
    speed: Math.max(20, 100 - speedPenalty - (deviceMemory && deviceMemory <= 2 ? 18 : 0) - (saveData ? 6 : 0)),
    storage: native
      ? Math.round(Math.max(0, Math.min(100, (native.internalFreeBytes / native.internalTotalBytes) * 100 * 2.2)))
      : quotaBytes && usageBytes != null
        ? Math.round(100 - Math.min(100, (usageBytes / quotaBytes) * 100))
        : 70,
    privacy: hasVault ? 88 : 45,
  };

  const apiSupport = [
    { label: "Read folders you pick", ok: "showDirectoryPicker" in window || "webkitdirectory" in HTMLInputElement.prototype, note: "Duplicate and big-file scan" },
    { label: "Storage estimate", ok: Boolean(navigator.storage?.estimate), note: "Quota and usage numbers above" },
    { label: "Persistent storage", ok: Boolean(navigator.storage?.persist), note: "Keeps the vault from eviction" },
    { label: "No-data-loss capture", ok: "storage" in navigator && "persist" in navigator.storage, note: "Browser-managed" },
    { label: "Install as app", ok: "serviceWorker" in navigator, note: "Offline use, own icon" },
    { label: "Access phone keychain / passkeys", ok: false, note: "Blocked for every website by design" },
    { label: "Delete files on the device", ok: false, note: "Blocked in the browser sandbox" },
    { label: "Measure CPU load or battery health", ok: false, note: "Not exposed to web pages" },
  ];

  if (native) {
    apiSupport.unshift(
      { label: "Read real storage and memory", ok: true, note: "Via the Android shell" },
      { label: "Open the system storage screen", ok: true, note: "One tap from the advice list" },
    );
  }

  return {
    platform,
    osLabel,
    browserLabel,
    isMobile,
    installed: standalone,
    findings,
    advice: advice.slice(0, 7),
    buckets: slowBuckets.map((b) => ({ ...b, share: b.share / sum(slowBuckets.map((x) => x.share)) * 100 })),
    storage: { quotaBytes, usageBytes, persisted, freeBytes: quotaBytes && usageBytes != null ? quotaBytes - usageBytes : null },
    scores,
    apiSupport,
    native,
    checkedAt: new Date().toISOString(),
  };
}

export { fmtBytes };

export type DetectedStorage = {
  capacityGb: number;
  usedGb: number;
  source: "android-native" | "device-storage-api" | "browser-quota" | "none";
  label: string;
};

/** Capacity and used space as measured by the last check-up (never guessed). */
export function detectedStorage(report: DeviceReport | null): DetectedStorage {
  if (report?.native) {
    return {
      capacityGb: report.native.internalTotalBytes / 1024 ** 3,
      usedGb: report.native.internalUsedBytes / 1024 ** 3,
      source: "android-native",
      label: `${report.native.manufacturer} ${report.native.model}`,
    };
  }
  const deviceStorage = (navigator as Navigator & {
    deviceStorage?: { estimate: () => Promise<{ quota?: number; usage?: number }> };
  }).deviceStorage;
  void deviceStorage;
  if (report?.storage.quotaBytes && report.storage.usageBytes != null) {
    return {
      capacityGb: report.storage.quotaBytes / 1024 ** 3,
      usedGb: report.storage.usageBytes / 1024 ** 3,
      source: "browser-quota",
      label: `quota concessa a Tidy (${report.platform})`,
    };
  }
  return { capacityGb: 0, usedGb: 0, source: "none", label: "" };
}
