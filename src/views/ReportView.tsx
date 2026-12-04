import { useEffect, useState } from "react";
import { AnalyseButton } from "../components/AnalyseButton";
import { RerunBar, StorageDonut } from "../components/StorageChart";
import { IconArrow, IconCheck, IconShield, IconWarn } from "../components/icons";
import {
  detectedStorage,
  runDeviceCheck,
  type DeviceReport,
} from "../lib/diagnostics";
import { nativeOpen, nativeToast } from "../lib/native";
import { formatGb } from "../lib/format";
import { storageKeys } from "../lib/storage";
import type { View } from "../App";

/** Plan total is only used to draw the "recoverable" slice; it is never a device reading. */
function plannedGb(): number {
  try {
    const raw = localStorage.getItem(storageKeys.capacity);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { plan?: Record<string, number>; skipped?: string[] };
    const skipped = new Set(parsed.skipped ?? []);
    return Object.entries(parsed.plan ?? {}).reduce(
      (total, [id, gb]) => (skipped.has(id) ? total : total + (Number(gb) || 0)),
      0,
    );
  } catch {
    return 0;
  }
}

const TONE: Record<string, { label: string; className: string }> = {
  bad: { label: "da sistemare", className: "bad" },
  warn: { label: "da controllare", className: "warn" },
  ok: { label: "a posto", className: "ok" },
  info: { label: "informazione", className: "info" },
};

