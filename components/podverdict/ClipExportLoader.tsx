"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

const EXPORT_STAGES = [
  "Preparing clip timeline",
  "Downloading source segment",
  "Burning captions & quote styling",
  "Cropping frame & mixing audio",
  "Encoding MP4",
] as const;

type Props = {
  open: boolean;
  momentTime?: string;
  momentLabel?: string;
  aspectLabel?: string;
};

export function ClipExportLoader({
  open,
  momentTime,
  momentLabel,
  aspectLabel,
}: Props) {
  const [stageIndex, setStageIndex] = useState(0);
  const [progress, setProgress] = useState(6);

  useEffect(() => {
    if (!open) {
      setStageIndex(0);
      setProgress(6);
      return;
    }
    const stageTimer = setInterval(() => {
      setStageIndex((i) => Math.min(i + 1, EXPORT_STAGES.length - 1));
    }, 4200);
    const progressTimer = setInterval(() => {
      setProgress((p) => {
        if (p >= 94) return p;
        const bump = p < 35 ? 2.8 : p < 70 ? 1.4 : 0.35;
        return Math.min(94, p + bump);
      });
    }, 350);
    return () => {
      clearInterval(stageTimer);
      clearInterval(progressTimer);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="pv-filmora-export-overlay"
      role="dialog"
      aria-modal="true"
      aria-busy="true"
      aria-labelledby="pv-filmora-export-title"
    >
      <div className="pv-filmora-export-modal">
        <div className="pv-filmora-export-icon" aria-hidden>
          <Loader2 size={30} className="pv-filmora-export-spin" />
        </div>
        <h4 id="pv-filmora-export-title" className="pv-filmora-export-title">
          Exporting video
        </h4>
        <p className="pv-filmora-export-sub">
          {[momentTime, momentLabel, aspectLabel].filter(Boolean).join(" · ") ||
            "Rendering your clip"}
        </p>
        <div
          className="pv-filmora-export-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          aria-label="Export progress"
        >
          <div
            className="pv-filmora-export-bar-fill"
            style={{ width: `${progress}%` }}
          />
        </div>
        <ul className="pv-filmora-export-stages">
          {EXPORT_STAGES.map((label, i) => (
            <li
              key={label}
              className={
                i < stageIndex
                  ? "is-done"
                  : i === stageIndex
                    ? "is-active"
                    : undefined
              }
            >
              {label}
            </li>
          ))}
        </ul>
        <p className="pv-filmora-export-hint">
          First export may take a minute while ffmpeg runs. Cached templates
          finish faster.
        </p>
      </div>
    </div>
  );
}