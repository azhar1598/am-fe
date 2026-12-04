import { getApiUrl } from "./api";

export const ADMIN_KEY_STORAGE = "podverdict-admin-key";

export type AdminPublishStatus = {
  adminConfigured: boolean;
  geminiConfigured?: boolean;
  youtubeDiscoverConfigured?: boolean;
  ayrshareConfigured: boolean;
  webhookConfigured: boolean;
  publicSiteUrl: string;
  provider: string;
  metaConfigured?: boolean;
  metaPageName?: string | null;
  instagramConnected?: boolean;
  threadsConnected?: boolean;
  linkedinConfigured?: boolean;
  linkedinMemberName?: string | null;
  metaAppConfigured?: boolean;
  linkedinAppConfigured?: boolean;
};

export type AdminEpisodeSummary = {
  slug: string;
  title: string;
  channelName: string;
  thumbnailUrl: string;
  credibilityScore: number;
  signalToNoiseScore: number;
  checksCount: number;
  createdAt: string;
  archivedAt: string | null;
};

export type AdminEpisodeFilter = "active" | "archived" | "all";

export type AdminSocialPost = {
  id: string;
  episodeSlug: string;
  episodeTitle: string;
  platforms: string[];
  provider: string;
  status: "success" | "failed";
  message: string;
  shareUrl: string;
  createdAt: string;
};

export type ScheduledPost = {
  id: string;
  episodeSlug: string;
  episodeTitle: string;
  platforms: string[];
  scheduledAt: string;
  status: string;
  lastError: string | null;
  attempts: number;
  publishedAt: string | null;
  createdAt: string;
};

export type MetaConnectionInfo = {
  connected: boolean;
  pageName?: string;
  igUsername?: string | null;
  threadsConnected?: boolean;
};

function adminHeaders(adminKey: string): HeadersInit {
  return { "x-podverdict-admin-key": adminKey.trim() };
}

async function adminJson<T>(
  path: string,
  adminKey: string,
  init?: RequestInit,
): Promise<T | null> {
  const response = await fetch(`${getApiUrl()}${path}`, {
    ...init,
    headers: {
      ...adminHeaders(adminKey),
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) return null;
  return (await response.json()) as T;
}

export async function fetchAdminStatus(
  adminKey: string,
): Promise<AdminPublishStatus | null> {
  return adminJson<AdminPublishStatus>("/api/admin/status", adminKey);
}

export type DiscoverPodcastItem = {
  videoId: string;
  youtubeUrl: string;
  title: string;
  channelName: string;
  thumbnailUrl: string;
  publishedAt: string | null;
  viewCount: number | null;
  alreadyAnalyzed: boolean;
  analyzedSlug: string | null;
};

export type DiscoverPodcasterOption = {
  id: string;
  label: string;
  handle: string;
  channelId?: string;
  hint?: string;
};

export type DiscoverPodcastsResult = {
  source: "youtube_api" | "yt_dlp";
  query: string;
  podcaster?: { id: string; label: string; handle: string };
  items: DiscoverPodcastItem[];
  notice?: string;
};

export async function fetchDiscoverPodcasters(
  adminKey: string,
): Promise<DiscoverPodcasterOption[]> {
  const data = await adminJson<{ podcasters?: DiscoverPodcasterOption[] }>(
    "/api/admin/discover/podcasters",
    adminKey,
  );
  return data?.podcasters ?? [];
}

export async function fetchDiscoverPodcasts(
  adminKey: string,
  options: {
    podcasterId: string;
    q?: string;
    days?: number;
    limit?: number;
  },
): Promise<DiscoverPodcastsResult | null> {
  const params = new URLSearchParams();
  params.set("podcaster", options.podcasterId);
  if (options?.q) params.set("q", options.q);
  if (options?.days) params.set("days", String(options.days));
  if (options?.limit) params.set("limit", String(options.limit));
  const qs = params.toString();
  return adminJson<DiscoverPodcastsResult>(
    `/api/admin/discover/podcasts${qs ? `?${qs}` : ""}`,
    adminKey,
  );
}

export async function analyzeYoutubeAsAdmin(
  adminKey: string,
  youtubeUrl: string,
): Promise<
  | { ok: true; slug: string; cached: boolean; episodeUrl: string }
  | { ok: false; message: string }
> {
  const response = await fetch(`${getApiUrl()}/api/admin/analyze`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...adminHeaders(adminKey),
    },
    body: JSON.stringify({ youtubeUrl }),
  });
  const data = (await response.json().catch(() => ({}))) as {
    slug?: string;
    cached?: boolean;
    episodeUrl?: string;
    message?: string;
  };
  if (!response.ok) {
    return { ok: false, message: data.message ?? "Analysis failed." };
  }
  if (!data.slug || !data.episodeUrl) {
    return { ok: false, message: "Unexpected server response." };
  }
  return {
    ok: true,
    slug: data.slug,
    cached: Boolean(data.cached),
    episodeUrl: data.episodeUrl,
  };
}

