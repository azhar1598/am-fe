import type { EpisodeAnalysis } from "@/lib/types";

/** Plain-language hint for admin clips / scorecard when moments are missing. */
export function transcriptAvailabilityHint(
  analysis: EpisodeAnalysis | undefined,
): string | null {
  if (!analysis) return null;

  const tm = analysis.transcriptMoments;
  if (tm?.source === "unavailable") {
    if (tm.unavailableReason === "no_captions_on_video") {
      return "YouTube does not expose any caption track for this video. Clips need a transcript (manual subs or auto-captions).";
    }
    if (tm.unavailableDetail?.trim()) return tm.unavailableDetail.trim();
    if (tm.unavailableReason === "captions_not_downloaded") {
      return "We could not download the transcript. Ensure yt-dlp is installed and set PODVERDICT_YT_DLP_COOKIES_FROM_BROWSER=chrome in backend/.env, then restart.";
    }
  }

  if (analysis.hasCaptions === false) {
    return "Caption metadata was missing when this episode was analyzed. Many podcasts (including JRE) still have English auto-captions on YouTube — try Find lines & moments; the backend uses yt-dlp when the lightweight fetch fails.";
  }

  if (analysis.hasCaptions && (analysis.captionLanguages?.length ?? 0) > 0) {
    const langs = analysis.captionLanguages!.slice(0, 6).join(", ");
    return `Captions on YouTube: ${langs}${(analysis.captionLanguages?.length ?? 0) > 6 ? ", …" : ""}.`;
  }

  return null;
}