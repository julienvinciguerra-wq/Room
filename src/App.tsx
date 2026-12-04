import { useEffect, useState } from "react";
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
import { CheckupView } from "./views/CheckupView";
import type { DeviceReport } from "./lib/diagnostics";
import { gbLabel, isNativeShell } from "./lib/native";
import { readJson, storageKeys } from "./lib/storage";
import { useInstallPrompt, useOnline } from "./lib/pwa";

export type View = "checkup" | "sweep" | "vault" | "sync" | "guide" | "apps";

const NAV: { id: View; label: string; icon: typeof IconSweep; hint: string }[] = [
  { id: "checkup", label: "Analisi", icon: IconPhone, hint: "Check before cleaning" },
  { id: "sweep", label: "Sweep", icon: IconSweep, hint: "Find the space" },
  { id: "vault", label: "Vault", icon: IconVault, hint: "Secrets & files" },
  { id: "sync", label: "Sync", icon: IconSync, hint: "Backup checkup" },
  { id: "guide", label: "Guide", icon: IconGuide, hint: "Clean the phone" },
  { id: "apps", label: "Apps", icon: IconDownload, hint: "Install on your devices" },
];

function viewFromHash(): View {
  const raw = window.location.hash.replace("#", "");
  return NAV.some((n) => n.id === raw) ? (raw as View) : "sweep";
}

export default function App() {
  const [view, setView] = useState<View>(viewFromHash);
  const [hasVault, setHasVault] = useState(false);
  const online = useOnline();
  const { canPrompt, installed, install } = useInstallPrompt();
  const [showInstall, setShowInstall] = useState(false);
  const [report, setReport] = useState<DeviceReport | null>(null);
  const native = isNativeShell();

  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    setHasVault(Boolean(readJson(storageKeys.meta, null)));
  }, [view]);

  function go(next: View) {
    window.location.hash = next;
    setView(next);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }

  return (
    <div className="app">
      <aside className="rail">
        <div className="brand">
          <span className="brand-name">
            tidy<span>.</span>
          </span>
        </div>
        <p className="brand-sub">Space, backups, and the things you cannot lose.</p>

        <nav className="nav" aria-label="Main">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className="nav-item"
                onClick={() => go(item.id)}
                aria-current={view === item.id ? "page" : undefined}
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
            {hasVault ? "Encrypted vault on this device" : "No vault yet"}
          </span>
          <p className="rail-note">
            Files never leave this browser unless you export them. No account, no tracking, no
            upload.
          </p>
          <p className="rail-note" style={{ opacity: 0.8 }}>
            Works offline after the first load.
          </p>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div className="brand">
            <span className="brand-name">
              tidy<span>.</span>
            </span>
          </div>
          <span className="rail-lock">
            <IconPhone style={{ width: 13, height: 13 }} />
            {hasVault ? "Vault stored" : "Local only"}
          </span>
        </div>

        {!online ? (
          <div className="warn-strip" role="status" style={{ marginBottom: 18 }}>
            <IconWarn style={{ width: 14, height: 14, verticalAlign: "-2px" }} /> Offline. The vault
            and your saved plan still work; scanning files works too. Cloud export needs a
            connection back, but nothing is lost.
          </div>
        ) : null}
        {canPrompt && !installed && !showInstall && view !== "apps" ? (
          <div
            className="callout"
            style={{
              marginBottom: 18,
              borderColor: "var(--petrol)",
              display: "flex",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <span style={{ flex: "1 1 280px" }}>
              <strong>Use Tidy as an app.</strong> Install it on this device to open full screen and
              keep working offline.
            </span>
            <span className="btn-row">
              <button
                className="btn btn-sm"
                onClick={() => {
                  void install();
                }}
              >
                <IconDownload style={{ width: 14, height: 14 }} /> Install
              </button>
              <button className="btn-quiet" onClick={() => setShowInstall(true)}>
                Not now
              </button>
            </span>
          </div>
        ) : null}
        <div className="quick-check">
          <button className="btn btn-coral" onClick={() => go("checkup")}>
            <IconPhone style={{ width: 15, height: 15 }} />
            Analizza questo dispositivo
          </button>
          <span className="small muted">
            {native
              ? "Legge archiviazione, RAM, batteria e app installate sul telefono."
              : report
                ? `${report.platform} · ultima analisi ${new Date(report.checkedAt).toLocaleTimeString()}`
                : "Un controllo di 2 secondi: cosa pulire e cosa rallenta questo dispositivo."}
          </span>
          {report?.native ? (
            <span className="rail-lock" style={{ marginLeft: "auto" }}>
              {gbLabel(report.native.internalFreeBytes)} liberi · {Math.round(report.native.batteryLevel)}%
            </span>
          ) : null}
        </div>

        {view === "checkup" ? (
          <CheckupView
            go={go}
            onReport={(next) => {
              setReport(next);
              try {
                localStorage.setItem("tidy.report.v1", JSON.stringify(next));
              } catch {
                /* storage full */
              }
            }}
          />
        ) : null}
        {view === "sweep" ? <SweepView go={go} /> : null}
        {view === "vault" ? <VaultView go={go} /> : null}
        {view === "sync" ? <SyncView go={go} /> : null}
        {view === "guide" ? <GuideView go={go} /> : null}
        {view === "apps" ? <AppsView /> : null}
      </main>

      <nav className="mobile-tabs" aria-label="Main">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => go(item.id)}
              aria-current={view === item.id ? "page" : undefined}
            >
              <Icon />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
