"use client";

import { useLocalStorage } from "@mantine/hooks";
import { useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  ADMIN_KEY_STORAGE,
  analyzeYoutubeAsAdmin,
  fetchAdminEpisodes,
  fetchAdminSocialPosts,
  fetchAdminStatus,
  fetchDiscoverPodcasters,
  fetchDiscoverPodcasts,
  fetchLinkedInConnectUrl,
  fetchMetaConnectUrl,
  fetchMetaConnection,
  fetchScheduledPosts,
  publishEpisodeAsAdmin,
  scheduleEpisodeAsAdmin,
  type AdminEpisodeSummary,
  type AdminPublishStatus,
  type AdminSocialPost,
  type DiscoverPodcastItem,
  type DiscoverPodcasterOption,
  type MetaConnectionInfo,
  type ScheduledPost,
} from "@/lib/admin";
import { ADMIN_ROUTES } from "@/lib/adminRoutes";

export const ADMIN_PLATFORMS: { id: string; label: string }[] = [
  { id: "x", label: "X" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "facebook", label: "Facebook" },
  { id: "instagram", label: "Instagram" },
  { id: "threads", label: "Threads" },
  { id: "reddit", label: "Reddit" },
];

const DEFAULT_PLATFORMS = ["facebook", "instagram", "linkedin", "threads"];

type AdminContextValue = {
  activeKey: string;
  draftKey: string;
  setDraftKey: (v: string) => void;
  unlock: (e: FormEvent) => void;
  lock: () => void;
  status: AdminPublishStatus | null;
  episodes: AdminEpisodeSummary[];
  posts: AdminSocialPost[];
  scheduled: ScheduledPost[];
  metaInfo: MetaConnectionInfo | null;
  loading: boolean;
  loadData: () => Promise<void>;
  notice: string | null;
  setNotice: (v: string | null) => void;
  error: string | null;
  setError: (v: string | null) => void;
  postsBySlug: Map<string, number>;
  publishSlug: string | null;
  setPublishSlug: (v: string | null) => void;
  publishingEpisode: AdminEpisodeSummary | undefined;
  selectedPlatforms: string[];
  togglePlatform: (id: string) => void;
  publishBusy: boolean;
  runPublish: (slug: string) => Promise<void>;
  runSchedule: (slug: string) => Promise<void>;
  scheduleAt: string;
  setScheduleAt: (v: string) => void;
  canPublishDirect: boolean;
  connectMeta: () => Promise<void>;
  connectLinkedIn: () => Promise<void>;
  slugDraft: string;
  setSlugDraft: (v: string) => void;
  slugApplied: string;
  setSlugApplied: (v: string) => void;
  discoverPodcasters: DiscoverPodcasterOption[];
  selectedPodcasterId: string;
  setSelectedPodcasterId: (v: string) => void;
  discoverTopic: string;
  setDiscoverTopic: (v: string) => void;
  discoverDays: number;
  setDiscoverDays: (v: number) => void;
  discoverBusy: boolean;
  discoverNotice: string | null;
  discoverSource: string | null;
  discoverItems: DiscoverPodcastItem[];
  setDiscoverItems: React.Dispatch<React.SetStateAction<DiscoverPodcastItem[]>>;
  loadDiscoverPodcasters: () => Promise<void>;
  loadDiscover: () => Promise<void>;
  analyzeBusyId: string | null;
  runAdminAnalyze: (youtubeUrl: string, videoId: string) => Promise<void>;
};

