import { useEffect, useMemo, useRef, useState } from "react";
import {
  IconCheck,
  IconDownload,
  IconFile,
  IconTrash,
  IconUpload,
  IconWarn,
} from "../components/icons";
import { formatBytes, formatGb } from "../lib/format";
import { readJson, storageKeys, writeJson } from "../lib/storage";
import {
  CLEANUP_STEPS,
  analyseFiles,
  collectDroppedFiles,
  defaultPlan,
  makeScannedFile,
  planTotal,
  type Plan,
  type ScanReport,
} from "../lib/sweep";
import { detectedStorage, type DeviceReport } from "../lib/diagnostics";
import type { View } from "../App";

type SavedSweep = { plan: Plan; skipped: string[] };

function loadSweep(): SavedSweep {
  const saved = readJson<Partial<SavedSweep>>(storageKeys.capacity, {});
  return {
    plan: { ...defaultPlan(), ...(saved.plan ?? {}) },
    skipped: saved.skipped ?? [],
  };
}

export function SweepView({
  go,
  report: device,
}: {
  go: (view: View) => void;
  report: DeviceReport | null;
}) {
  const initial = useRef(loadSweep()).current;
  const measured = detectedStorage(device);
  const hasMeasured = measured.source !== "none";
  const [plan, setPlan] = useState<Plan>(initial.plan);
  const [skipped, setSkipped] = useState<Set<string>>(new Set(initial.skipped));
  const [report, setReport] = useState<ScanReport | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanLabel, setScanLabel] = useState("");
  const [hot, setHot] = useState(false);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  const reclaim = planTotal(plan, skipped);

  useEffect(() => {
    writeJson(storageKeys.capacity, {
      plan,
      skipped: [...skipped],
    });
  }, [plan, skipped]);

  useEffect(() => {
    const el = folderInput.current;
    if (el) {
      el.setAttribute("webkitdirectory", "");
      el.setAttribute("directory", "");
    }
  }, []);

  const toggleStep = (id: string) => {
    setSkipped((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const setSize = (id: string, gb: number) => {
    setPlan((prev) => ({ ...prev, [id]: Math.max(0, gb) }));
  };

  async function runScan(files: File[]) {
    if (files.length === 0) return;
    setScanning(true);
    setScanLabel(`Reading ${files.length.toLocaleString()} files…`);
    await new Promise((r) => setTimeout(r, 30));
    const scanned = files.map((f) => makeScannedFile(f));
    const result = analyseFiles(scanned);
    setReport(result);
    setRemoved(new Set());
    setScanning(false);
    setScanLabel("");
  }

  const handleDrop = async (event: React.DragEvent) => {
    event.preventDefault();
    setHot(false);
    const files = await collectDroppedFiles(event.dataTransfer, (count) =>
      setScanLabel(`Reading ${count.toLocaleString()} files…`),
    );
    await runScan(files);
  };

  const visibleDuplicates = useMemo(
    () => (report ? report.duplicates.filter((g) => !removed.has(g.key)) : []),
    [report, removed],
  );
  const visibleBig = useMemo(
    () => (report ? report.bigFiles.filter((f) => !removed.has(f.id)) : []),
    [report, removed],
  );
  const reclaimableFound = useMemo(() => {
    if (!report) return 0;
    const dupes = visibleDuplicates.reduce((sum, g) => sum + g.reclaimable, 0);
    const big = visibleBig.filter((f) => f.size > 50 * 1024 * 1024).reduce((s, f) => s + f.size, 0);
    return dupes + big;
  }, [report, visibleDuplicates, visibleBig]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Find the space first.</h1>
          <p className="lede">
            Pick what you are willing to clear, and the plan shows what your phone looks like
            afterwards. Then scan a folder here to see the actual duplicates and heavy files before
            you delete anything.
          </p>
        </div>
        <button className="btn" onClick={() => document.getElementById("scanner")?.scrollIntoView({ behavior: "smooth" })}>
          Scan my files
        </button>
      </div>

      <section className="band" aria-label="Spazio misurato">
        <div className="band-top">
          <div>
            <div className="eyebrow">Recuperabili con il piano qui sotto</div>
            <div className="readout">
              <span className="readout-big num">{formatGb(reclaim).replace(" GB", "")}</span>
              <span className="readout-unit">GB</span>
            </div>
            <p className="readout-label">
              {hasMeasured ? (
                <>
                  Su {Math.round(measured.capacityGb)} GB, {formatGb(measured.usedGb)} occupati e{" "}
                  <strong>{formatGb(Math.max(0, measured.capacityGb - measured.usedGb))} liberi</strong>{" "}
                  adesso. Il piano ne libera altri{" "}
                  <strong>{formatGb(reclaim)}</strong>.
                </>
              ) : (
                <>
                  Scegli le pulizie qui sotto: vedrai quanto liberi. Lo spazio del disco su questo
                  sistema non è leggibile, quindi non mostro una barra con numeri inventati.
                </>
              )}
            </p>
          </div>
          <div className="band-side">
            {hasMeasured ? (
              <div className="auto-read">
                <span className="tag coral">letto dal dispositivo</span>
                <span>
                  <strong className="num">{Math.round(measured.capacityGb)} GB</strong> di capacità ·{" "}
                  <strong className="num">{formatGb(measured.usedGb)}</strong> occupati
                </span>
                <span className="small muted">Da {measured.label}</span>
                <span className="small muted">
                  Per cambiare questi numeri rifai l'analisi: non c'è un cursore.
                </span>
              </div>
            ) : (
              <div className="auto-read">
                <span className="tag">nessuna lettura</span>
                <span>I GB del disco non sono esposti a questa app.</span>
                <span className="small muted">Vedi la guida per i tocchi esatti nelle Impostazioni.</span>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="section cols" id="plan">
        <div>
          <div className="section-head">
            <h2>Cleanup plan</h2>
            <p>Untick anything you want to keep. Sizes are typical, not measured.</p>
          </div>
          <div className="panel">
            {CLEANUP_STEPS.map((step) => {
              const on = !skipped.has(step.id);
              return (
                <div className={`plan-row${on ? " on" : ""}`} key={step.id}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggleStep(step.id)}
                      aria-label={`Include ${step.label}`}
                    />
                  </label>
                  <div>
                    <div className="plan-name">{step.label}</div>
                    <div className="plan-note">{step.note}</div>
                  </div>
                  <div className="size-input">
                    <input
                      type="number"
                      min={0}
                      max={step.maxGb}
                      step={0.1}
                      value={plan[step.id]}
                      disabled={!on}
                      onChange={(event) => setSize(step.id, Number(event.target.value))}
                      aria-label={`${step.label} size in gigabytes`}
                    />
                    <span>GB</span>
                  </div>
                </div>
              );
            })}
            <div className="plan-total">
              <span>
                {CLEANUP_STEPS.length - skipped.size} of {CLEANUP_STEPS.length} steps selected
              </span>
              <strong className="num">{formatGb(reclaim)}</strong>
            </div>
          </div>
          <div className="btn-row" style={{ marginTop: 14 }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setPlan(defaultPlan());
                setSkipped(new Set());
              }}
            >
              Reset plan
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => go("guide")}>
              Show me how to do this
            </button>
          </div>
        </div>

        <div id="scanner">
          <div className="section-head">
            <h2>Scan a folder</h2>
            <p>Runs on this device</p>
          </div>
          <div
            className={`drop${hot ? " hot" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setHot(true);
            }}
            onDragLeave={() => setHot(false)}
            onDrop={handleDrop}
          >
            <h3>Drop a folder from your computer</h3>
            <p>
              Photos, Downloads, or a phone backup. Files are read locally in the browser and
              nothing is uploaded. Remove the duplicates yourself, then copy the cleaned folder
              back.
            </p>
            <div className="btn-row" style={{ justifyContent: "center" }}>
              <button
                className="btn btn-coral"
                onClick={() => folderInput.current?.click()}
                disabled={scanning}
              >
                <IconUpload /> Choose folder
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => fileInput.current?.click()}
                disabled={scanning}
              >
                Choose files
              </button>
            </div>
            <input
              ref={folderInput}
              type="file"
              multiple
              hidden
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                void runScan(files);
                event.target.value = "";
              }}
            />
            <input
              ref={fileInput}
              type="file"
              multiple
              hidden
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                void runScan(files);
                event.target.value = "";
              }}
            />
          </div>

          {scanning ? (
            <div style={{ marginTop: 14 }}>
              <div className="small muted">{scanLabel || "Scanning…"}</div>
              <div className="progress">
                <div style={{ width: "70%" }} />
              </div>
            </div>
          ) : null}

          {report ? (
            <div className="scan-results">
              <div className="panel">
                <div className="stat-grid">
                  <div className="stat">
                    <div className="stat-num">{formatBytes(report.totalBytes)}</div>
                    <div className="stat-label">
                      across {report.totalCount.toLocaleString()} files
                    </div>
                  </div>
                  <div className="stat">
                    <div className="stat-num" style={{ color: "var(--reclaim)" }}>
                      {formatBytes(visibleDuplicates.reduce((s, g) => s + g.reclaimable, 0))}
                    </div>
                    <div className="stat-label">
                      in {visibleDuplicates.length} duplicate{" "}
                      {visibleDuplicates.length === 1 ? "group" : "groups"}
                    </div>
                  </div>
                  <div className="stat">
                    <div className="stat-num">{report.screenshots.count}</div>
                    <div className="stat-label">
                      screenshots, {formatBytes(report.screenshots.bytes)}
                    </div>
                  </div>
                  <div className="stat">
                    <div className="stat-num">{report.oldMedia.count}</div>
                    <div className="stat-label">
                      media older than a year, {formatBytes(report.oldMedia.bytes)}
                    </div>
                  </div>
                </div>
              </div>

              {reclaimableFound > 0 ? (
                <p className="small muted" style={{ marginTop: 12 }}>
                  You could clear{" "}
                  <strong style={{ color: "var(--ink)" }}>{formatBytes(reclaimableFound)}</strong>{" "}
                  from this folder by deleting duplicate copies and the heaviest files. Vault files
                  you remove from disk stay available in{" "}
                  <button className="btn-quiet" onClick={() => go("vault")}>
                    the vault
                  </button>
                  .
                </p>
              ) : null}

              <div className="panel" style={{ marginTop: 16 }}>
                <div className="panel-head">
                  <h3>Duplicate groups</h3>
                  <span className="small">
                    {visibleDuplicates.length === 0 ? "None left" : "Same name and size"}
                  </span>
                </div>
                {visibleDuplicates.length === 0 ? (
                  <p className="small muted" style={{ padding: "16px" }}>
                    No duplicate copies in this set. Keep the folder, or look at the big files
                    below.
                  </p>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>File</th>
                          <th className="num">Copies</th>
                          <th className="num">Each</th>
                          <th className="num">Could free</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {visibleDuplicates.slice(0, 40).map((group) => (
                          <tr key={group.key}>
                            <td>
                              <div className="item-title" style={{ fontSize: 13 }}>
                                {group.name}
                              </div>
                              <div className="item-sub">{group.files[0]?.path}</div>
                            </td>
                            <td className="num">{group.files.length}</td>
                            <td className="num">{formatBytes(group.size)}</td>
                            <td className="num">
                              <span className="tag coral">{formatBytes(group.reclaimable)}</span>
                            </td>
                            <td className="num">
                              <button
                                className="btn-quiet"
                                onClick={() =>
                                  setRemoved((prev) => new Set(prev).add(group.key))
                                }
                                title="Mark the extra copies as handled"
                              >
                                Handled
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="panel" style={{ marginTop: 16 }}>
                <div className="panel-head">
                  <h3>Heaviest files</h3>
                  <span className="small">Largest 12</span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>File</th>
                        <th>Kind</th>
                        <th className="num">Size</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {visibleBig.map((file) => (
                        <tr key={file.id}>
                          <td>
                            <div className="item-title" style={{ fontSize: 13 }}>
                              {file.name}
                            </div>
                            <div className="item-sub">{file.path}</div>
                          </td>
                          <td>
                            <span className="tag">{file.category}</span>
                          </td>
                          <td className="num">{formatBytes(file.size)}</td>
                          <td className="num">
                            <button
                              className="btn-quiet"
                              onClick={() => setRemoved((prev) => new Set(prev).add(file.id))}
                            >
                              Handled
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="btn-row" style={{ marginTop: 14 }}>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setRemoved(new Set());
                  }}
                >
                  <IconTrash style={{ width: 14, height: 14 }} /> Reset handled marks
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    const rows = [
                      ["file", "path", "size_bytes", "category"],
                      ...report.files.map((f) => [f.name, f.path, String(f.size), f.category]),
                    ];
                    const csv = rows
                      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
                      .join("\n");
                    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "tidy-scan.csv";
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 3000);
                  }}
                >
                  <IconDownload style={{ width: 14, height: 14 }} /> Export CSV
                </button>
              </div>

              <div className="warn-strip" style={{ marginTop: 16 }}>
                <strong>This does not delete anything.</strong> Browsers cannot remove files from
                your disk. Browsers also cannot open your phone's photo library, so move a phone
                backup to a computer first, or use the step-by-step guide to clear space on the
                phone itself.
              </div>
            </div>
          ) : null}

          <div className="callout" style={{ marginTop: 18 }}>
            <strong>The honest limit:</strong> no website can read your phone's passkeys or delete
            its files. For that, this app gives you an encrypted vault plus the exact taps to clean
            up on iOS or Android.{" "}
            <button className="btn-quiet" onClick={() => go("guide")}>
              Open the guide
            </button>
          </div>
          <div className="btn-row" style={{ marginTop: 12 }}>
            <span className="small muted">
              <IconCheck style={{ width: 13, height: 13, verticalAlign: "-2px" }} /> Nothing leaves
              this browser during a scan.
            </span>
            <span className="small muted">
              <IconFile style={{ width: 13, height: 13, verticalAlign: "-2px" }} /> Up to 6,000
              files per scan
            </span>
            <span className="small muted">
              <IconWarn style={{ width: 13, height: 13, verticalAlign: "-2px" }} /> Encrypted files
              are not deduplicated
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
