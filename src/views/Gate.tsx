import { useEffect, useState } from "react";
import { AnalyseButton } from "../components/AnalyseButton";
import { IconArrow, IconCheck, IconClock, IconShield, IconWarn } from "../components/icons";
import { runDeviceCheck, detectedStorage, type DeviceReport } from "../lib/diagnostics";
import { formatGb } from "../lib/format";

const STEPS = [
  "Leggo il profilo del dispositivo",
  "Misuro lo spazio disponibile",
  "Controllo cosa permette il sistema",
  "Peso le cause più comuni",
  "Preparo il referto",
];

/**
 * The first screen and the only thing a first-time visitor can use.
 * Everything else in the app is rendered behind a blur until a report exists,
 * so the analysis is impossible to skip or miss.
 */
export function Gate({
  report,
  onDone,
}: {
  report: DeviceReport | null;
  onDone: (report: DeviceReport) => void;
}) {
  const [phase, setPhase] = useState<"idle" | "scanning">("idle");
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<DeviceReport | null>(null);
  const measured = detectedStorage(report);
  const hasNumbers = measured.source !== "none" && measured.capacityGb > 0;

  // Advance the visible phases on a timer, and only finish once both the real
  // reading is done and the phases have played: the scan is never a fake spinner
  // that ends before the work does.
  useEffect(() => {
    if (phase !== "scanning") return;
    if (step < STEPS.length) {
      const timer = setTimeout(() => setStep((s) => s + 1), 300);
      return () => clearTimeout(timer);
    }
    if (!result) return;
    const timer = setTimeout(() => {
      onDone(result);
      setPhase("idle");
      setResult(null);
    }, 220);
    return () => clearTimeout(timer);
  }, [phase, step, result, onDone]);

  async function analyse() {
    setError("");
    setResult(null);
    setStep(0);
    setPhase("scanning");
    try {
      const next = await runDeviceCheck();
      setResult(next);
    } catch {
      setError(
        "Non sono riuscito a leggere il dispositivo. Riprova: se succede ancora, apri Tidy in Chrome o Safari.",
      );
      setPhase("idle");
    }
  }

  const progress = Math.round((Math.min(step, STEPS.length) / STEPS.length) * 100);

  return (
    <div className="gate-card">
      <img className="gate-logo" src="./logo.svg" alt="" width={72} height={72} />
      <div className="eyebrow">Prima di tutto</div>
      <h1>
        Dimmi com'è messo
        <br />
        questo dispositivo.
      </h1>
      <p className="gate-lede">
        Tidy non parte da numeri inventati. Legge lo spazio vero, la memoria e la batteria, poi ti
        mostra cosa pesa e come si risolve. Un clic, circa due secondi.
      </p>

      {phase === "scanning" ? (
        <div className="gate-scan" role="status" aria-live="polite">
          <div className="scan-track" aria-hidden="true">
            <div className="scan-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="scan-percent num">{progress}%</div>
          <ul className="scan-steps">
            {STEPS.map((label, index) => (
              <li key={label} className={index < step ? "done" : index === step ? "active" : ""}>
                {index < step ? (
                  <IconCheck style={{ width: 13, height: 13 }} />
                ) : (
                  <IconClock style={{ width: 13, height: 13 }} />
                )}
                {label}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <AnalyseButton onClick={() => void analyse()} label="Analizza questo dispositivo" />
      )}

      {hasNumbers ? (
        <p className="gate-known small">
          Ultima lettura: <strong className="num">{formatGb(measured.usedGb)}</strong> occupati su{" "}
          <strong className="num">{Math.round(measured.capacityGb)} GB</strong> · {measured.label}
        </p>
      ) : null}

      {error ? (
        <p className="gate-error small" role="alert">
          <IconWarn style={{ width: 14, height: 14, verticalAlign: "-2px" }} /> {error}
        </p>
      ) : null}

      <div className="gate-foot">
        <span>
          <IconShield style={{ width: 13, height: 13, verticalAlign: "-2px" }} /> Niente esce da
          questo dispositivo
        </span>
        <span>
          <IconArrow style={{ width: 13, height: 13, verticalAlign: "-2px" }} /> Dopo l'analisi: cause,
          grafico, rimedi
        </span>
      </div>
    </div>
  );
}
