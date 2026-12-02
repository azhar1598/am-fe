import type { EpisodeRecord } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5055";

export function getApiUrl() {
  return API_URL.replace(/\/$/, "");
}

export async function fetchTrending(limit = 6): Promise<EpisodeRecord[]> {
  const response = await fetch(
    `${getApiUrl()}/api/episodes/trending?limit=${limit}`,
    { next: { revalidate: 60 } },
  );
  if (!response.ok) return [];
  const data = (await response.json()) as { episodes?: EpisodeRecord[] };
  return data.episodes ?? [];
}

export async function fetchEpisodeBySlug(
  slug: string,
): Promise<EpisodeRecord | null> {
  const response = await fetch(`${getApiUrl()}/api/episodes/${slug}`, {
    next: { revalidate: 300 },
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { episode?: EpisodeRecord };
  return data.episode ?? null;
}

export async function refreshTranscriptMoments(
  slug: string,
  geminiApiKey: string,
): Promise<{
  episode: EpisodeRecord;
  ok: boolean;
  message?: string;
  notice?: string;
}> {
  const response = await fetch(
    `${getApiUrl()}/api/episodes/${slug}/transcript-moments`,
    {
      method: "POST",
      headers: {
        "x-gemini-api-key": geminiApiKey.trim(),
      },
    },
  );
  const data = (await response.json()) as {
    episode?: EpisodeRecord;
    message?: string;
  };
  if (!response.ok || !data.episode) {
    return {
      episode: data.episode as EpisodeRecord,
      ok: false,
      message: data.message ?? "Could not extract moments.",
    };
  }
  return {
    episode: data.episode,
    ok: true,
    notice: data.message,
  };
}
