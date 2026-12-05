import { useCallback, useEffect, useState } from "react";
import {
  IconDownload,
  IconGuide,
  IconLock,
  IconPhone,
  IconSweep,
  IconSync,
  IconVault,
  IconWarn,
} from "./components/icons";
import { SweepView } from "./views/SweepView";
import { VaultView } from "./views/VaultView";
import { SyncView } from "./views/SyncView";
import { GuideView } from "./views/GuideView";
import { AppsView } from "./views/AppsView";
import { Gate } from "./views/Gate";
import { ReportView } from "./views/ReportView";
import type { DeviceReport } from "./lib/diagnostics";
import { isNativeShell } from "./lib/native";
import { readJson, storageKeys } from "./lib/storage";
import { useInstallPrompt, useOnline } from "./lib/pwa";

export type View = "checkup" | "sweep" | "vault" | "sync" | "guide" | "apps";

const NAV: { id: View; label: string; icon: typeof IconSweep; hint: string }[] = [
  { id: "checkup", label: "Referto", icon: IconPhone, hint: "Cause e rimedi" },
  { id: "sweep", label: "Piano", icon: IconSweep, hint: "Quanto liberi" },
  { id: "vault", label: "Vault", icon: IconVault, hint: "File cifrati" },
  { id: "sync", label: "Sync", icon: IconSync, hint: "Backup" },
  { id: "guide", label: "Guida", icon: IconGuide, hint: "Tocchi esatti" },
  { id: "apps", label: "App", icon: IconDownload, hint: "Installa" },
];

function viewFromHash(): View {
  const raw = window.location.hash.replace("#", "");
  return NAV.some((n) => n.id === raw) ? (raw as View) : "checkup";
}

function loadReport(): DeviceReport | null {
  return readJson<DeviceReport | null>("tidy.report.v1", null);
}

export default function App() {
  const [view, setView] = useState<View>(viewFromHash);
  const [hasVault, setHasVault] = useState(false);
  const online = useOnline();
  const { canPrompt, installed, install } = useInstallPrompt();
  const [showInstall, setShowInstall] = useState(false);
  const [report, setReport] = useState<DeviceReport | null>(loadReport);
  const native = isNativeShell();

  // The gate is closed until a device report exists on this device.
  const locked = report === null;

  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    setHasVault(Boolean(readJson(storageKeys.meta, null)));
  }, [view]);

  useEffect(() => {
    document.body.classList.toggle("gate-open", locked);
    return () => document.body.classList.remove("gate-open");
  }, [locked]);

  // Nothing behind the blur is reachable while the gate is closed.
  useEffect(() => {
    if (!locked) return;
    const block = (event: KeyboardEvent) => {
      if (event.key === "Tab") event.preventDefault();
    };
    window.addEventListener("keydown", block);
    return () => window.removeEventListener("keydown", block);
  }, [locked]);

  function go(next: View) {
    window.location.hash = next;
    setView(next);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }

  const onReport = useCallback((next: DeviceReport) => {
    setReport(next);
    try {
      localStorage.setItem("tidy.report.v1", JSON.stringify(next));
    } catch {
      /* storage full */
    }
  }, []);

  return (
    <div className={`app${locked ? " locked" : ""}`}>
      <aside className="rail" aria-hidden={locked} inert={locked ? true : undefined}>
        <div className="brand">
          <img className="brand-mark" src="./logo.svg" alt="" width={30} height={30} />
          <span className="brand-name">
            tidy<span>.</span>
          </span>
        </div>
        <p className="brand-sub">Spazio, backup e le cose che non puoi perdere.</p>

        <nav className="nav" aria-label="Main">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className="nav-item"
                onClick={() => go(item.id)}
                aria-current={view === item.id ? "page" : undefined}
                tabIndex={locked ? -1 : 0}
              >
                <Icon />
                {item.label}
                {item.id === "vault" ? (
                  <span className={`nav-dot${hasVault ? " on" : ""}`} aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="rail-foot">
          <span className="rail-lock">
            <IconLock style={{ width: 13, height: 13 }} />
            {hasVault ? "Vault cifrato su questo dispositivo" : "Nessun vault"}
          </span>
          <p className="rail-note">
            I file non escono da qui se non li esporti tu. Nessun account, nessun tracciamento.
          </p>
        </div>
      </aside>

      <main className="main">
        <div className={`content${locked ? " blurred" : ""}`} aria-hidden={locked} inert={locked ? true : undefined}>
          <div className="topbar">
            <div className="brand">
              <img className="brand-mark" src="./logo.svg" alt="" width={26} height={26} />
              <span className="brand-name">
                tidy<span>.</span>
              </span>
            </div>
            <span className="rail-lock">
              <IconPhone style={{ width: 13, height: 13 }} />
              {hasVault ? "Vault salvato" : "Solo locale"}
            </span>
          </div>

          {!online ? (
            <div className="warn-strip" role="status" style={{ marginBottom: 18 }}>
              <IconWarn style={{ width: 14, height: 14, verticalAlign: "-2px" }} /> Offline. Il vault
              e il piano salvato funzionano lo stesso; solo l'esportazione cloud ha bisogno di una
              connessione.
            </div>
          ) : null}
          {canPrompt && !installed && !showInstall && view !== "apps" ? (
            <div className="callout install-strip">
              <span style={{ flex: "1 1 280px" }}>
                <strong>Usa Tidy come app.</strong> Installala per aprirla a tutto schermo e
                offline.
              </span>
              <span className="btn-row">
                <button className="btn btn-sm" onClick={() => void install()}>
                  <IconDownload style={{ width: 14, height: 14 }} /> Installa
                </button>
                <button className="btn-quiet" onClick={() => setShowInstall(true)}>
                  Non ora
                </button>
              </span>
            </div>
          ) : null}

          {view === "checkup" ? (
            report ? (
              <ReportView report={report} onChange={onReport} go={go} />
            ) : (
              <div className="panel" style={{ padding: 24 }}>
                <p className="small">Fai l'analisi per vedere il referto.</p>
              </div>
            )
          ) : null}
          {view === "sweep" ? <SweepView go={go} report={report} /> : null}
          {view === "vault" ? <VaultView go={go} /> : null}
          {view === "sync" ? <SyncView go={go} /> : null}
          {view === "guide" ? <GuideView go={go} /> : null}
          {view === "apps" ? <AppsView /> : null}

          <nav className="mobile-tabs" aria-label="Main">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => go(item.id)}
                  aria-current={view === item.id ? "page" : undefined}
                  tabIndex={locked ? -1 : 0}
                >
                  <Icon />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </main>

      {locked ? (
        <div className="gate" role="dialog" aria-modal="true" aria-label="Analizza il dispositivo">
          <Gate report={report} onDone={onReport} />
        </div>
      ) : null}

      {native ? null : null}
    </div>
  );
}