const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used within AdminProvider");
  return ctx;
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [storedKey, setStoredKey] = useLocalStorage({
    key: ADMIN_KEY_STORAGE,
    defaultValue: "",
  });
  const [draftKey, setDraftKey] = useState("");
  const [status, setStatus] = useState<AdminPublishStatus | null>(null);
  const [episodes, setEpisodes] = useState<AdminEpisodeSummary[]>([]);
  const [posts, setPosts] = useState<AdminSocialPost[]>([]);
  const [slugDraft, setSlugDraft] = useState("");
  const [slugApplied, setSlugApplied] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] =
    useState<string[]>(DEFAULT_PLATFORMS);
  const [publishSlug, setPublishSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [publishBusy, setPublishBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [discoverPodcasters, setDiscoverPodcasters] = useState<
    DiscoverPodcasterOption[]
  >([]);
  const [selectedPodcasterId, setSelectedPodcasterId] = useState("");
  const [discoverTopic, setDiscoverTopic] = useState("");
  const [discoverDays, setDiscoverDays] = useState(30);
  const [discoverBusy, setDiscoverBusy] = useState(false);
  const [discoverNotice, setDiscoverNotice] = useState<string | null>(null);
  const [discoverSource, setDiscoverSource] = useState<string | null>(null);
  const [discoverItems, setDiscoverItems] = useState<DiscoverPodcastItem[]>([]);
  const [analyzeBusyId, setAnalyzeBusyId] = useState<string | null>(null);
  const [scheduled, setScheduled] = useState<ScheduledPost[]>([]);
  const [metaInfo, setMetaInfo] = useState<MetaConnectionInfo | null>(null);
  const [scheduleAt, setScheduleAt] = useState("");

  const activeKey = storedKey.trim();

  useEffect(() => {
    const oauth = searchParams.get("oauth");
    const connected = searchParams.get("connected");
    const err = searchParams.get("error");
    if (err) setError(decodeURIComponent(err));
    if (connected && oauth === "meta") {
      setNotice(
        `Meta connected${searchParams.get("page") ? ` — ${searchParams.get("page")}` : ""}.`,
      );
    }
    if (connected && oauth === "linkedin") {
      setNotice("LinkedIn connected.");
    }
    const slug = searchParams.get("slug");
    if (slug) {
      setSlugDraft(slug);
      setSlugApplied(slug);
    }
    const publish = searchParams.get("publish");
    if (publish) setPublishSlug(publish);
  }, [searchParams]);

  const loadData = useCallback(async () => {
    if (!activeKey) return;
    setLoading(true);
    setError(null);
    try {
      const [st, eps, social, sched, meta] = await Promise.all([
        fetchAdminStatus(activeKey),
        fetchAdminEpisodes(activeKey, 200, "all"),
        fetchAdminSocialPosts(activeKey, {
          slug: slugApplied.trim() || undefined,
          limit: 80,
        }),
        fetchScheduledPosts(activeKey),
        fetchMetaConnection(activeKey),
      ]);
      if (!st) {
        setError("Invalid admin key or server not configured.");
        setStoredKey("");
        return;
      }
      setStatus(st);
      setEpisodes(eps);
      setPosts(social);
      setScheduled(sched);
      setMetaInfo(meta);
    } catch {
      setError("Could not load admin dashboard.");
    } finally {
      setLoading(false);
    }
  }, [activeKey, setStoredKey, slugApplied]);

  useEffect(() => {
    if (!activeKey) {
      setStatus(null);
      setEpisodes([]);
      setPosts([]);
      return;
    }
    void loadData();
  }, [activeKey, loadData]);

  const loadDiscoverPodcasters = useCallback(async () => {
    if (!activeKey) return;
    const list = await fetchDiscoverPodcasters(activeKey);
    setDiscoverPodcasters(list);
    setSelectedPodcasterId((prev) => prev || list[0]?.id || "");
  }, [activeKey]);

  const loadDiscover = useCallback(async () => {
    if (!activeKey) return;
    if (!selectedPodcasterId) {
      setError("Choose a podcaster first.");
      return;
    }
    setDiscoverBusy(true);
    setDiscoverNotice(null);
    setError(null);
    try {
      const result = await fetchDiscoverPodcasts(activeKey, {
        podcasterId: selectedPodcasterId,
        q: discoverTopic.trim() || undefined,
        days: discoverDays,
        limit: 20,
      });
      if (!result) {
        setError("Could not load discover list.");
        setDiscoverItems([]);
        return;
      }
      setDiscoverItems(result.items);
      setDiscoverSource(result.source);
      setDiscoverNotice(result.notice ?? null);
    } catch {
      setError("Discover search failed.");
    } finally {
      setDiscoverBusy(false);
    }
  }, [activeKey, selectedPodcasterId, discoverTopic, discoverDays]);

  const runAdminAnalyze = async (youtubeUrl: string, videoId: string) => {
    setAnalyzeBusyId(videoId);
    setError(null);
    setNotice(null);
    try {
      const result = await analyzeYoutubeAsAdmin(activeKey, youtubeUrl);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setNotice(
        result.cached
          ? "Already analyzed — scorecard ready."
          : "Analysis complete.",
      );
      await loadData();
      setDiscoverItems((prev) =>
        prev.map((item) =>
          item.videoId === videoId
            ? {
                ...item,
                alreadyAnalyzed: true,
                analyzedSlug: result.slug,
              }
            : item,
        ),
      );
    } finally {
      setAnalyzeBusyId(null);
    }
  };

  const postsBySlug = useMemo(() => {
    const map = new Map<string, number>();
    for (const post of posts) {
      map.set(post.episodeSlug, (map.get(post.episodeSlug) ?? 0) + 1);
    }
    return map;
  }, [posts]);

  const unlock = (event: FormEvent) => {
    event.preventDefault();
    setStoredKey(draftKey.trim());
    setError(null);
  };

  const lock = () => setStoredKey("");

  const togglePlatform = (id: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  };

  const runPublish = async (slug: string) => {
    if (!activeKey || selectedPlatforms.length === 0) return;
    setPublishBusy(true);
    setNotice(null);
    setError(null);
    try {
      const result = await publishEpisodeAsAdmin(
        slug,
        activeKey,
        selectedPlatforms,
      );
      if (!result.ok) {
        throw new Error(result.message ?? "Publish failed.");
      }
      setNotice(result.message ?? "Published.");
      setPublishSlug(null);
      await loadData();
      router.push(ADMIN_ROUTES.social);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed.");
      await loadData();
    } finally {
      setPublishBusy(false);
    }
  };

  const runSchedule = async (slug: string) => {
    if (!activeKey || !scheduleAt || selectedPlatforms.length === 0) return;
    setPublishBusy(true);
    setNotice(null);
    setError(null);
    try {
      const iso = new Date(scheduleAt).toISOString();
      const result = await scheduleEpisodeAsAdmin(
        slug,
        activeKey,
        selectedPlatforms,
        iso,
      );
      if (!result.ok) {
        throw new Error(result.message ?? "Could not schedule.");
      }
      setNotice("Scheduled.");
      setPublishSlug(null);
      setScheduleAt("");
      await loadData();
      router.push(ADMIN_ROUTES.scheduled);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Schedule failed.");
    } finally {
      setPublishBusy(false);
    }
  };

  const publishingEpisode = episodes.find((e) => e.slug === publishSlug);

  const canPublishDirect = Boolean(
    status?.metaConfigured ||
      status?.linkedinConfigured ||
      status?.ayrshareConfigured ||
      status?.webhookConfigured,
  );

  const connectMeta = async () => {
    const url = await fetchMetaConnectUrl(activeKey);
    if (!url) {
      setError("Set META_APP_ID / META_APP_SECRET on the backend.");
      return;
    }
    window.location.href = url;
  };

  const connectLinkedIn = async () => {
    const url = await fetchLinkedInConnectUrl(activeKey);
    if (!url) {
      setError("Set LINKEDIN_CLIENT_ID / LINKEDIN_CLIENT_SECRET on the backend.");
      return;
    }
    window.location.href = url;
  };

  const value: AdminContextValue = {
    activeKey,
    draftKey,
    setDraftKey,
    unlock,
    lock,
    status,
    episodes,
    posts,
    scheduled,
    metaInfo,
    loading,
    loadData,
    notice,
    setNotice,
    error,
    setError,
    postsBySlug,
    publishSlug,
    setPublishSlug,
    publishingEpisode,
    selectedPlatforms,
    togglePlatform,
    publishBusy,
    runPublish,
    runSchedule,
    scheduleAt,
    setScheduleAt,
    canPublishDirect,
    connectMeta,
    connectLinkedIn,
    slugDraft,
    setSlugDraft,
    slugApplied,
    setSlugApplied,
    discoverPodcasters,
    selectedPodcasterId,
    setSelectedPodcasterId,
    discoverTopic,
    setDiscoverTopic,
    discoverDays,
    setDiscoverDays,
    discoverBusy,
    discoverNotice,
    discoverSource,
    discoverItems,
    setDiscoverItems,
    loadDiscoverPodcasters,
    loadDiscover,
    analyzeBusyId,
    runAdminAnalyze,
  };

  return (
    <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
  );
}