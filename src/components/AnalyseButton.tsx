import { IconPhone } from "./icons";

export function AnalyseButton({
  onClick,
  label = "Analizza questo dispositivo",
  size = "lg",
  busy = false,
  tone = "coral",
}: {
  onClick: () => void;
  label?: string;
  size?: "lg" | "md";
  busy?: boolean;
  tone?: "coral" | "petrol";
}) {
  return (
    <button
      className={`analyse-btn ${size} ${tone}${busy ? " busy" : ""}`}
      onClick={onClick}
      disabled={busy}
      aria-busy={busy}
    >
      <span className="analyse-icon" aria-hidden="true">
        <IconPhone />
      </span>
      <span className="analyse-text">
        <strong>{label}</strong>
        <small>
          {busy ? "Lettura in corso, non chiudere" : "Legge spazio, RAM, batteria e app di questo dispositivo"}
        </small>
      </span>
    </button>
  );
}
