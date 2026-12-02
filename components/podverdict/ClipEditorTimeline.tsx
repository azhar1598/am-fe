"use client";

import { Pause, Play } from "lucide-react";

import type { ClipSpeechCue, ClipTemplate } from "@/lib/admin";

type Props = {
  duration: number;
  relSeconds: number;
  playing: boolean;
  cues: ClipSpeechCue[];
  template: ClipTemplate;
  bedLabel?: string | null;
  disabled?: boolean;
  onTogglePlay: () => void;
  onScrub: (rel: number) => void;
};

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function pct(time: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, (time / total) * 100));
}

export function ClipEditorTimeline({
  duration,
  relSeconds,
  playing,
  cues,
  template,
  bedLabel,
  disabled,
  onTogglePlay,
  onScrub,
}: Readonly<Props>) {
  const playhead = pct(relSeconds, duration);

  return (
    <footer className="pv-filmora-timeline" aria-label="Timeline">
      <div className="pv-filmora-timeline-tools">
        <button
          type="button"
          className="pv-filmora-timeline-play"
          disabled={disabled}
          onClick={onTogglePlay}
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
        </button>
        <span className="pv-filmora-timeline-clock">
          {formatClock(relSeconds)} / {formatClock(duration)}
        </span>
        <input
          type="range"
          className="pv-filmora-timeline-ruler"
          min={0}
          max={Math.max(0.1, duration)}
          step={0.05}
          value={Math.min(relSeconds, duration)}
          disabled={disabled}
          onChange={(e) => onScrub(Number(e.currentTarget.value))}
          aria-label="Playhead"
        />
      </div>

      <div className="pv-filmora-tracks">
        <div className="pv-filmora-track">
          <span className="pv-filmora-track-label">Video</span>
          <div className="pv-filmora-track-lane">
            <span
              className="pv-filmora-clip-block is-video"
              style={{ width: "100%" }}
            >
              Episode segment
            </span>
            <span
              className="pv-filmora-playhead"
              style={{ left: `${playhead}%` }}
              aria-hidden
            />
          </div>
        </div>

        {template.burnCaptions !== false && (
          <div className="pv-filmora-track">
            <span className="pv-filmora-track-label">Captions</span>
            <div className="pv-filmora-track-lane">
              {cues.map((cue, i) => (
                <span
                  key={`${cue.startRel}-${i}`}
                  className="pv-filmora-clip-block is-caption"
                  style={{
                    left: `${pct(cue.startRel, duration)}%`,
                    width: `${Math.max(2, pct(cue.endRel - cue.startRel, duration))}%`,
                  }}
                  title={cue.text}
                />
              ))}
              <span
                className="pv-filmora-playhead"
                style={{ left: `${playhead}%` }}
                aria-hidden
              />
            </div>
          </div>
        )}

        {template.overlayQuote && (
          <div className="pv-filmora-track">
            <span className="pv-filmora-track-label">Quote</span>
            <div className="pv-filmora-track-lane">
              <span
                className="pv-filmora-clip-block is-quote"
                style={{ width: "100%" }}
              >
                Quote card
              </span>
              <span
                className="pv-filmora-playhead"
                style={{ left: `${playhead}%` }}
                aria-hidden
              />
            </div>
          </div>
        )}

        {template.mixBed && (
          <div className="pv-filmora-track">
            <span className="pv-filmora-track-label">Music</span>
            <div className="pv-filmora-track-lane">
              <span
                className="pv-filmora-clip-block is-music"
                style={{ width: "100%" }}
              >
                {bedLabel ?? "Bed"}
              </span>
              <span
                className="pv-filmora-playhead"
                style={{ left: `${playhead}%` }}
                aria-hidden
              />
            </div>
          </div>
        )}
      </div>
    </footer>
  );
}