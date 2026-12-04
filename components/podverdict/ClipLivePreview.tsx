"use client";

import { Play } from "lucide-react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import {
  DEFAULT_CAPTION_SCALE,
  type CaptionStyleId,
  type ClipAspectRatio,
  type ClipLivePlan,
  type ClipTemplate,
} from "@/lib/admin";
import { highlightQuoteWordsHtml } from "@/lib/clipCaptionHighlight";
import {
  studioCaptionFontCqi,
  studioQuoteFontCqi,
} from "@/lib/clipCaptionPreviewMetrics";

export type ClipLivePreviewHandle = {
  togglePlay: () => void;
  seekRel: (rel: number) => void;
  readonly ready: boolean;
};

type YtPlayer = {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  destroy: () => void;
  setOption?: (module: string, option: string, value: unknown) => void;
  unloadModule?: (module: string) => void;
};

type Props = {
  plan: ClipLivePlan;
  quoteText: string;
  template: ClipTemplate;
  bedPreviewUrl: string | null;
  layout?: "standalone" | "filmora";
  onPlayback?: (state: {
    relSeconds: number;
    playing: boolean;
    ready: boolean;
  }) => void;
  onCaptionPosition?: (x: number, y: number) => void;
  onQuotePosition?: (x: number, y: number) => void;
};

function clampPos(n: number): number {
  return Math.min(98, Math.max(2, Math.round(n * 10) / 10));
}

const YT_STATES = { playing: 1, paused: 2, ended: 0, unstarted: -1 };

function loadYoutubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const w = window as Window & {
    YT?: { Player: new (...args: unknown[]) => YtPlayer };
    onYouTubeIframeAPIReady?: () => void;
  };
  if (w.YT?.Player) return Promise.resolve();
  return new Promise((resolve) => {
    const prev = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    }
  });
}

function stripYoutubeCaptions(player: YtPlayer | null) {
  if (!player) return;
  try {
    player.setOption?.("captions", "track", {});
    player.setOption?.("captions", "reload", true);
  } catch {
    /* ignore */
  }
  try {
    player.unloadModule?.("cc");
  } catch {
    /* ignore */
  }
}

function cropClass(aspect: ClipAspectRatio): string {
  return `is-${aspect}`;
}