export async function fetchAdminEpisodes(
  adminKey: string,
  limit = 100,
  filter: AdminEpisodeFilter = "all",
): Promise<AdminEpisodeSummary[]> {
  const params = new URLSearchParams();
  params.set("limit", String(limit));
  params.set("filter", filter);
  const data = await adminJson<{ episodes?: AdminEpisodeSummary[] }>(
    `/api/admin/episodes?${params.toString()}`,
    adminKey,
  );
  return data?.episodes ?? [];
}

async function adminMutation(
  adminKey: string,
  path: string,
  init: RequestInit,
): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  const response = await fetch(`${getApiUrl()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...adminHeaders(adminKey),
      ...(init.headers ?? {}),
    },
  });
  const data = (await response.json().catch(() => ({}))) as {
    message?: string;
  };
  if (!response.ok) {
    return { ok: false, message: data.message ?? "Request failed." };
  }
  return { ok: true, message: data.message ?? "Done." };
}

function adminEpisodePath(slug: string, suffix = "") {
  return `/api/admin/episodes/${encodeURIComponent(slug)}${suffix}`;
}

export function archiveAdminEpisode(adminKey: string, slug: string) {
  return adminMutation(adminKey, adminEpisodePath(slug, "/archive"), {
    method: "POST",
    body: "{}",
  });
}

export function restoreAdminEpisode(adminKey: string, slug: string) {
  return adminMutation(adminKey, adminEpisodePath(slug, "/restore"), {
    method: "POST",
    body: "{}",
  });
}

export function deleteAdminEpisode(adminKey: string, slug: string) {
  return adminMutation(adminKey, adminEpisodePath(slug), {
    method: "DELETE",
    body: JSON.stringify({ confirm: "DELETE" }),
  });
}

export async function fetchAdminSocialPosts(
  adminKey: string,
  options?: { slug?: string; limit?: number },
): Promise<AdminSocialPost[]> {
  const params = new URLSearchParams();
  if (options?.slug) params.set("slug", options.slug);
  if (options?.limit) params.set("limit", String(options.limit));
  const qs = params.toString();
  const data = await adminJson<{ posts?: AdminSocialPost[] }>(
    `/api/admin/posts${qs ? `?${qs}` : ""}`,
    adminKey,
  );
  return data?.posts ?? [];
}

export async function fetchScheduledPosts(
  adminKey: string,
): Promise<ScheduledPost[]> {
  const data = await adminJson<{ scheduled?: ScheduledPost[] }>(
    "/api/admin/scheduled",
    adminKey,
  );
  return data?.scheduled ?? [];
}

export async function fetchMetaConnection(
  adminKey: string,
): Promise<MetaConnectionInfo | null> {
  return adminJson<MetaConnectionInfo>("/api/admin/meta/connection", adminKey);
}

export async function fetchMetaConnectUrl(
  adminKey: string,
): Promise<string | null> {
  const data = await adminJson<{ url?: string }>(
    "/api/admin/meta/connect-url",
    adminKey,
  );
  return data?.url ?? null;
}

export async function fetchLinkedInConnectUrl(
  adminKey: string,
): Promise<string | null> {
  const data = await adminJson<{ url?: string }>(
    "/api/admin/linkedin/connect-url",
    adminKey,
  );
  return data?.url ?? null;
}

export async function publishEpisodeAsAdmin(
  slug: string,
  adminKey: string,
  platforms: string[],
): Promise<{
  ok: boolean;
  message?: string;
  provider?: string;
  details?: unknown;
}> {
  const response = await fetch(
    `${getApiUrl()}/api/admin/episodes/${slug}/publish`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...adminHeaders(adminKey),
      },
      body: JSON.stringify({ platforms }),
    },
  );
  return (await response.json()) as {
    ok: boolean;
    message?: string;
    provider?: string;
  };
}

export async function scheduleEpisodeAsAdmin(
  slug: string,
  adminKey: string,
  platforms: string[],
  scheduledAt: string,
): Promise<{ ok: boolean; message?: string }> {
  const response = await fetch(
    `${getApiUrl()}/api/admin/episodes/${slug}/schedule`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...adminHeaders(adminKey),
      },
      body: JSON.stringify({ platforms, scheduledAt }),
    },
  );
  const body = (await response.json()) as { ok?: boolean; message?: string };
  return { ok: response.ok, message: body.message };
}

export type ClipBedTrack = {
  id: string;
  label: string;
  filename: string;
};

export type ClipAspectRatio = "reel" | "landscape" | "square";

export type CaptionStyleId =
  | "classic"
  | "bold"
  | "minimal"
  | "boxed"
  | "neon"
  | "brand"
  | "sunset"
  | "ice"
  | "pulse";

export type ClipTemplate = {
  mixBed: boolean;
  bedTrackId: string | null;
  bedVolume: number;
  aspectRatio: ClipAspectRatio;
  overlayQuote: boolean;
  burnCaptions?: boolean;
  captionStyle?: CaptionStyleId;
  highlightQuoteWords?: boolean;
  /** 0.75–2.2; default 1.4 */
  captionScale?: number;
  captionPosX?: number;
  captionPosY?: number;
  quotePosX?: number;
  quotePosY?: number;
};

export const DEFAULT_CAPTION_SCALE = 1.4;

export type ClipSpeechCue = {
  startRel: number;
  endRel: number;
  text: string;
};

export type ClipLivePlan = {
  videoId: string;
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
  cues: ClipSpeechCue[];
};

export type ClipStudioYoutubeAuth = {
  configured: boolean;
  cookiesFromBrowser: string | null;
  cookiesFile: string | null;
};

export type CaptionStyleOption = {
  id: CaptionStyleId;
  label: string;
  hint: string;
};

export type ClipStudioState = {
  beds: ClipBedTrack[];
  bedsDir: string;
  template: ClipTemplate;
  captionStyles?: CaptionStyleOption[];
  youtubeAuth?: ClipStudioYoutubeAuth;
};

export async function fetchClipStudio(
  adminKey: string,
): Promise<ClipStudioState | null> {
  return adminJson<ClipStudioState>("/api/admin/clip-studio", adminKey);
}

export async function syncTrendingClipBedsAsAdmin(
  adminKey: string,
  maxTracks?: number,
): Promise<
  | {
      ok: true;
      added: string[];
      skipped: number;
      errors: string[];
      totalBeds: number;
    }
  | { ok: false; message?: string }
> {
  const response = await fetch(
    `${getApiUrl()}/api/admin/clip-beds/sync-trending`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...adminHeaders(adminKey),
      },
      body: JSON.stringify(maxTracks ? { maxTracks } : {}),
    },
  );
  const body = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    message?: string;
    added?: string[];
    skipped?: number;
    errors?: string[];
    totalBeds?: number;
  };
  if (!response.ok || !body.ok) {
    return { ok: false, message: body.message ?? "Import failed." };
  }
  return {
    ok: true,
    added: body.added ?? [],
    skipped: body.skipped ?? 0,
    errors: body.errors ?? [],
    totalBeds: body.totalBeds ?? 0,
  };
}

export async function saveClipTemplate(
  adminKey: string,
  template: ClipTemplate,
): Promise<{ ok: boolean; message?: string }> {
  const response = await fetch(`${getApiUrl()}/api/admin/clip-template`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...adminHeaders(adminKey),
    },
    body: JSON.stringify(template),
  });
  const body = (await response.json().catch(() => ({}))) as {
    message?: string;
  };
  return { ok: response.ok, message: body.message };
}

export async function fetchClipBedPreview(
  adminKey: string,
  trackId: string,
): Promise<Blob | null> {
  const response = await fetch(
    `${getApiUrl()}/api/admin/clip-beds/${encodeURIComponent(trackId)}/preview`,
    { headers: adminHeaders(adminKey) },
  );
  if (!response.ok) return null;
  const contentType =
    response.headers.get("Content-Type")?.split(";")[0]?.trim() ?? "audio/mpeg";
  const raw = await response.blob();
  if (raw.type && raw.type !== "application/octet-stream") return raw;
  return new Blob([await raw.arrayBuffer()], { type: contentType });
}

export type MomentClipRequest = {
  timestampSeconds: number;
  quoteText: string;
  mixBed?: boolean;
  bedTrackId?: string | null;
  bedVolume?: number;
  aspectRatio?: ClipAspectRatio;
  overlayQuote?: boolean;
  burnCaptions?: boolean;
  captionStyle?: CaptionStyleId;
  highlightQuoteWords?: boolean;
  captionScale?: number;
  captionPosX?: number;
  captionPosY?: number;
  quotePosX?: number;
  quotePosY?: number;
};

async function requestMomentClipAsAdmin(
  slug: string,
  adminKey: string,
  input: MomentClipRequest,
  mode: "preview" | "download",
): Promise<
  | {
      ok: true;
      blob: Blob;
      fileName: string;
      fromCache: boolean;
      durationSeconds: number | null;
    }
  | { ok: false; message: string }
> {
  const path =
    mode === "preview"
      ? `/api/admin/episodes/${slug}/moment-clip/preview`
      : `/api/admin/episodes/${slug}/moment-clip`;
  const response = await fetch(`${getApiUrl()}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...adminHeaders(adminKey),
    },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    return {
      ok: false,
      message:
        data.message ??
        (mode === "preview"
          ? "Could not render preview."
          : "Could not export clip."),
    };
  }
  const contentType =
    response.headers.get("Content-Type")?.split(";")[0]?.trim() ?? "video/mp4";
  const raw = await response.blob();
  const blob =
    raw.type && raw.type !== "application/octet-stream"
      ? raw
      : new Blob([await raw.arrayBuffer()], { type: contentType });
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="([^"]+)"/);
  const fileName =
    match?.[1] ?? `podverdict-clip-${input.timestampSeconds}.mp4`;
  const fromCache =
    response.headers.get("X-Podverdict-Clip-Cache")?.toLowerCase() === "hit";
  const durRaw = response.headers.get("X-Podverdict-Clip-Duration");
  const durationSeconds = durRaw ? Number(durRaw) : null;
  return {
    ok: true,
    blob,
    fileName,
    fromCache,
    durationSeconds: Number.isFinite(durationSeconds)
      ? durationSeconds
      : null,
  };
}

