import { useEffect, useState } from "react";
import {
  IconArrow,
  IconCheck,
  IconClock,
  IconPhone,
  IconShield,
  IconWarn,
} from "../components/icons";
import { runDeviceCheck, type DeviceReport } from "../lib/diagnostics";
import { nativeOpen, nativeToast } from "../lib/native";
import type { View } from "../App";

const STEPS = [
  "Reading the device profile",
  "Measuring storage limits",
  "Checking what this browser allows",
  "Weighing the usual slowdowns",
  "Building your plan",
];

export function CheckupView({
  go,
  onReport,
}: {
  go: (view: View) => void;
  onReport: (report: DeviceReport) => void;
}) {
  const [phase, setPhase] = useState<"idle" | "scanning" | "done">("idle");
  const [step, setStep] = useState(0);
  const [report, setReport] = useState<DeviceReport | null>(null);
  const [shown, setShown] = useState(false);

  async function analyse() {
    setPhase("scanning");
    setStep(0);
    const result = await runDeviceCheck();
    for (let i = 0; i < STEPS.length; i += 1) {
      setStep(i);
      await new Promise((resolve) => setTimeout(resolve, 260));
    }
    setReport(result);
    onReport(result);
    setPhase("done");
    setTimeout(() => setShown(true), 60);
  }

  useEffect(() => {
    return () => setShown(false);
  }, []);

  if (phase !== "done" || !report) {
    return (
      <>
        <div className="page-head">
          <div>
            <div className="eyebrow">Pre-flight check</div>
            <h1>Analizza prima di pulire.</h1>
            <p className="lede">
              Un controllo vero di questo dispositivo: cosa è, quanto spazio può misurare, cosa il
              browser permette, e cosa di solito lo rallenta. Poi ti dice cosa pulire, nell'ordine
              che conviene.
            </p>
          </div>
        </div>

        <div className="checkup-hero" aria-hidden={phase === "scanning"}>
          <div className="checkup-ring">
            <svg viewBox="0 0 120 120" className={phase === "scanning" ? "spinning" : ""}>
              <circle cx="60" cy="60" r="52" className="ring-track" />
              <circle cx="60" cy="60" r="52" className="ring-arc" />
            </svg>
            <div className="checkup-core">
              {phase === "scanning" ? (
                <span className="num">{Math.round(((step + 1) / STEPS.length) * 100)}%</span>
              ) : (
                <IconPhone style={{ width: 26, height: 26 }} />
              )}
            </div>
          </div>
          <div className="checkup-copy">
            <h2>{phase === "scanning" ? STEPS[step] : "Pronto quando vuoi"}</h2>
            <p className="small muted">
              {phase === "scanning"
                ? "Nessun file viene inviato: la lettura avviene in questa scheda."
                : "Richiede circa due secondi. Legge solo dati che il browser espone: modello di sistema, quote di archivio e permessi."}
            </p>
            {phase === "scanning" ? (
              <div className="checkup-steps">
                {STEPS.map((label, index) => (
                  <span key={label} className={index <= step ? "on" : ""}>
                    {index < step ? <IconCheck style={{ width: 12, height: 12 }} /> : <IconClock style={{ width: 12, height: 12 }} />}
                    {label}
                  </span>
                ))}
              </div>
            ) : (
              <button className="btn btn-coral" style={{ marginTop: 14 }} onClick={() => void analyse()}>
                Analizza il dispositivo <IconArrow style={{ width: 15, height: 15 }} />
              </button>
            )}
          </div>
        </div>

        <div className="section cols">
          <div className="panel" style={{ padding: "16px 18px" }}>
            <h3 style={{ fontSize: 16, marginBottom: 8 }}>
              <IconShield style={{ width: 15, height: 15, verticalAlign: "-2px" }} /> Cosa misura
              davvero
            </h3>
            <p className="small muted" style={{ lineHeight: 1.65 }}>
              Sistema e browser, quota di archivio concessa a questa app, spazio già usato,
              protezione dallo svuotamento automatico, supporto alle API di scansione cartelle,
              stato del vault e del backup. Tutto locale.
            </p>
          </div>
          <div className="panel" style={{ padding: "16px 18px" }}>
            <h3 style={{ fontSize: 16, marginBottom: 8 }}>
              <IconWarn style={{ width: 15, height: 15, verticalAlign: "-2px" }} /> Cosa non può
              misurare
            </h3>
            <p className="small muted" style={{ lineHeight: 1.65 }}>
              Lo spazio libero reale del telefono, la salute della batteria, il carico della CPU e i
              passkey di sistema non sono esposti a una pagina web. Per quelli il referto indica la
              strada nelle Impostazioni.
            </p>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className={shown ? "reveal" : ""}>
      <div className="page-head">
        <div>
          <div className="eyebrow">
            Analisi completata · {new Date(report.checkedAt).toLocaleTimeString()}
          </div>
          <h1>{report.platform}: ecco cosa conviene pulire.</h1>
          <p className="lede">
            {report.osLabel} · {report.browserLabel} ·{" "}
            {report.installed ? "app installata" : "scheda del browser"}. Le voci marcate{" "}
            <span className="tag">misurato</span> vengono da questo dispositivo; le altre sono stime
            per la categoria di dispositivo.
          </p>
        </div>
        {report.native ? (
          <div className="quick-check" style={{ marginBottom: 4 }}>
            <strong className="small">Azioni di sistema sul telefono</strong>
            <div className="btn-row">
              <button
                className="btn btn-sm"
                onClick={() => {
                  if (!nativeOpen("storage")) nativeToast("Disponibile solo nell'app Android installata");
                }}
              >
                Impostazioni archiviazione
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => void nativeOpen("apps")}>
                Elenco app
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => void nativeOpen("battery")}>
                Batteria
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => void nativeOpen("data")}>
                Consumo dati
              </button>
            </div>
          </div>
        ) : null}
        <div className="btn-row">
          <button className="btn btn-ghost" onClick={() => void analyse()}>
            Ripeti analisi
          </button>
          <button className="btn" onClick={() => go("sweep")}>
            Apri il piano <IconArrow style={{ width: 15, height: 15 }} />
          </button>
        </div>
      </div>

      <div className="score-row">
        <Score label="Velocità percepita" value={report.scores.speed} hint="Stima dalla categoria del dispositivo" />
        <Score
          label="Margine di archiviazione"
          value={report.scores.storage}
          hint={report.storage.quotaBytes ? "Calcolato dalla quota reale di questa app" : "Quota non disponibile"}
        />
        <Score label="Igiene di sicurezza" value={report.scores.privacy} hint="Vault e backup configurati" />
      </div>

      <div className="section">
        <div className="section-head">
          <h2>Il dispositivo, misurato</h2>
          <p>Solo dati che il browser espone</p>
        </div>
        <div className="panel" style={{ padding: "4px 18px" }}>
          {report.findings.map((finding) => (
            <div className="copy-row" key={finding.id}>
              <span className={`dot ${finding.status}`} aria-hidden="true" />
              <div>
                <div style={{ fontWeight: 500 }}>
                  {finding.label}
                  {finding.measured ? (
                    <span className="tag" style={{ marginLeft: 8 }}>
                      misurato
                    </span>
                  ) : null}
                </div>
                <div className="small muted" style={{ marginTop: 2 }}>
                  {finding.detail}
                </div>
              </div>
              <span className="small num" style={{ textAlign: "right", maxWidth: 190 }}>
                {finding.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="section cols">
        <div>
          <div className="section-head">
            <h2>Cosa lo rallenta</h2>
            <p>Cause tipiche, pesate</p>
          </div>
          <div className="panel" style={{ padding: "16px 18px" }}>
            <div className="bar-list">
              {report.buckets.map((bucket) => (
                <div key={bucket.id}>
                  <div className="bar-head">
                    <span>{bucket.label}</span>
                    <span className="num muted">{Math.round(bucket.share)}%</span>
                  </div>
                  <div className="bar" aria-hidden="true">
                    <div style={{ width: `${bucket.share}%` }} />
                  </div>
                  <p className="hint" style={{ marginTop: 4, marginBottom: 12 }}>
                    {bucket.note}
                  </p>
                </div>
              ))}
            </div>
            <p className="hint" style={{ borderTop: "1px solid var(--line-soft)", paddingTop: 12 }}>
              Le percentuali sono le cause più comuni per {report.isMobile ? "telefoni e tablet" : "computer"}, non una
              misura del tuo carico di CPU. Servono a ordinare le pulizie, non a diagnosticare un guasto.
            </p>
          </div>
        </div>

        <div>
          <div className="section-head">
            <h2>Cosa il browser non può toccare</h2>
            <p>E chi può farlo</p>
          </div>
          <div className="panel" style={{ padding: "4px 18px" }}>
            {report.apiSupport.map((row) => (
              <div className="copy-row" key={row.label}>
                <span className={`dot ${row.ok ? "ok" : "bad"}`} aria-hidden="true" />
                <div>
                  <div style={{ fontWeight: 500 }}>{row.label}</div>
                  <div className="small muted">{row.note}</div>
                </div>
                <span className="tag">{row.ok ? "disponibile" : "bloccato"}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="section">
        <div className="section-head">
          <h2>Cosa pulire, in ordine</h2>
          <p>{report.advice.length} azioni</p>
        </div>
        <div className="advice-list">
          {report.advice.map((item, index) => (
            <article className="advice" key={item.id}>
              <div className="advice-rank">{String(index + 1).padStart(2, "0")}</div>
              <div>
                <h3>
                  {item.title}
                  <span className={`tag ${item.impact === "high" ? "coral" : ""}`}>
                    {item.impact === "high" ? "più spazio" : item.impact === "medium" ? "utile" : "facile"}
                  </span>
                  {item.estimatedGb ? (
                    <span className="tag">~{item.estimatedGb} GB</span>
                  ) : null}
                </h3>
                <p className="small" style={{ color: "var(--ink-soft)", marginTop: 4 }}>
                  {item.why}
                </p>
                <p className="small" style={{ marginTop: 4 }}>
                  <strong>Come:</strong> {item.action}
                </p>
                {item.view === "guide" && report.native && item.id.startsWith("native") ? (
                  <button
                    className="btn btn-sm"
                    style={{ marginTop: 8 }}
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
                    style={{ marginTop: 8 }}
                    onClick={() => go(item.view as View)}
                  >
                    Vai a {labelFor(item.view)} <IconArrow style={{ width: 13, height: 13 }} />
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="callout" style={{ marginTop: 24 }}>
        <strong>Prossimo passo:</strong> il referto è solo informativo finché non apri il piano.
        Lì scegli le voci, vedi lo spazio che recuperi e scansiona una cartella per trovare i
        duplicati veri.{" "}
        <button className="btn-quiet" onClick={() => go("sweep")}>
          Apri Sweep
        </button>
      </div>
    </div>
  );
}

function labelFor(view: string): string {
  return { sweep: "Sweep", vault: "Vault", guide: "Guida", sync: "Sync", apps: "Apps" }[view] ?? view;
}

function Score({ label, value, hint }: { label: string; value: number; hint: string }) {
  const tone = value >= 70 ? "var(--petrol-mid)" : value >= 45 ? "var(--amber)" : "var(--reclaim)";
  return (
    <div className="score">
      <div className="score-top">
        <span className="eyebrow">{label}</span>
        <span className="score-num num" style={{ color: tone }}>
          {value}
        </span>
      </div>
      <div className="bar" aria-hidden="true">
        <div style={{ width: `${value}%`, background: tone }} />
      </div>
      <p className="hint">{hint}</p>
    </div>
  );
}