export const ClipLivePreview = forwardRef<ClipLivePreviewHandle, Props>(
  function ClipLivePreview(
    {
      plan,
      quoteText,
      template,
      bedPreviewUrl,
      layout = "standalone",
      onPlayback,
      onCaptionPosition,
      onQuotePosition,
    },
    ref,
  ) {
    const mountId = useId().replace(/:/g, "");
    const playerHostId = `pv-yt-${mountId}`;
    const frameRef = useRef<HTMLDivElement>(null);
    const dragTargetRef = useRef<"caption" | "quote" | null>(null);
    const playerRef = useRef<YtPlayer | null>(null);
    const bedRef = useRef<HTMLAudioElement | null>(null);
    const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const ccSweepRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const [relSeconds, setRelSeconds] = useState(0);
    const [playerReady, setPlayerReady] = useState(false);
    const [playerError, setPlayerError] = useState<string | null>(null);
    const [playing, setPlaying] = useState(false);

    const aspectRatio = template.aspectRatio ?? "reel";
    const captionStyle = (template.captionStyle ?? "classic") as CaptionStyleId;
    const captionScale = template.captionScale ?? DEFAULT_CAPTION_SCALE;
    const burnCaptions = template.burnCaptions !== false;
    const overlayQuote = template.overlayQuote;
    const highlightQuoteWords = template.highlightQuoteWords !== false;
    const mixBed = template.mixBed && Boolean(bedPreviewUrl);
    const bedVolume = template.bedVolume ?? 0.2;
    const captionPosX = template.captionPosX ?? 50;
    const captionPosY = template.captionPosY ?? 88;
    const quotePosX = template.quotePosX ?? 50;
    const quotePosY = template.quotePosY ?? 22;
    const editableLayout = layout === "filmora";
    const captionFontCqi = studioCaptionFontCqi(
      aspectRatio,
      captionStyle,
      captionScale,
    );
    const quoteFontCqi = studioQuoteFontCqi(
      aspectRatio,
      captionStyle,
      captionScale,
    );

    const pointerToPercent = useCallback((clientX: number, clientY: number) => {
      const el = frameRef.current;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return {
        x: clampPos(((clientX - r.left) / r.width) * 100),
        y: clampPos(((clientY - r.top) / r.height) * 100),
      };
    }, []);

    const onFramePointerMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragTargetRef.current) return;
        const p = pointerToPercent(e.clientX, e.clientY);
        if (!p) return;
        if (dragTargetRef.current === "caption") {
          onCaptionPosition?.(p.x, p.y);
        } else {
          onQuotePosition?.(p.x, p.y);
        }
      },
      [onCaptionPosition, onQuotePosition, pointerToPercent],
    );

    const endDrag = useCallback((e?: React.PointerEvent<HTMLElement>) => {
      if (e && e.currentTarget.hasPointerCapture(e.pointerId)) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
      dragTargetRef.current = null;
    }, []);

    const activeCue =
      burnCaptions &&
      plan.cues.find(
        (c) => relSeconds >= c.startRel && relSeconds < c.endRel,
      );

    const seekRel = useCallback(
      (rel: number) => {
        const player = playerRef.current;
        if (!player) return;
        const clamped = Math.max(0, Math.min(rel, plan.durationSeconds));
        setRelSeconds(clamped);
        player.seekTo(plan.startSeconds + clamped, true);
        stripYoutubeCaptions(player);
      },
      [plan.durationSeconds, plan.startSeconds],
    );

    const togglePlay = useCallback(() => {
      const player = playerRef.current;
      if (!player) return;
      const state = player.getPlayerState?.();
      if (state === YT_STATES.playing) {
        player.pauseVideo();
      } else {
        stripYoutubeCaptions(player);
        player.playVideo();
      }
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        togglePlay,
        seekRel,
        get ready() {
          return playerReady;
        },
      }),
      [togglePlay, seekRel, playerReady],
    );

    useEffect(() => {
      onPlayback?.({ relSeconds, playing, ready: playerReady });
    }, [relSeconds, playing, playerReady, onPlayback]);

    useEffect(() => {
      let cancelled = false;
      setPlayerReady(false);
      setPlayerError(null);
      setRelSeconds(0);
      void loadYoutubeIframeApi().then(() => {
        if (cancelled) return;
        const w = window as Window & {
          YT?: {
            Player: new (
              el: string | HTMLElement,
              opts: Record<string, unknown>,
            ) => YtPlayer;
          };
        };
        if (!w.YT?.Player) {
          setPlayerError("YouTube player could not load.");
          return;
        }
        playerRef.current?.destroy?.();
        playerRef.current = new w.YT.Player(playerHostId, {
          host: "https://www.youtube-nocookie.com",
          videoId: plan.videoId,
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            start: Math.floor(plan.startSeconds),
            end: Math.ceil(plan.endSeconds),
            controls: 0,
            fs: 0,
            cc_load_policy: 0,
            iv_load_policy: 3,
            autoplay: 0,
          },
          events: {
            onReady: (ev: { target: YtPlayer }) => {
              if (cancelled) return;
              playerRef.current = ev.target;
              stripYoutubeCaptions(ev.target);
              ev.target.seekTo(plan.startSeconds, true);
              setPlayerReady(true);
              ccSweepRef.current = setInterval(() => {
                stripYoutubeCaptions(playerRef.current);
              }, 1500);
            },
            onStateChange: (ev: { data: number; target: YtPlayer }) => {
              stripYoutubeCaptions(ev.target);
              if (ev.data === YT_STATES.playing) {
                stripYoutubeCaptions(ev.target);
              }
              setPlaying(ev.data === YT_STATES.playing);
              const bed = bedRef.current;
              if (!bed || !mixBed) return;
              if (ev.data === YT_STATES.playing) {
                const rel = Math.max(
                  0,
                  ev.target.getCurrentTime() - plan.startSeconds,
                );
                bed.currentTime = rel % (bed.duration || rel || 1);
                void bed.play().catch(() => undefined);
              } else {
                bed.pause();
              }
            },
            onError: () => {
              setPlayerError("This segment could not play in the embed.");
            },
          },
        });
      });
      return () => {
        cancelled = true;
        if (tickRef.current) clearInterval(tickRef.current);
        if (ccSweepRef.current) clearInterval(ccSweepRef.current);
        tickRef.current = null;
        ccSweepRef.current = null;
        playerRef.current?.destroy?.();
        playerRef.current = null;
      };
    }, [
      plan.videoId,
      plan.startSeconds,
      plan.endSeconds,
      playerHostId,
      mixBed,
    ]);

    useEffect(() => {
      if (!playerReady) return;
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = setInterval(() => {
        const player = playerRef.current;
        if (!player?.getCurrentTime) return;
        const abs = player.getCurrentTime();
        const rel = abs - plan.startSeconds;
        setRelSeconds(Math.max(0, rel));
        if (abs >= plan.endSeconds - 0.15) {
          player.pauseVideo();
          player.seekTo(plan.startSeconds, true);
          bedRef.current?.pause();
          setPlaying(false);
        }
        const bed = bedRef.current;
        if (bed && mixBed && player.getPlayerState?.() === YT_STATES.playing) {
          const offset = Math.max(0, rel) % (bed.duration || 1);
          if (Math.abs(bed.currentTime - offset) > 0.35) {
            bed.currentTime = offset;
          }
        }
      }, 80);
      return () => {
        if (tickRef.current) clearInterval(tickRef.current);
        tickRef.current = null;
      };
    }, [playerReady, plan.startSeconds, plan.endSeconds, mixBed]);

    useEffect(() => {
      const bed = bedRef.current;
      if (!bed) return;
      bed.volume = Math.min(1, bedVolume * 2.2);
      bed.loop = true;
    }, [bedVolume, bedPreviewUrl]);

    const canvas = (
      <div
        ref={frameRef}
        className={`pv-clip-studio-frame ${cropClass(aspectRatio)}${
          layout === "filmora" ? " is-filmora" : ""
        }${editableLayout ? " is-editable" : ""}`}
        style={
          {
            "--pv-studio-caption-cqi": captionFontCqi.toFixed(3),
            "--pv-studio-quote-cqi": quoteFontCqi.toFixed(3),
          } as CSSProperties
        }
        onPointerMove={editableLayout ? onFramePointerMove : undefined}
        onPointerUp={editableLayout ? () => endDrag() : undefined}
        onPointerLeave={editableLayout ? () => endDrag() : undefined}
      >
        <div className="pv-clip-studio-yt-wrap">
          <div id={playerHostId} className="pv-clip-studio-yt" />
        </div>
        <div className="pv-clip-studio-top-shade" aria-hidden />
        <div className="pv-clip-studio-cc-mask" aria-hidden />
        <div
          className={`pv-clip-studio-overlays${
            editableLayout ? " is-free-layout" : ""
          }`}
          aria-live="polite"
        >
          {editableLayout && burnCaptions && (
            <span className="pv-filmora-safe-guide" aria-hidden />
          )}
          {overlayQuote && (
            <div
              className={`pv-clip-studio-quote-wrap${
                editableLayout ? " is-draggable" : ""
              }`}
              style={
                editableLayout
                  ? {
                      left: `${quotePosX}%`,
                      top: `${quotePosY}%`,
                    }
                  : undefined
              }
              onPointerDown={
                editableLayout
                  ? (e) => {
                      dragTargetRef.current = "quote";
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }
                  : undefined
              }
              onPointerUp={editableLayout ? endDrag : undefined}
              onPointerCancel={editableLayout ? endDrag : undefined}
            >
              <p
                className={`pv-caption-style-quote is-style-${captionStyle} pv-clip-studio-quote`}
              >
                {quoteText.slice(0, 220)}
              </p>
              {editableLayout && (
                <span className="pv-filmora-drag-hint" aria-hidden>
                  Drag quote
                </span>
              )}
            </div>
          )}
          {burnCaptions && (activeCue || editableLayout) && (
            <div
              className={`pv-clip-studio-caption${
                editableLayout ? " is-draggable" : ""
              }${editableLayout && !activeCue ? " is-ghost" : ""}`}
              style={
                editableLayout
                  ? {
                      left: `${captionPosX}%`,
                      top: `${captionPosY}%`,
                    }
                  : undefined
              }
              onPointerDown={
                editableLayout
                  ? (e) => {
                      dragTargetRef.current = "caption";
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }
                  : undefined
              }
              onPointerUp={editableLayout ? endDrag : undefined}
              onPointerCancel={editableLayout ? endDrag : undefined}
            >
              <p
                className={`pv-caption-style-line is-style-${captionStyle} pv-clip-studio-caption-line`}
              >
                {activeCue
                  ? highlightQuoteWords && captionStyle !== "pulse"
                    ? highlightQuoteWordsHtml(
                        activeCue.text,
                        quoteText,
                        captionStyle,
                      )
                    : activeCue.text
                  : "Drag to position · resize in Text tab"}
              </p>
              {editableLayout && (
                <span className="pv-filmora-drag-hint" aria-hidden>
                  Drag caption
                </span>
              )}
            </div>
          )}
        </div>
        {!playing && playerReady && (
          <button
            type="button"
            className="pv-clip-studio-play-hit"
            onClick={togglePlay}
            aria-label="Play clip"
          >
            <Play size={layout === "filmora" ? 40 : 32} aria-hidden />
          </button>
        )}
      </div>
    );

    if (layout === "filmora") {
      return (
        <div className="pv-filmora-viewport-inner">
          {canvas}
          {mixBed && bedPreviewUrl && (
            <audio
              ref={bedRef}
              src={bedPreviewUrl}
              preload="auto"
              className="pv-clip-live-bed-audio"
            />
          )}
          {playerError && (
            <p className="pv-admin-error pv-filmora-player-error">{playerError}</p>
          )}
        </div>
      );
    }

    return (
      <section className="pv-clip-studio" aria-label="Clip studio live preview">
        <div className="pv-clip-studio-stage">{canvas}</div>
        {mixBed && bedPreviewUrl && (
          <audio
            ref={bedRef}
            src={bedPreviewUrl}
            preload="auto"
            className="pv-clip-live-bed-audio"
          />
        )}
        {playerError && <p className="pv-admin-error">{playerError}</p>}
      </section>
    );
  },
);