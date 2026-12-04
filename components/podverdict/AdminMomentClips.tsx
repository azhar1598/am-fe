"use client";

import { useLocalStorage } from "@mantine/hooks";
import {
  Download,
  Eye,
  Maximize2,
  Minimize2,
  Save,
  Volume2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { fetchEpisodeBySlug, refreshTranscriptMoments } from "@/lib/api";
import {
  downloadMomentClipAsAdmin,
  fetchMomentClipLivePlan,
  previewMomentClipAsAdmin,
  fetchClipBedPreview,
  fetchClipStudio,
  saveClipTemplate,
  syncTrendingClipBedsAsAdmin,
  DEFAULT_CAPTION_SCALE,
  type CaptionStyleId,
  type ClipTemplate,
} from "@/lib/admin";
import { GEMINI_KEY_STORAGE } from "@/lib/gemini-key";
import { transcriptAvailabilityHint } from "@/lib/transcriptAvailability";
import type { EpisodeMoment, EpisodeRecord } from "@/lib/types";

import { ClipCaptionStylePreview } from "./ClipCaptionStylePreview";
import { ClipEditorTimeline } from "./ClipEditorTimeline";
import { ClipExportLoader } from "./ClipExportLoader";
import {
  ClipLivePreview,
  type ClipLivePreviewHandle,
} from "./ClipLivePreview";
import type { ClipLivePlan } from "@/lib/admin";

type Props = {
  adminKey: string;
  slug: string;
  title?: string;
  geminiConfigured?: boolean;
};

function allMoments(
  tm: NonNullable<EpisodeRecord["analysis"]["transcriptMoments"]>,
): EpisodeMoment[] {
  if (tm.source !== "captions") return [];
  const items: EpisodeMoment[] = [];
  if (tm.lineOfTheDay) items.push(tm.lineOfTheDay);
  for (const m of tm.keyMoments ?? []) items.push(m);
  for (const m of tm.lighterMoments ?? []) items.push(m);
  return items;
}

export default function AdminMomentClips({
  adminKey,
  slug,
  title,
  geminiConfigured = false,
}: Readonly<Props>) {
  const [storedGeminiKey] = useLocalStorage({
    key: GEMINI_KEY_STORAGE,
    defaultValue: "",
  });
  const geminiReady =
    geminiConfigured || Boolean(storedGeminiKey.trim());
  const openLivePreviewRef = useRef<(moment: EpisodeMoment) => Promise<void>>(
    () => Promise.resolve(),
  );
  const [studioMomentQueued, setStudioMomentQueued] =
    useState<EpisodeMoment | null>(null);

  const [episode, setEpisode] = useState<EpisodeRecord | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [momentsExtractBusy, setMomentsExtractBusy] = useState(false);
  const [momentsExtractError, setMomentsExtractError] = useState<string | null>(
    null,
  );
  const [momentsExtractNotice, setMomentsExtractNotice] = useState<
    string | null
  >(null);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [bedsDir, setBedsDir] = useState("");
  const [bedOptions, setBedOptions] = useState<
    { id: string; label: string }[]
  >([]);
  const [captionStyleHover, setCaptionStyleHover] =
    useState<CaptionStyleId | null>(null);
  const [captionStyleOptions, setCaptionStyleOptions] = useState<
    { id: CaptionStyleId; label: string; hint: string }[]
  >([
    { id: "classic", label: "Classic", hint: "White, outlined" },
    { id: "bold", label: "Bold", hint: "Large type" },
    { id: "minimal", label: "Minimal", hint: "Subtle" },
    { id: "boxed", label: "Boxed", hint: "Bar behind text" },
    { id: "neon", label: "Neon", hint: "Accent color" },
    { id: "brand", label: "Brand", hint: "PodVerdict green" },
    { id: "sunset", label: "Sunset", hint: "Warm orange" },
    { id: "ice", label: "Ice", hint: "Cool cyan" },
    { id: "pulse", label: "Pulse", hint: "Word-by-word fill" },
  ]);
  const [template, setTemplate] = useState<ClipTemplate | null>(null);
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);
  const [bedPreviewUrl, setBedPreviewUrl] = useState<string | null>(null);
  const [bedPreviewError, setBedPreviewError] = useState<string | null>(null);
  const [bedPreviewLoading, setBedPreviewLoading] = useState(false);
  const [bedSyncBusy, setBedSyncBusy] = useState(false);
  const [bedSyncNotice, setBedSyncNotice] = useState<string | null>(null);
  const [clipPreview, setClipPreview] = useState<{
    url: string;
    fileName: string;
    timestampSeconds: number;
    blob: Blob;
    /** captionScale baked into this mp4 */
    renderedCaptionScale: number;
  } | null>(null);
  const [previewBusyAt, setPreviewBusyAt] = useState<number | null>(null);
  const [clipBusyAt, setClipBusyAt] = useState<number | null>(null);
  const [clipError, setClipError] = useState<string | null>(null);
  const [clipPreviewCacheHint, setClipPreviewCacheHint] = useState<
    string | null
  >(null);
  const [exportReadyFile, setExportReadyFile] = useState<string | null>(null);
  const [viewportMode, setViewportMode] = useState<"live" | "export">("live");
  const [lastClipDuration, setLastClipDuration] = useState<number | null>(
    null,
  );
  const [youtubeCookiesOk, setYoutubeCookiesOk] = useState(true);
  const [livePlan, setLivePlan] = useState<ClipLivePlan | null>(null);
  const [liveMoment, setLiveMoment] = useState<EpisodeMoment | null>(null);
  const [livePlanBusyAt, setLivePlanBusyAt] = useState<number | null>(null);
  const [inspectorTab, setInspectorTab] = useState<"video" | "text" | "audio">(
    "video",
  );
  const livePreviewRef = useRef<ClipLivePreviewHandle>(null);
  const [studioPlayback, setStudioPlayback] = useState({
    relSeconds: 0,
    playing: false,
    ready: false,
  });
  const [editorFullscreen, setEditorFullscreen] = useState(false);

  const CAPTION_PLACEMENTS = [
    { id: "lower", label: "Lower third (Filmora default)", y: 88 },
    { id: "center", label: "Center", y: 52 },
    { id: "upper", label: "Upper third", y: 28 },
  ] as const;

  const captionScaleValue = template?.captionScale ?? DEFAULT_CAPTION_SCALE;

  const onStudioPlayback = useCallback(
    (state: { relSeconds: number; playing: boolean; ready: boolean }) => {
      setStudioPlayback(state);
    },
    [],
  );

  const activeBedLabel =
    bedOptions.find((b) => b.id === template?.bedTrackId)?.label ?? null;

  const captionScaleStale =
    clipPreview != null &&
    Math.abs(clipPreview.renderedCaptionScale - captionScaleValue) > 0.02;

  useEffect(() => {
    if (!editorFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditorFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editorFullscreen]);

  useEffect(() => {
    document.body.classList.toggle("pv-filmora-body-lock", editorFullscreen);
    return () => document.body.classList.remove("pv-filmora-body-lock");
  }, [editorFullscreen]);

  const loadStudio = useCallback(async () => {
    const studio = await fetchClipStudio(adminKey);
    if (!studio) {
      setStudioError("Could not load clip studio.");
      return;
    }
    setStudioError(null);
    setBedOptions(studio.beds);
    setBedsDir(studio.bedsDir);
    if (studio.captionStyles?.length) {
      setCaptionStyleOptions(studio.captionStyles);
    }
    setTemplate({
      ...studio.template,
      aspectRatio: studio.template.aspectRatio ?? "reel",
      burnCaptions: studio.template.burnCaptions !== false,
      captionStyle: studio.template.captionStyle ?? "classic",
      highlightQuoteWords: studio.template.highlightQuoteWords !== false,
      captionScale: studio.template.captionScale ?? DEFAULT_CAPTION_SCALE,
    });
    setYoutubeCookiesOk(studio.youtubeAuth?.configured ?? false);
  }, [adminKey]);

  useEffect(() => {
    void loadStudio();
  }, [loadStudio]);

  useEffect(() => {
    let cancelled = false;
    setEpisode(null);
    setLoadError(null);
    void fetchEpisodeBySlug(slug).then((ep) => {
      if (cancelled) return;
      if (!ep) {
        setLoadError("Could not load this scorecard.");
        return;
      }
      setEpisode(ep);
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const extractMoments = async () => {
    const byokKey = storedGeminiKey.trim();
    if (!geminiReady) {
      setMomentsExtractError(
        "Set GEMINI_API_KEY in backend/.env (restart server) or add a Gemini key on the PodVerdict home page.",
      );
      return;
    }
    setMomentsExtractBusy(true);
    setMomentsExtractError(null);
    setMomentsExtractNotice(null);
    try {
      const result = await refreshTranscriptMoments(slug, byokKey);
      if (!result.ok) {
        setMomentsExtractError(result.message ?? "Could not extract moments.");
        if (result.episode) setEpisode(result.episode);
        return;
      }
      setEpisode(result.episode);
      const tm = result.episode.analysis.transcriptMoments;
      if (tm?.source === "unavailable") {
        setMomentsExtractError(
          result.notice ??
            tm.unavailableDetail ??
            "Couldn't find lines and moments for this video.",
        );
        return;
      }
      const found = tm ? allMoments(tm) : [];
      if (found.length === 0) {
        setMomentsExtractError(
          result.notice ?? "No verified highlight lines for this transcript.",
        );
        return;
      }
      setMomentsExtractNotice(
        result.notice ??
          `Found ${found.length} moment${found.length === 1 ? "" : "s"} — opening clip studio…`,
      );
      setStudioMomentQueued(found[0]!);
    } catch (err) {
      setMomentsExtractError(
        err instanceof Error ? err.message : "Extraction failed.",
      );
    } finally {
      setMomentsExtractBusy(false);
    }
  };

  useEffect(() => {
    return () => {
      if (bedPreviewUrl) URL.revokeObjectURL(bedPreviewUrl);
      if (clipPreview) URL.revokeObjectURL(clipPreview.url);
    };
  }, [bedPreviewUrl, clipPreview]);

  const clearClipPreview = useCallback(() => {
    setClipPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  useEffect(() => {
    clearClipPreview();
    setClipPreviewCacheHint(null);
    setViewportMode("live");
  }, [template, clearClipPreview]);

  useEffect(() => {
    if (!clipPreview && viewportMode === "export") {
      setViewportMode("live");
    }
  }, [clipPreview, viewportMode]);

  const activeBedTrackId =
    template?.mixBed === true
      ? (template.bedTrackId ?? bedOptions[0]?.id ?? null)
      : null;

  useEffect(() => {
    if (!activeBedTrackId) {
      setBedPreviewLoading(false);
      setBedPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }

    let cancelled = false;
    setBedPreviewLoading(true);
    setBedPreviewError(null);

    void (async () => {
      const blob = await fetchClipBedPreview(adminKey, activeBedTrackId);
      if (cancelled) return;
      setBedPreviewLoading(false);
      if (!blob) {
        setBedPreviewError(
          "Could not load this bed (check admin key / backend).",
        );
        return;
      }
      setBedPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [activeBedTrackId, adminKey]);

  const patchTemplate = (partial: Partial<ClipTemplate>) => {
    setTemplate((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...partial };
      if (partial.mixBed === true && !next.bedTrackId && bedOptions[0]) {
        next.bedTrackId = bedOptions[0].id;
      }
      return next;
    });
  };

  const clipPayload = (moment: EpisodeMoment) => {
    if (!template) return null;
    return {
      timestampSeconds: moment.timestampSeconds,
      quoteText: moment.text,
      mixBed: template.mixBed,
      bedTrackId: template.bedTrackId,
      bedVolume: template.bedVolume,
      aspectRatio: template.aspectRatio,
      overlayQuote: template.overlayQuote,
      burnCaptions: template.burnCaptions !== false,
      captionStyle: template.captionStyle ?? "classic",
      highlightQuoteWords: template.highlightQuoteWords !== false,
      captionScale: template.captionScale ?? DEFAULT_CAPTION_SCALE,
      captionPosX: template.captionPosX ?? 50,
      captionPosY: template.captionPosY ?? 88,
      quotePosX: template.quotePosX ?? 50,
      quotePosY: template.quotePosY ?? 22,
    };
  };

  const saveBlob = (blob: Blob, fileName: string) => {
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = fileName;
    anchor.rel = "noopener";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  };

  const downloadClipPreview = () => {
    if (!clipPreview) return;
    saveBlob(clipPreview.blob, clipPreview.fileName);
  };

  const persistTemplate = async () => {
    if (!template) return;
    setTemplateNotice(null);
    const result = await saveClipTemplate(adminKey, template);
    setTemplateNotice(
      result.ok ? "Template saved for automation." : (result.message ?? "Save failed."),
    );
  };

  const importTrendingBeds = async () => {
    setBedSyncBusy(true);
    setBedSyncNotice(null);
    setBedPreviewError(null);
    try {
      const result = await syncTrendingClipBedsAsAdmin(adminKey, 12);
      if (!result.ok) {
        setBedSyncNotice(result.message ?? "Could not import beds.");
        return;
      }
      const names = result.added.length;
      const hint =
        names > 0
          ? `Added ${names} Pixabay track(s) (${result.totalBeds} total in library).`
          : `No new tracks (already imported or API limit). ${result.totalBeds} beds available.`;
      const err =
        result.errors.length > 0
          ? ` Some downloads failed: ${result.errors.slice(0, 2).join("; ")}`
          : "";
      setBedSyncNotice(hint + err);
      await loadStudio();
    } finally {
      setBedSyncBusy(false);
    }
  };

  const openLivePreview = async (moment: EpisodeMoment) => {
    setLivePlanBusyAt(moment.timestampSeconds);
    setClipError(null);
    setLiveMoment(moment);
    setViewportMode("live");
    try {
      const result = await fetchMomentClipLivePlan(slug, adminKey, {
        timestampSeconds: moment.timestampSeconds,
        quoteText: moment.text,
      });
      if (!result.ok) {
        setClipError(result.message);
        setLivePlan(null);
        setLiveMoment(null);
        return;
      }
      setLivePlan(result.plan);
      setEditorFullscreen(true);
      if (result.plan.durationSeconds != null) {
        setLastClipDuration(result.plan.durationSeconds);
      }
    } catch (err) {
      setClipError(
        err instanceof Error ? err.message : "Live preview failed.",
      );
      setLivePlan(null);
      setLiveMoment(null);
    } finally {
      setLivePlanBusyAt(null);
    }
  };
  openLivePreviewRef.current = openLivePreview;

  useEffect(() => {
    if (!studioMomentQueued || !template) return;
    const moment = studioMomentQueued;
    setStudioMomentQueued(null);
    void openLivePreviewRef.current(moment);
  }, [studioMomentQueued, template]);

  const exportMp4 = async (moment: EpisodeMoment) => {
    const payload = clipPayload(moment);
    if (!payload) return;
    setPreviewBusyAt(moment.timestampSeconds);
    setClipError(null);
    setExportReadyFile(null);
    clearClipPreview();
    setClipPreviewCacheHint(null);
    try {
      const result = await previewMomentClipAsAdmin(slug, adminKey, payload);
      if (!result.ok) {
        setClipError(result.message);
        return;
      }
      const url = URL.createObjectURL(result.blob);
      const bakedScale =
        template?.captionScale ?? DEFAULT_CAPTION_SCALE;
      setClipPreview({
        url,
        fileName: result.fileName,
        timestampSeconds: moment.timestampSeconds,
        blob: result.blob,
        renderedCaptionScale: bakedScale,
      });
      setViewportMode("export");
      setExportReadyFile(result.fileName);
      saveBlob(result.blob, result.fileName);
      if (result.durationSeconds != null) {
        setLastClipDuration(result.durationSeconds);
      }
      const durLabel =
        result.durationSeconds != null
          ? `${Math.round(result.durationSeconds)}s`
          : "natural length";
      setClipPreviewCacheHint(
        result.fromCache
          ? `Loaded from cache · ${durLabel} (transcript-fit).`
          : `Rendered ${durLabel} to fit the full quote + a little context.`,
      );
    } catch (err) {
      setClipError(
        err instanceof Error ? err.message : "Export failed.",
      );
    } finally {
      setPreviewBusyAt(null);
    }
  };

  const previewClip = exportMp4;

  const exportClip = async (moment: EpisodeMoment) => {
    if (
      clipPreview?.timestampSeconds === moment.timestampSeconds &&
      clipPreview.blob
    ) {
      saveBlob(clipPreview.blob, clipPreview.fileName);
      return;
    }
    const payload = clipPayload(moment);
    if (!payload) return;
    setClipBusyAt(moment.timestampSeconds);
    setClipError(null);
    try {
      const result = await downloadMomentClipAsAdmin(slug, adminKey, payload);
      if (!result.ok) {
        setClipError(result.message);
        return;
      }
      saveBlob(result.blob, result.fileName);
    } catch (err) {
      setClipError(
        err instanceof Error ? err.message : "Clip download failed.",
      );
    } finally {
      setClipBusyAt(null);
    }
  };

  const tm = episode?.analysis.transcriptMoments;
  const moments = tm ? allMoments(tm) : [];
  const transcriptHint = transcriptAvailabilityHint(episode?.analysis);

  const applyCaptionSizeToPreview = () => {
    if (!clipPreview) return;
    const moment = moments.find(
      (m) => m.timestampSeconds === clipPreview.timestampSeconds,
    );
    if (moment) void previewClip(moment);
  };

  const filmoraMode = Boolean(template && moments.length > 0);

  const exportBusyAt = previewBusyAt ?? clipBusyAt;
  const exportingMoment =
    exportBusyAt != null
      ? (liveMoment?.timestampSeconds === exportBusyAt
          ? liveMoment
          : moments.find((m) => m.timestampSeconds === exportBusyAt))
      : null;

  const exportAspectLabel =
    template?.aspectRatio === "reel"
      ? "9:16"
      : template?.aspectRatio === "landscape"
        ? "16:9"
        : template?.aspectRatio === "square"
          ? "1:1"
          : undefined;

  const templateInspector = template ? (
    <div className="pv-filmora-inspector-stack">
      {inspectorTab === "video" && (
        <>
          <label className="pv-filmora-field">
            <span>Project format</span>
            <select
              className="pv-filmora-select"
              value={template.aspectRatio}
              onChange={(e) =>
                patchTemplate({
                  aspectRatio: e.target
                    .value as ClipTemplate["aspectRatio"],
                })
              }
            >
              <option value="reel">Vertical 9:16 (Reels / Shorts)</option>
              <option value="landscape">Horizontal 16:9</option>
              <option value="square">Square 1:1</option>
            </select>
          </label>
          <p className="pv-clip-editor-note pv-clip-natural-length">
            Duration auto-fits quote + context
            {lastClipDuration != null
              ? ` · ~${Math.round(lastClipDuration)}s`
              : ""}
            .
          </p>
        </>
      )}

      {inspectorTab === "text" && (
        <>
          <label className="pv-clip-editor-check">
            <input
              type="checkbox"
              checked={template.burnCaptions !== false}
              onChange={(e) =>
                patchTemplate({ burnCaptions: e.currentTarget.checked })
              }
            />
            Speech captions
          </label>
          <label
            className={`pv-clip-editor-check${
              template.burnCaptions === false ? " is-disabled" : ""
            }`}
          >
            <input
              type="checkbox"
              disabled={template.burnCaptions === false}
              checked={template.highlightQuoteWords !== false}
              onChange={(e) =>
                patchTemplate({
                  highlightQuoteWords: e.currentTarget.checked,
                })
              }
            />
            Highlight moment words
          </label>
          <label className="pv-clip-editor-check">
            <input
              type="checkbox"
              checked={template.overlayQuote}
              onChange={(e) =>
                patchTemplate({ overlayQuote: e.currentTarget.checked })
              }
            />
            Quote card
          </label>
          <label className="pv-filmora-field">
            <span>Caption preset</span>
            <select
              className="pv-filmora-select"
              disabled={
                template.burnCaptions === false && !template.overlayQuote
              }
              value={template.captionStyle ?? "classic"}
              onChange={(e) =>
                patchTemplate({
                  captionStyle: e.target.value as CaptionStyleId,
                })
              }
            >
              {captionStyleOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label} — {option.hint}
                </option>
              ))}
            </select>
          </label>
          <label className="pv-filmora-field">
            <span>Caption placement</span>
            <select
              className="pv-filmora-select"
              disabled={template.burnCaptions === false}
              value={
                CAPTION_PLACEMENTS.find(
                  (p) =>
                    Math.abs((template.captionPosY ?? 88) - p.y) < 4 &&
                    Math.abs((template.captionPosX ?? 50) - 50) < 4,
                )?.id ?? "custom"
              }
              onChange={(e) => {
                const preset = CAPTION_PLACEMENTS.find(
                  (p) => p.id === e.target.value,
                );
                if (preset) {
                  patchTemplate({
                    captionPosX: 50,
                    captionPosY: preset.y,
                  });
                }
              }}
            >
              {CAPTION_PLACEMENTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              <option value="custom">Custom (drag on preview)</option>
            </select>
          </label>
          <p className="pv-clip-editor-note">
            Drag the caption or quote box in the preview to fine-tune position
            (Filmora-style).
          </p>
          <ClipCaptionStylePreview
            aspectRatio={template.aspectRatio}
            captionStyle={
              captionStyleHover ?? template.captionStyle ?? "classic"
            }
            burnCaptions={template.burnCaptions !== false}
            overlayQuote={template.overlayQuote}
            highlightQuoteWords={template.highlightQuoteWords !== false}
            captionScale={captionScaleValue}
          />
          <div className="pv-clip-editor-volume pv-clip-caption-scale">
            <span className="pv-clip-toolbar-label">Caption size</span>
            <input
              type="range"
              min={75}
              max={220}
              step={5}
              disabled={
                template.burnCaptions === false && !template.overlayQuote
              }
              value={Math.round(captionScaleValue * 100)}
              onChange={(e) =>
                patchTemplate({
                  captionScale: Number(e.currentTarget.value) / 100,
                })
              }
            />
            <span>{Math.round(captionScaleValue * 100)}%</span>
          </div>
        </>
      )}

      {inspectorTab === "audio" && (
        <>
          <label className="pv-clip-editor-check">
            <input
              type="checkbox"
              checked={template.mixBed}
              onChange={(e) =>
                patchTemplate({ mixBed: e.currentTarget.checked })
              }
            />
            Background music
          </label>
          <label className="pv-filmora-field">
            <span>Music track</span>
            <select
              className="pv-filmora-select"
              value={template.bedTrackId ?? bedOptions[0]?.id ?? ""}
              disabled={!template.mixBed}
              onChange={(e) =>
                patchTemplate({
                  bedTrackId: e.currentTarget.value || null,
                })
              }
            >
              {bedOptions.map((bed) => (
                <option key={bed.id} value={bed.id}>
                  {bed.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="pv-clip-bed-sync"
            disabled={bedSyncBusy}
            onClick={() => void importTrendingBeds()}
          >
            {bedSyncBusy ? "Importing…" : "Import trending beds"}
          </button>
          {bedSyncNotice && (
            <p className="pv-clip-editor-note">{bedSyncNotice}</p>
          )}
          <div className="pv-clip-editor-volume">
            <span className="pv-clip-toolbar-label">
              <Volume2 size={14} aria-hidden /> Bed volume
            </span>
            <input
              type="range"
              min={5}
              max={45}
              disabled={!template.mixBed}
              value={Math.round(template.bedVolume * 100)}
              onChange={(e) =>
                patchTemplate({
                  bedVolume: Number(e.currentTarget.value) / 100,
                })
              }
            />
            <span>{Math.round(template.bedVolume * 100)}%</span>
          </div>
        </>
      )}
    </div>
  ) : null;

  return (
    <section
      className={`pv-admin-clips${filmoraMode ? " is-filmora-shell" : ""}`}
    >
      {!filmoraMode && (
        <>
          <h3>
            Clip studio
            {title ? ` — ${title}` : ""}
          </h3>
          <p className="pv-admin-clips-hint">
            Set your default reel template (length, 9:16 crop, quote card,
            background bed), preview a moment, then export.
          </p>
        </>
      )}

      {studioError && <p className="pv-admin-error">{studioError}</p>}
      {loadError && <p className="pv-admin-error">{loadError}</p>}
      {!youtubeCookiesOk && (
        <p className="pv-admin-error" role="status">
          YouTube clip downloads need cookies (bot check). Add{" "}
          <code>PODVERDICT_YT_DLP_COOKIES_FROM_BROWSER=chrome</code> or{" "}
          <code>safari</code> in <code>backend/.env</code> (browser signed into
          YouTube), restart the backend, then preview again.
        </p>
      )}

      {template && !filmoraMode && (
        <article className="pv-clip-editor">
          <header className="pv-clip-editor-head">
            <h4>Automation template</h4>
            <button type="button" onClick={() => void persistTemplate()}>
              <Save size={14} aria-hidden />
              Save template
            </button>
          </header>

          <div className="pv-clip-editor-grid">
            <p className="pv-clip-editor-note pv-clip-natural-length">
              Clip length is automatic: the full verified quote in the transcript, then two
              complete caption cues after it; only then stretched to at least 15s if needed
              {lastClipDuration != null
                ? ` (last preview: ${Math.round(lastClipDuration)}s).`
                : "."}
            </p>

            <div className="pv-clip-editor-aspect">
              <span className="pv-clip-toolbar-label">Frame</span>
              <div className="pv-clip-duration" role="group" aria-label="Aspect ratio">
                {(
                  [
                    { id: "reel" as const, label: "9:16 Reel" },
                    { id: "landscape" as const, label: "16:9" },
                    { id: "square" as const, label: "1:1" },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={
                      template.aspectRatio === option.id
                        ? "pv-clip-duration-btn is-active"
                        : "pv-clip-duration-btn"
                    }
                    onClick={() => patchTemplate({ aspectRatio: option.id })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="pv-clip-editor-check">
              <input
                type="checkbox"
                checked={template.burnCaptions !== false}
                onChange={(e) =>
                  patchTemplate({ burnCaptions: e.currentTarget.checked })
                }
              />
              Speech captions (synced while they talk)
            </label>

            <label
              className={`pv-clip-editor-check${
                template.burnCaptions === false ? " is-disabled" : ""
              }`}
            >
              <input
                type="checkbox"
                disabled={template.burnCaptions === false}
                checked={template.highlightQuoteWords !== false}
                onChange={(e) =>
                  patchTemplate({
                    highlightQuoteWords: e.currentTarget.checked,
                  })
                }
              />
              Highlight moment words in captions (same color as the quote)
            </label>

            <div
              className={`pv-clip-editor-aspect${
                template.burnCaptions === false && !template.overlayQuote
                  ? " is-disabled"
                  : ""
              }`}
            >
              <span className="pv-clip-toolbar-label">Caption style</span>
              <div
                className="pv-clip-duration"
                role="group"
                aria-label="Caption style"
              >
                {captionStyleOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    title={option.hint}
                    disabled={
                      template.burnCaptions === false && !template.overlayQuote
                    }
                    className={
                      (template.captionStyle ?? "classic") === option.id
                        ? "pv-clip-duration-btn is-active"
                        : "pv-clip-duration-btn"
                    }
                    onClick={() =>
                      patchTemplate({ captionStyle: option.id })
                    }
                    onMouseEnter={() => setCaptionStyleHover(option.id)}
                    onMouseLeave={() => setCaptionStyleHover(null)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <ClipCaptionStylePreview
                aspectRatio={template.aspectRatio}
                captionStyle={
                  captionStyleHover ?? template.captionStyle ?? "classic"
                }
                burnCaptions={template.burnCaptions !== false}
                overlayQuote={template.overlayQuote}
                highlightQuoteWords={template.highlightQuoteWords !== false}
                captionScale={captionScaleValue}
              />
              <div
                className={`pv-clip-editor-volume pv-clip-caption-scale${
                  template.burnCaptions === false && !template.overlayQuote
                    ? " is-disabled"
                    : ""
                }`}
              >
                <span className="pv-clip-toolbar-label">Caption size</span>
                <input
                  type="range"
                  min={75}
                  max={220}
                  step={5}
                  disabled={
                    template.burnCaptions === false && !template.overlayQuote
                  }
                  value={Math.round(captionScaleValue * 100)}
                  onChange={(e) =>
                    patchTemplate({
                      captionScale: Number(e.currentTarget.value) / 100,
                    })
                  }
                />
                <span>{Math.round(captionScaleValue * 100)}%</span>
                <p className="pv-clip-editor-note pv-clip-caption-scale-note">
                  Size updates instantly in the mock frame and in{" "}
                  <strong>live preview</strong>. Bake MP4 only when you need the
                  exact export file.
                </p>
              </div>
              <p className="pv-clip-editor-note">
                Words from the moment line pick up accent colors while people
                talk. Same base look for synced captions and quote card.
              </p>
            </div>

            <label className="pv-clip-editor-check">
              <input
                type="checkbox"
                checked={template.overlayQuote}
                onChange={(e) =>
                  patchTemplate({ overlayQuote: e.currentTarget.checked })
                }
              />
              Static quote card (full moment text)
            </label>

            <label className="pv-clip-editor-check">
              <input
                type="checkbox"
                checked={template.mixBed}
                aria-describedby="pv-clip-bed-help"
                onChange={(e) =>
                  patchTemplate({ mixBed: e.currentTarget.checked })
                }
              />
              Background music under voice
            </label>

            <div className="pv-clip-editor-bed">
              <div className="pv-clip-bed-toolbar">
                <span className="pv-clip-toolbar-label">Bed track</span>
                <button
                  type="button"
                  className="pv-clip-bed-sync"
                  disabled={bedSyncBusy}
                  onClick={() => void importTrendingBeds()}
                >
                  {bedSyncBusy ? "Importing…" : "Import trending beds"}
                </button>
              </div>
              {bedSyncNotice && (
                <p className="pv-clip-editor-note">{bedSyncNotice}</p>
              )}
              <select
                value={template.bedTrackId ?? bedOptions[0]?.id ?? ""}
                disabled={!template.mixBed}
                onChange={(e) =>
                  patchTemplate({
                    bedTrackId: e.currentTarget.value || null,
                  })
                }
              >
                {bedOptions.map((bed) => (
                  <option key={bed.id} value={bed.id}>
                    {bed.label}
                  </option>
                ))}
              </select>
              {bedPreviewError && (
                <p className="pv-admin-error">{bedPreviewError}</p>
              )}
              {template.mixBed && bedOptions.length > 0 && bedPreviewLoading && (
                <p className="pv-clip-editor-note">Loading bed preview…</p>
              )}
              {bedPreviewUrl && template.mixBed && (
                <audio
                  key={bedPreviewUrl}
                  controls
                  src={bedPreviewUrl}
                  className="pv-clip-bed-preview"
                  preload="auto"
                  onLoadedData={(e) => {
                    e.currentTarget.volume = 1;
                  }}
                />
              )}
            </div>

            <div className="pv-clip-editor-volume">
              <span className="pv-clip-toolbar-label">
                <Volume2 size={14} aria-hidden /> Bed volume
              </span>
              <input
                type="range"
                min={5}
                max={45}
                disabled={!template.mixBed}
                value={Math.round(template.bedVolume * 100)}
                onChange={(e) =>
                  patchTemplate({
                    bedVolume: Number(e.currentTarget.value) / 100,
                  })
                }
              />
              <span>{Math.round(template.bedVolume * 100)}%</span>
            </div>
          </div>

              {bedOptions.length === 0 && (
                <p className="pv-clip-editor-note">
                  No beds found in <code>{bedsDir}</code>. Restart the backend to
                  auto-create a built-in pad, or add your own .mp3 files.
                </p>
              )}
              {template.mixBed && bedOptions.length > 0 && (
                <p id="pv-clip-bed-help" className="pv-clip-editor-note">
                  Music is mixed under the speaker. The player below updates when you
                  change the bed; preview a clip to hear it with voice (~
                  {Math.round(template.bedVolume * 100)}% bed).
                </p>
              )}
          {templateNotice && (
            <p className="pv-admin-ok">{templateNotice}</p>
          )}
        </article>
      )}

      {episode && moments.length === 0 && !loadError && (
        <section className="pv-admin-moments-empty">
          <p>
            No clip moments yet for{" "}
            <strong>{title ?? "this scorecard"}</strong>. Find highlight lines
            from the transcript, then open them in the clip studio.
          </p>
          {transcriptHint && (
            <p className="pv-clip-editor-note">{transcriptHint}</p>
          )}
          {!geminiReady && (
            <p className="pv-admin-error">
              Set <code>GEMINI_API_KEY</code> in <code>backend/.env</code> and
              restart the server, or save a Gemini key on the{" "}
              <a href="/">home page</a>.
            </p>
          )}
          {geminiReady && !geminiConfigured && storedGeminiKey.trim() && (
            <p className="pv-clip-editor-note">
              Using your Gemini key from the home page (server key not set).
            </p>
          )}
          <button
            type="button"
            className="pv-admin-moments-extract-btn"
            disabled={momentsExtractBusy || !geminiReady}
            onClick={() => void extractMoments()}
          >
            {momentsExtractBusy
              ? "Finding moments…"
              : "Find lines & moments, open studio"}
          </button>
          {momentsExtractError && (
            <p className="pv-admin-error">{momentsExtractError}</p>
          )}
          {momentsExtractNotice && (
            <p className="pv-admin-ok">{momentsExtractNotice}</p>
          )}
        </section>
      )}

      {filmoraMode && template && (
        <div
          className={`pv-filmora${
            editorFullscreen ? " pv-filmora--fullscreen" : ""
          }`}
        >
          <header className="pv-filmora-topbar">
            <div className="pv-filmora-topbar-main">
              <h3 className="pv-filmora-title" title={title ?? undefined}>
                Template studio
                {title ? ` · ${title}` : ""}
              </h3>
              {liveMoment && (
                <span
                  className="pv-filmora-topbar-moment"
                  title={liveMoment.text}
                >
                  {liveMoment.formattedTime} · {liveMoment.label}
                </span>
              )}
            </div>
            <div className="pv-filmora-topbar-actions">
              <button
                type="button"
                title={editorFullscreen ? "Exit fullscreen" : "Fullscreen editor"}
                onClick={() => setEditorFullscreen((v) => !v)}
              >
                {editorFullscreen ? (
                  <Minimize2 size={14} aria-hidden />
                ) : (
                  <Maximize2 size={14} aria-hidden />
                )}
                {editorFullscreen ? "Exit" : "Fullscreen"}
              </button>
              <button type="button" onClick={() => void persistTemplate()}>
                <Save size={14} aria-hidden />
                Save template
              </button>
              {liveMoment && (
                <button
                  type="button"
                  className="is-accent"
                  disabled={previewBusyAt === liveMoment.timestampSeconds}
                  onClick={() => void exportMp4(liveMoment)}
                >
                  <Download size={14} aria-hidden />
                  {previewBusyAt === liveMoment.timestampSeconds
                    ? "Exporting…"
                    : "Export MP4"}
                </button>
              )}
              {clipPreview &&
                liveMoment?.timestampSeconds ===
                  clipPreview.timestampSeconds && (
                  <button type="button" onClick={downloadClipPreview}>
                    <Download size={14} aria-hidden />
                    Download again
                  </button>
                )}
            </div>
          </header>

          {clipError && (
            <p className="pv-moments-error pv-clip-error">{clipError}</p>
          )}
          {templateNotice && (
            <p className="pv-admin-ok pv-filmora-notice">{templateNotice}</p>
          )}
          {exportReadyFile && clipPreview && !exportBusyAt && (
            <div className="pv-filmora-export-done" role="status">
              <p>
                Export complete — <strong>{exportReadyFile}</strong>
              </p>
              <p className="pv-filmora-export-done-hint">
                Your browser should save the MP4. If nothing appeared in
                Downloads, click below (browsers often block auto-download after
                a long render).
              </p>
              <button type="button" onClick={downloadClipPreview}>
                <Download size={14} aria-hidden />
                Download MP4
              </button>
            </div>
          )}

          <div className="pv-filmora-workspace">
            <aside className="pv-filmora-inspector">
              <div className="pv-filmora-inspector-tabs" role="tablist">
                {(
                  [
                    { id: "video" as const, label: "Video" },
                    { id: "text" as const, label: "Text" },
                    { id: "audio" as const, label: "Audio" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={inspectorTab === tab.id}
                    className={
                      inspectorTab === tab.id
                        ? "pv-filmora-tab is-active"
                        : "pv-filmora-tab"
                    }
                    onClick={() => setInspectorTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              {templateInspector}
            </aside>

            <main className="pv-filmora-viewport">
              <div className="pv-filmora-viewport-head">
                <div
                  className="pv-filmora-viewport-mode"
                  role="tablist"
                  aria-label="Preview source"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewportMode === "live"}
                    className={
                      viewportMode === "live"
                        ? "pv-filmora-viewport-tab is-active"
                        : "pv-filmora-viewport-tab"
                    }
                    onClick={() => setViewportMode("live")}
                  >
                    Live edit
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewportMode === "export"}
                    disabled={
                      !clipPreview ||
                      clipPreview.timestampSeconds !==
                        liveMoment?.timestampSeconds
                    }
                    className={
                      viewportMode === "export"
                        ? "pv-filmora-viewport-tab is-active"
                        : "pv-filmora-viewport-tab"
                    }
                    onClick={() => setViewportMode("export")}
                  >
                    Exported MP4
                  </button>
                </div>
                <span className="pv-filmora-viewport-meta">
                  {template.aspectRatio === "reel"
                    ? "9:16"
                    : template.aspectRatio === "landscape"
                      ? "16:9"
                      : "1:1"}
                </span>
              </div>
              {livePlan && liveMoment && viewportMode === "live" ? (
                <ClipLivePreview
                  ref={livePreviewRef}
                  layout="filmora"
                  plan={livePlan}
                  quoteText={liveMoment.text}
                  template={template}
                  bedPreviewUrl={
                    template.mixBed && bedPreviewUrl ? bedPreviewUrl : null
                  }
                  onPlayback={onStudioPlayback}
                  onCaptionPosition={(x, y) =>
                    patchTemplate({ captionPosX: x, captionPosY: y })
                  }
                  onQuotePosition={(x, y) =>
                    patchTemplate({ quotePosX: x, quotePosY: y })
                  }
                />
              ) : clipPreview &&
                liveMoment &&
                viewportMode === "export" &&
                clipPreview.timestampSeconds === liveMoment.timestampSeconds ? (
                <div className="pv-filmora-viewport-inner">
                  <div
                    className={`pv-filmora-baked-frame is-${template.aspectRatio}`}
                  >
                    <video
                      key={clipPreview.url}
                      className="pv-filmora-baked-video"
                      src={clipPreview.url}
                      controls
                      playsInline
                      preload="metadata"
                    />
                  </div>
                  {clipPreviewCacheHint && (
                    <p className="pv-filmora-baked-hint">
                      {clipPreviewCacheHint}
                    </p>
                  )}
                </div>
              ) : (
                <div className="pv-filmora-viewport-empty">
                  <p>Select a moment from the media pool →</p>
                </div>
              )}
            </main>

            <aside className="pv-filmora-media" aria-label="Moments">
              <span className="pv-filmora-media-title">Media pool</span>
              <ul className="pv-filmora-media-list">
                {moments.map((m) => (
                  <li
                    key={`${m.label}-${m.timestampSeconds}`}
                    className={
                      liveMoment?.timestampSeconds === m.timestampSeconds
                        ? "is-selected"
                        : undefined
                    }
                  >
                    <button
                      type="button"
                      className="pv-filmora-media-card"
                      disabled={livePlanBusyAt === m.timestampSeconds}
                      onClick={() => void openLivePreview(m)}
                    >
                      <span className="pv-filmora-media-time">
                        {m.formattedTime}
                      </span>
                      <span className="pv-filmora-media-label">{m.label}</span>
                      <span className="pv-filmora-media-quote">{m.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </aside>
          </div>

          <ClipExportLoader
            open={exportBusyAt != null}
            momentTime={exportingMoment?.formattedTime}
            momentLabel={exportingMoment?.label}
            aspectLabel={exportAspectLabel}
          />

          {livePlan && viewportMode === "live" && (
            <ClipEditorTimeline
              duration={livePlan.durationSeconds}
              relSeconds={studioPlayback.relSeconds}
              playing={studioPlayback.playing}
              cues={livePlan.cues}
              template={template}
              bedLabel={activeBedLabel}
              disabled={!studioPlayback.ready}
              onTogglePlay={() => livePreviewRef.current?.togglePlay()}
              onScrub={(rel) => livePreviewRef.current?.seekRel(rel)}
            />
          )}
        </div>
      )}
    </section>
  );
}