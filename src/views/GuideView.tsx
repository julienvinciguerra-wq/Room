import { useEffect, useState } from "react";
import { IconArrow, IconLock, IconPhone, IconShield } from "../components/icons";
import { GUIDES, GUIDE_PROGRESS_KEY, guidePotential, type Guide } from "../lib/guides";
import { readJson, writeJson } from "../lib/storage";
import type { View } from "../App";

type Progress = Record<string, string[]>;

export function GuideView({ go }: { go: (view: View) => void }) {
  const [device, setDevice] = useState<Guide["id"]>("iphone");
  const [progress, setProgress] = useState<Progress>(() => readJson(GUIDE_PROGRESS_KEY, {}));
  const guide = GUIDES.find((g) => g.id === device) ?? GUIDES[0];

  useEffect(() => {
    writeJson(GUIDE_PROGRESS_KEY, progress);
  }, [progress]);

  const done = new Set(progress[device] ?? []);
  const toggle = (id: string) =>
    setProgress((prev) => {
      const current = new Set(prev[device] ?? []);
      if (current.has(id)) current.delete(id);
      else current.add(id);
      return { ...prev, [device]: [...current] };
    });

  const percent = Math.round((done.size / guide.steps.length) * 100);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Clean the phone itself.</h1>
          <p className="lede">
            The web app can analyse folders and hold your secrets, but only your phone can delete
            its own files. These are the real taps, in the order that frees the most space with the
            least regret.
          </p>
        </div>
        <div className="seg" role="group" aria-label="Choose your phone">
          {GUIDES.map((g) => (
            <button
              key={g.id}
              aria-pressed={device === g.id}
              onClick={() => setDevice(g.id)}
              type="button"
            >
              {g.name}
            </button>
          ))}
        </div>
      </div>

      <div className="guide-summary">
        <div>
          <div className="eyebrow">Steps complete</div>
          <div className="big num">{percent}%</div>
        </div>
        <div className="small muted" style={{ maxWidth: 300 }}>
          {done.size} of {guide.steps.length} done. Typical result: {guidePotential(device)} freed,
          with your logins and passkeys still intact.
        </div>
        <div className="btn-row" style={{ marginLeft: "auto" }}>
          <button className="btn btn-ghost btn-sm" onClick={() => go("vault")}>
            <IconLock style={{ width: 14, height: 14 }} /> Back up what matters first
          </button>
        </div>
      </div>

      <div className="progress" style={{ marginTop: 0, marginBottom: 22 }}>
        <div style={{ width: `${percent}%` }} />
      </div>

      <div className="steps">
        {guide.steps.map((step, index) => {
          const isDone = done.has(step.id);
          return (
            <article className={`step${isDone ? " done" : ""}`} key={step.id}>
              <div className="step-num">{String(index + 1).padStart(2, "0")}</div>
              <div className="step-main">
                <h3>
                  <label className="check" style={{ gap: 9 }}>
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => toggle(step.id)}
                      aria-label={`Mark “${step.title}” complete`}
                    />
                    <span>{step.title}</span>
                  </label>
                </h3>
                <div className="step-body">
                  {step.path ? <p style={{ marginBottom: 6 }}><span className="path">{step.path}</span></p> : null}
                  {step.body.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                  {step.win ? <span className="step-win">Frees {step.win}</span> : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="section cols">
        <div className="panel" style={{ padding: "16px 18px", borderRadius: 8 }}>
          <h3 style={{ fontSize: 17, marginBottom: 8 }}>
            <IconPhone style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> What a website
            cannot do
          </h3>
          <p className="small muted" style={{ lineHeight: 1.6 }}>
            Your phone's filesystem and keychain are not exposed to web pages, by design. That is
            why this app splits the job: the website analyses folders you hand it and stores secrets
            safely; the phone does the deleting. Any site claiming to clean your whole phone from a
            browser is asking for permissions it should not have.
          </p>
        </div>
        <div className="panel" style={{ padding: "16px 18px", borderRadius: 8 }}>
          <h3 style={{ fontSize: 17, marginBottom: 8 }}>
            <IconShield style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> Keep the checklist
          </h3>
          <p className="small muted" style={{ marginBottom: 12 }}>
            Progress is saved in this browser, so you can leave and come back mid-clean.
          </p>
          <div className="btn-row">
            <button className="btn btn-ghost btn-sm" onClick={() => setProgress({ ...progress, [device]: [] })}>
              Reset this phone
            </button>
            <button className="btn btn-sm" onClick={() => go("sync")}>
              Then set up sync <IconArrow style={{ width: 14, height: 14 }} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
