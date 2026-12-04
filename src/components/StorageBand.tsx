import { useState } from "react";
import { formatGb, pct } from "../lib/format";
import { IconArrow } from "./icons";

const CAPACITIES = [64, 128, 256, 512];

export function StorageBand({
  capacityGb,
  usedGb,
  reclaimGb,
  onCapacity,
  onUsed,
  measured,
}: {
  capacityGb: number;
  usedGb: number;
  reclaimGb: number;
  onCapacity: (gb: number) => void;
  onUsed: (gb: number) => void;
  measured?: { capacityGb: number; usedGb: number; label: string } | null;
}) {
  const [manual, setManual] = useState(false);
  const auto = Boolean(measured) && !manual;
  const used = Math.min(usedGb, capacityGb);
  const after = Math.max(0, used - reclaimGb);
  const currentlyFree = Math.max(0, capacityGb - used);
  const afterFree = Math.max(0, capacityGb - after);
  const usedPct = pct(used, capacityGb);
  const reclaimPct = pct(Math.min(reclaimGb, used), capacityGb);

  return (
    <section className="band" aria-label="Storage estimate">
      <div className="band-top">
        <div>
          <div className="eyebrow">Reclaimable with the plan below</div>
          <div className="readout">
            <span className="readout-big num">{formatGb(reclaimGb).replace(" GB", "")}</span>
            <span className="readout-unit">GB</span>
          </div>
          <p className="readout-label">
            On a {capacityGb} GB phone that is <strong>{formatGb(currentlyFree)} free</strong> now,
            and <strong>{formatGb(afterFree)} free</strong> after you work through it.
          </p>
        </div>
        <div className="band-side">
          {auto ? (
            <div className="auto-read">
              <span className="tag coral">rilevato</span>
              <span>
                <strong className="num">{capacityGb} GB</strong> di capacità ·{" "}
                <strong className="num">{formatGb(used)}</strong> occupati
              </span>
              <span className="small muted">Da {measured?.label}</span>
              <button className="btn-quiet" onClick={() => setManual(true)}>
                Modifica
              </button>
            </div>
          ) : (
            <>
          <div className="band-control-label">
            <span>Phone capacity</span>
          </div>
          <div className="capacity-chips" role="group" aria-label="Phone capacity">
            {CAPACITIES.map((gb) => (
              <button
                key={gb}
                className="chip"
                aria-pressed={capacityGb === gb}
                onClick={() => onCapacity(gb)}
              >
                {gb} GB
              </button>
            ))}
          </div>
          <label className="band-control-label" htmlFor="used-range">
            <span>Space in use</span>
            <span className="num">
              {formatGb(used)} / {capacityGb} GB
            </span>
          </label>
          <input
            id="used-range"
            type="range"
            min={0}
            max={capacityGb}
            step={0.5}
            value={used}
            onChange={(event) => onUsed(Number(event.target.value))}
            aria-label="Space currently in use, in gigabytes"
          />
            </>
          )}
        </div>
      </div>

      <div className="meter">
        <div
          className="meter-track"
          role="img"
          aria-label={`${formatGb(used)} used, ${formatGb(reclaimGb)} reclaimable, ${formatGb(afterFree)} free after cleanup`}
        >
          <div className="meter-used" style={{ width: `${usedPct}%` }}>
            {[25, 50, 75].map((tick) => (
              <span key={tick} className="meter-tick" style={{ left: `${tick}%` }} />
            ))}
          </div>
          <div
            className="meter-reclaim"
            style={{ width: `${reclaimPct}%` }}
            title={`${formatGb(reclaimGb)} reclaimable`}
          />
        </div>
        <div className="meter-scale" aria-hidden="true">
          <span>0</span>
          <span>{Math.round(capacityGb / 4)} GB</span>
          <span>{Math.round(capacityGb / 2)} GB</span>
          <span>{formatGb((capacityGb * 3) / 4)}</span>
          <span>{capacityGb} GB</span>
        </div>
        <div className="legend">
          <span>
            <i className="swatch" /> In use {formatGb(used)}
          </span>
          <span>
            <i className="swatch hatch" /> This plan {formatGb(reclaimGb)}
          </span>
          <span>
            <i className="swatch free" /> Free after {formatGb(afterFree)}
          </span>
        </div>
      </div>

      <div className="band-foot">
        <span>
          Estimates only. Your phone reports the real numbers in Settings, and you delete files
          there, not here.
        </span>
        <button
          className="btn-quiet"
          onClick={() => {
            document.getElementById("plan")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        >
          Adjust the plan <IconArrow style={{ width: 14, height: 14 }} />
        </button>
      </div>
    </section>
  );
}
