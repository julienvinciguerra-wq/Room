import { useEffect, useState } from "react";
import { AnalyseButton } from "./AnalyseButton";
import { IconArrow } from "./icons";
import type { DeviceReport } from "../lib/diagnostics";
import { detectedStorage } from "../lib/diagnostics";
import { formatGb, pct } from "../lib/format";

/**
 * A real donut, drawn from the measured numbers only. No measured storage,
 * no chart: the alternative would be inventing GB, which this app refuses to do.
 */
export function StorageDonut({
  report,
  reclaimGb,
}: {
  report: DeviceReport;
  reclaimGb: number;
}) {
  const measured = detectedStorage(report);
  const [drawn, setDrawn] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setDrawn(1), 80);
    return () => clearTimeout(timer);
  }, [report.checkedAt]);

  if (measured.source === "none" || measured.capacityGb <= 0) {
    return (
      <div className="donut-empty">
        <p className="small">
          <strong>Questo sistema non espone lo spazio libero a una pagina web.</strong> Su iPhone,
          iPad e nel browser i numeri del disco restano nascosti per scelta di Apple e Google: non
          posso né leggerli né inventarli.
        </p>
        <p className="small muted" style={{ marginTop: 8 }}>
          Il piano qui sotto ti dice comunque quanto puoi liberare con le pulizie consigliate. Per i
          GB veri: Impostazioni → Generali → Spazio del dispositivo (iOS) o Impostazioni →
          Archiviazione (Android).
        </p>
      </div>
    );
  }

  const capacity = measured.capacityGb;
  const used = Math.min(measured.usedGb, capacity);
  const reclaim = Math.min(reclaimGb, used);
  const free = Math.max(0, capacity - used);

  const R = 54;
  const C = 2 * Math.PI * R;
  const usedLen = (pct(used, capacity) / 100) * C;
  const reclaimLen = (pct(reclaim, capacity) / 100) * C;

  return (
    <div className="donut-wrap">
      <div className="donut">
        <svg viewBox="0 0 140 140" role="img" aria-label={`${formatGb(used)} occupati su ${Math.round(capacity)} GB, ${formatGb(free)} liberi, ${formatGb(reclaim)} recuperabili`}>
          <circle cx="70" cy="70" r={R} className="donut-track" />
          <circle
            cx="70"
            cy="70"
            r={R}
            className="donut-used"
            strokeDasharray={`${usedLen * drawn} ${C}`}
            transform="rotate(-90 70 70)"
          />
          <circle
            cx="70"
            cy="70"
            r={R}
            className="donut-reclaim"
            strokeDasharray={`${reclaimLen * drawn} ${C}`}
            strokeDashoffset={-usedLen * drawn}
            transform="rotate(-90 70 70)"
          />
        </svg>
        <div className="donut-core">
          <span className="num">{Math.round(capacity)}</span>
          <span className="donut-unit">GB totali</span>
        </div>
      </div>

      <div className="donut-legend">
        <div>
          <i className="swatch used" />
          <span>Occupati</span>
          <strong className="num">{formatGb(used)}</strong>
        </div>
        <div>
          <i className="swatch plan" />
          <span>Recuperabili col piano</span>
          <strong className="num">{formatGb(reclaim)}</strong>
        </div>
        <div>
          <i className="swatch free" />
          <span>Liberi adesso</span>
          <strong className="num">{formatGb(free)}</strong>
        </div>
        <p className="hint" style={{ gridColumn: "1 / -1", marginTop: 4 }}>
          Letto da {measured.label}
          {measured.source === "browser-quota"
            ? " — è la quota che il browser concede a Tidy, non l'intero disco del telefono."
            : "."}
        </p>
      </div>
    </div>
  );
}

/** The one thing a returning visitor sees above the report: re-run the button. */
export function RerunBar({
  report,
  onScan,
  scanning,
}: {
  report: DeviceReport;
  onScan: () => void;
  scanning: boolean;
}) {
  const measured = detectedStorage(report);
  return (
    <div className="rerun">
      <div className="rerun-copy">
        <span className="tag">letto da questo dispositivo</span>
        <span className="small">
          {new Date(report.checkedAt).toLocaleString("it-IT", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
          {measured.source !== "none" ? ` · ${measured.label}` : ""}
        </span>
      </div>
      <AnalyseButton
        onClick={onScan}
        busy={scanning}
        size="md"
        tone="petrol"
        label={scanning ? "Analisi in corso…" : "Rifai l'analisi"}
      />
      <p className="rerun-note small muted">
        I numeri cambiano solo quando li rileggi davvero <IconArrow style={{ width: 12, height: 12, verticalAlign: "-1px" }} />
      </p>
    </div>
  );
}