export function ReportView({
  report,
  onChange,
  go,
}: {
  report: DeviceReport;
  onChange: (report: DeviceReport) => void;
  go: (view: View) => void;
}) {
  const [scanning, setScanning] = useState(false);
  const [plan, setPlan] = useState(() => plannedGb());
  const measured = detectedStorage(report);

  useEffect(() => {
    setPlan(plannedGb());
  }, [report.checkedAt]);

  useEffect(() => {
    document.body.classList.remove("gate-open");
    document.body.classList.add("gate-passed");
    return () => document.body.classList.remove("gate-passed");
  }, []);

  async function rescan() {
    setScanning(true);
    try {
      const next = await runDeviceCheck();
      try {
        localStorage.setItem("tidy.report.v1", JSON.stringify(next));
      } catch {
        /* storage full */
      }
      onChange(next);
    } finally {
      setScanning(false);
    }
  }

  const causes = [...report.buckets].sort((a, b) => b.share - a.share);
  const worst = causes[0];
  const fixes = [...report.advice].sort((a, b) => {
    const rank = { high: 0, medium: 1, low: 2 };
    return rank[a.impact] - rank[b.impact];
  });
  const problems = report.findings.filter((f) => f.status === "bad" || f.status === "warn");

  return (
    <div className="reveal report">
      <RerunBar report={report} onScan={() => void rescan()} scanning={scanning} />

      <header className="report-head">
        <h1>
          {report.platform}: ecco perché è lento
          <span className="dot-end">.</span>
        </h1>
        <p className="lede">
          {report.osLabel} · {report.browserLabel}.{" "}
          {worst ? (
            <>
              La causa che pesa di più è <strong>{worst.label.toLowerCase()}</strong> (
              {Math.round(worst.share)}%).
            </>
          ) : null}{" "}
          Sotto trovi il grafico con i numeri veri, le cause in ordine e cosa fare per ciascuna.
        </p>
      </header>

      <section className="report-grid">
        <div className="panel report-chart">
          <div className="panel-head">
            <h3>Lo spazio, misurato</h3>
            <span className="small muted">
              {measured.source === "android-native"
                ? "letto dal telefono"
                : measured.source === "browser-quota"
                  ? "quota reale dell'app"
                  : "non disponibile"}
            </span>
          </div>
          <StorageDonut report={report} reclaimGb={plan} />
        </div>

        <div className="panel report-causes">
          <div className="panel-head">
            <h3>Cosa lo rallenta</h3>
            <span className="small muted">più alto = pesa di più</span>
          </div>
          <div className="cause-list">
            {causes.map((bucket, index) => (
              <div className="cause" key={bucket.id}>
                <div className="cause-top">
                  <span className="cause-rank num">{String(index + 1).padStart(2, "0")}</span>
                  <span className="cause-label">{bucket.label}</span>
                  <span className="cause-share num">{Math.round(bucket.share)}%</span>
                </div>
                <div className="cause-bar" aria-hidden="true">
                  <div
                    className={`cause-fill tone-${index === 0 ? "hot" : index === 1 ? "mid" : "soft"}`}
                    style={{ width: `${bucket.share}%` }}
                  />
                </div>
                <p className="hint">{bucket.note}</p>
              </div>
            ))}
          </div>
          <p className="hint footnote">
            Sono le cause tipiche per {report.isMobile ? "telefoni e tablet" : "computer"}, pesate:
            servono a mettere in ordine le pulizie, non a diagnosticare un guasto hardware.
          </p>
        </div>
      </section>

      {problems.length ? (
        <section className="panel report-problems">
          <div className="panel-head">
            <h3>Da sistemare adesso</h3>
            <span className="small muted">{problems.length} voci</span>
          </div>
          {problems.map((finding) => {
            const tone = TONE[finding.status] ?? TONE.info;
            return (
              <div className="copy-row" key={finding.id}>
                <span className={`dot ${finding.status}`} aria-hidden="true" />
                <div>
                  <div style={{ fontWeight: 500 }}>
                    {finding.label}
                    <span className={`tag ${tone.className}`} style={{ marginLeft: 8 }}>
                      {tone.label}
                    </span>
                  </div>
                  <div className="small muted">{finding.detail}</div>
                </div>
                <span className="small num" style={{ textAlign: "right", maxWidth: 170 }}>
                  {finding.value}
                </span>
              </div>
            );
          })}
        </section>
      ) : null}

      <section className="section">
        <div className="section-head">
          <h2>Come risolvere, in ordine</h2>
          <p>{fixes.length} azioni, dalla più efficace</p>
        </div>
        <div className="fix-list">
          {fixes.map((item, index) => (
            <article className={`fix fix-${item.impact}`} key={item.id}>
              <div className="fix-rank">{String(index + 1).padStart(2, "0")}</div>
              <div className="fix-body">
                <h3>
                  {item.title}
                  <span className={`tag ${item.impact === "high" ? "coral" : ""}`}>
                    {item.impact === "high" ? "più resa" : item.impact === "medium" ? "utile" : "facile"}
                  </span>
                  {item.estimatedGb ? <span className="tag">~{item.estimatedGb} GB</span> : null}
                </h3>
                <p className="small" style={{ color: "var(--ink-soft)", marginTop: 4 }}>
                  {item.why}
                </p>
                <p className="fix-how small">
                  <strong>Come:</strong> {item.action}
                </p>
                <div className="btn-row" style={{ marginTop: 8 }}>
                  {report.native && item.id.startsWith("native") ? (
                    <button
                      className="btn btn-sm"
                      onClick={() => {
                        if (!nativeOpen(item.id === "native-apps" ? "apps" : "storage"))
                          nativeToast("Solo nell'app Android installata");
                      }}
                    >
                      Apri le impostazioni del telefono
                    </button>
                  ) : null}
                  {item.view ? (
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => go(item.view as View)}
                    >
                      {labelFor(item.view)} <IconArrow style={{ width: 13, height: 13 }} />
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="report-truth">
        <div className="panel">
          <h3>
            <IconShield style={{ width: 15, height: 15, verticalAlign: "-2px" }} /> Cosa ho misurato
            davvero
          </h3>
          <ul className="check-list">
            {report.findings
              .filter((f) => f.measured)
              .slice(0, 6)
              .map((f) => (
                <li key={f.id}>
                  <IconCheck style={{ width: 13, height: 13 }} />
                  <span>
                    {f.label}: <strong>{f.value}</strong>
                  </span>
                </li>
              ))}
          </ul>
        </div>
        <div className="panel">
          <h3>
            <IconWarn style={{ width: 15, height: 15, verticalAlign: "-2px" }} /> Cosa nessuno può
            leggere
          </h3>
          <p className="small muted">
            Lo spazio libero dell'intero telefono, la salute della batteria e i passkey di sistema
            non sono esposti a una pagina web. Su iPhone e iPad nemmeno lo spazio per-app. Per quelli
            il referto ti dà i tocchi esatti nelle Impostazioni.
          </p>
          <p className="hint" style={{ marginTop: 8 }}>
            {measured.source === "none"
              ? "Per questo il grafico qui sopra resta vuoto invece di mostrare numeri finti."
              : `Spazio letto: ${formatGb(measured.usedGb)} occupati su ${Math.round(
                  measured.capacityGb,
                )} GB.`}
          </p>
        </div>
      </section>

      <div className="report-next">
        <AnalyseButton
          onClick={() => void rescan()}
          busy={scanning}
          size="md"
          label={scanning ? "Analisi in corso…" : "Rileggi questo dispositivo"}
        />
        <button className="btn btn-ghost" onClick={() => go("sweep")}>
          Apri il piano di pulizia <IconArrow style={{ width: 15, height: 15 }} />
        </button>
      </div>
    </div>
  );
}

function labelFor(view: string): string {
  return { sweep: "Piano", vault: "Vault", guide: "Guida", sync: "Sync", apps: "App" }[view] ?? view;
}