export async function fetchMomentClipLivePlan(
  slug: string,
  adminKey: string,
  input: { timestampSeconds: number; quoteText: string },
): Promise<{ ok: true; plan: ClipLivePlan } | { ok: false; message: string }> {
  const response = await fetch(
    `${getApiUrl()}/api/admin/episodes/${slug}/moment-clip/live-plan`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...adminHeaders(adminKey),
      },
      body: JSON.stringify(input),
    },
  );
  const data = (await response.json().catch(() => ({}))) as ClipLivePlan & {
    message?: string;
  };
  if (!response.ok) {
    return {
      ok: false,
      message: data.message ?? "Could not load live preview.",
    };
  }
  return { ok: true, plan: data };
}

export async function previewMomentClipAsAdmin(
  slug: string,
  adminKey: string,
  input: MomentClipRequest,
) {
  return requestMomentClipAsAdmin(slug, adminKey, input, "preview");
}

export async function downloadMomentClipAsAdmin(
  slug: string,
  adminKey: string,
  input: MomentClipRequest,
) {
  return requestMomentClipAsAdmin(slug, adminKey, input, "download");
}

export async function cancelScheduledPost(
  id: string,
  adminKey: string,
): Promise<boolean> {
  const response = await fetch(`${getApiUrl()}/api/admin/scheduled/${id}/cancel`, {
    method: "POST",
    headers: adminHeaders(adminKey),
  });
  return response.ok;
}