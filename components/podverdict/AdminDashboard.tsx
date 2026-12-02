"use client";

import { useLocalStorage } from "@mantine/hooks";
import {
  ArrowLeft,
  ExternalLink,
  LayoutDashboard,
  Megaphone,
  RefreshCw,
  Shield,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

import AdminMomentClips from "@/components/podverdict/AdminMomentClips";

import {
  ADMIN_KEY_STORAGE,
  cancelScheduledPost,
  fetchAdminEpisodes,
  fetchAdminSocialPosts,
  fetchAdminStatus,
  fetchLinkedInConnectUrl,
  fetchMetaConnectUrl,
  fetchMetaConnection,
  fetchScheduledPosts,
  publishEpisodeAsAdmin,
  scheduleEpisodeAsAdmin,
  type AdminEpisodeSummary,
  type AdminPublishStatus,
  type AdminSocialPost,
  type MetaConnectionInfo,
  type ScheduledPost,
} from "@/lib/admin";

const PLATFORMS: { id: string; label: string }[] = [
  { id: "x", label: "X" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "facebook", label: "Facebook" },
  { id: "instagram", label: "Instagram" },
  { id: "threads", label: "Threads" },
  { id: "reddit", label: "Reddit" },
];

const DEFAULT_PLATFORMS = ["facebook", "instagram", "linkedin", "threads"];

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function AdminDashboard() {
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
  const [tab, setTab] = useState<
    "scorecards" | "clips" | "social" | "scheduled" | "connections"
  >("scorecards");
  const [clipSlug, setClipSlug] = useState<string | null>(null);
  const [scheduled, setScheduled] = useState<ScheduledPost[]>([]);
  const [metaInfo, setMetaInfo] = useState<MetaConnectionInfo | null>(null);
  const [scheduleAt, setScheduleAt] = useState("");
  const searchParams = useSearchParams();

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
  }, [searchParams]);

  const loadData = useCallback(async () => {
    if (!activeKey) return;
    setLoading(true);
    setError(null);
    try {
      const [st, eps, social, sched, meta] = await Promise.all([
        fetchAdminStatus(activeKey),
        fetchAdminEpisodes(activeKey),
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
      setTab("social");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed.");
      await loadData();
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
      setTab("scheduled");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Schedule failed.");
    } finally {
      setPublishBusy(false);
    }
  };

  return (
    <div className="pv-shell">
      <main className="pv-admin-dashboard">
        <header className="pv-admin-top">
          <div>
            <Link href="/" className="pv-admin-back">
              <ArrowLeft size={16} />
              PodVerdict
            </Link>
            <span className="pv-overline">Private</span>
            <h1>
              <LayoutDashboard
                size={28}
                style={{ verticalAlign: "middle", marginRight: "0.35rem" }}
              />
              Admin dashboard
            </h1>
          </div>
          {activeKey && (
            <div className="pv-admin-meta">
              <span>
                Provider: <strong>{status?.provider ?? "…"}</strong>
              </span>
              <button type="button" onClick={() => setStoredKey("")}>
                Lock
              </button>
            </div>
          )}
        </header>

        {!activeKey ? (
          <section className="pv-admin-gate">
            <Shield size={22} />
            <h2>Sign in</h2>
            <p style={{ color: "var(--pv-muted)", fontSize: "0.85rem" }}>
              Enter <code>PODVERDICT_ADMIN_SECRET</code> to manage your
              scorecards and social posts.
            </p>
            <form className="pv-admin-key-form" onSubmit={unlock}>
              <input
                type="password"
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="Admin secret"
                autoComplete="off"
              />
              <button type="submit">Continue</button>
            </form>
            {error && <p className="pv-admin-error">{error}</p>}
          </section>
        ) : (
          <>
            {status && (
              <div className="pv-admin-provider-banner">
                <span>
                  Direct APIs: Meta{" "}
                  {status.metaConfigured
                    ? `(${status.metaPageName})`
                    : status.metaAppConfigured
                      ? "— not connected"
                      : "— add META_APP_*"}{" "}
                  · LinkedIn{" "}
                  {status.linkedinConfigured
                    ? `(${status.linkedinMemberName ?? "connected"})`
                    : status.linkedinAppConfigured
                      ? "— not connected"
                      : "— add LINKEDIN_*"}{" "}
                  · X still manual unless you add a paid X API.
                </span>
              </div>
            )}

            {notice && <p className="pv-admin-ok">{notice}</p>}
            {error && <p className="pv-admin-error">{error}</p>}

            {publishSlug && publishingEpisode && (
              <section className="pv-admin-publish-panel">
                <h3>Publish: {publishingEpisode.title}</h3>
                <div className="pv-admin-platforms">
                  {PLATFORMS.map((p) => (
                    <label key={p.id}>
                      <input
                        type="checkbox"
                        checked={selectedPlatforms.includes(p.id)}
                        onChange={() => togglePlatform(p.id)}
                      />
                      {p.label}
                    </label>
                  ))}
                </div>
                <label className="pv-admin-schedule-when">
                  Schedule (optional)
                  <input
                    type="datetime-local"
                    value={scheduleAt}
                    onChange={(e) => setScheduleAt(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="pv-admin-publish-confirm"
                  disabled={
                    publishBusy ||
                    selectedPlatforms.length === 0 ||
                    !canPublishDirect
                  }
                  onClick={() => void runPublish(publishSlug)}
                >
                  <Megaphone size={16} />
                  {publishBusy ? "Publishing…" : "Post now"}
                </button>
                <button
                  type="button"
                  className="pv-admin-publish-confirm"
                  style={{ background: "var(--pv-ink)" }}
                  disabled={
                    publishBusy ||
                    selectedPlatforms.length === 0 ||
                    !scheduleAt ||
                    !canPublishDirect
                  }
                  onClick={() => void runSchedule(publishSlug)}
                >
                  Schedule
                </button>
                <button
                  type="button"
                  className="pv-admin-cancel"
                  onClick={() => setPublishSlug(null)}
                >
                  Cancel
                </button>
              </section>
            )}

            <div className="pv-admin-toolbar">
              <div className="pv-admin-tabs">
                <button
                  type="button"
                  className={tab === "scorecards" ? "is-active" : ""}
                  onClick={() => setTab("scorecards")}
                >
                  Your scorecards ({episodes.length})
                </button>
                <button
                  type="button"
                  className={tab === "clips" ? "is-active" : ""}
                  onClick={() => setTab("clips")}
                >
                  Clips
                </button>
                <button
                  type="button"
                  className={tab === "social" ? "is-active" : ""}
                  onClick={() => setTab("social")}
                >
                  Log ({posts.length})
                </button>
                <button
                  type="button"
                  className={tab === "scheduled" ? "is-active" : ""}
                  onClick={() => setTab("scheduled")}
                >
                  Queue ({scheduled.length})
                </button>
                <button
                  type="button"
                  className={tab === "connections" ? "is-active" : ""}
                  onClick={() => setTab("connections")}
                >
                  Connect
                </button>
              </div>
              <button
                type="button"
                onClick={() => void loadData()}
                disabled={loading}
              >
                <RefreshCw size={14} />
                Refresh
              </button>
            </div>

            {tab === "scorecards" && (
              <>
                {episodes.length === 0 && !loading ? (
                  <p className="pv-admin-empty">
                    No analyzed episodes in your database yet. Run an analysis
                    from the home page first.
                  </p>
                ) : (
                  <div className="pv-admin-table-wrap">
                    <table className="pv-admin-table">
                      <thead>
                        <tr>
                          <th>Episode</th>
                          <th>Scores</th>
                          <th>Checks</th>
                          <th>Social</th>
                          <th>Analyzed</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {episodes.map((ep) => (
                          <tr key={ep.slug}>
                            <td>
                              <div className="pv-admin-ep-title">
                                <Image
                                  src={ep.thumbnailUrl}
                                  alt=""
                                  width={56}
                                  height={32}
                                  className="pv-admin-thumb"
                                />
                                <span>
                                  <span>{ep.title}</span>
                                  <small>{ep.channelName}</small>
                                </span>
                              </div>
                            </td>
                            <td>
                              {ep.credibilityScore} / {ep.signalToNoiseScore}
                            </td>
                            <td>{ep.checksCount}</td>
                            <td>{postsBySlug.get(ep.slug) ?? 0} sends</td>
                            <td>{formatWhen(ep.createdAt)}</td>
                            <td>
                              <div className="pv-admin-row-actions">
                                <Link href={`/episode/${ep.slug}`}>
                                  <ExternalLink size={12} />
                                  View
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPublishSlug(ep.slug);
                                    setNotice(null);
                                  }}
                                >
                                  <Megaphone size={12} />
                                  Publish
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSlugDraft(ep.slug);
                                    setSlugApplied(ep.slug);
                                    setTab("social");
                                  }}
                                >
                                  Log
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setClipSlug(ep.slug);
                                    setTab("clips");
                                  }}
                                >
                                  Clips
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {tab === "clips" && (
              <div className="pv-admin-clips-panel">
                {episodes.length === 0 ? (
                  <p className="pv-admin-empty">Analyze an episode first.</p>
                ) : (
                  <>
                    <label className="pv-admin-clips-pick">
                      Scorecard
                      <select
                        value={clipSlug ?? episodes[0]?.slug ?? ""}
                        onChange={(event) =>
                          setClipSlug(event.currentTarget.value || null)
                        }
                      >
                        {episodes.map((ep) => (
                          <option key={ep.slug} value={ep.slug}>
                            {ep.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    {(clipSlug ?? episodes[0]?.slug) && (
                      <AdminMomentClips
                        adminKey={activeKey}
                        slug={clipSlug ?? episodes[0]!.slug}
                        title={
                          episodes.find(
                            (e) =>
                              e.slug === (clipSlug ?? episodes[0]?.slug),
                          )?.title
                        }
                      />
                    )}
                  </>
                )}
              </div>
            )}

            {tab === "connections" && (
              <section className="pv-admin-connect-grid">
                <article>
                  <h3>Meta — Facebook, Instagram, Threads</h3>
                  <p>
                    {metaInfo?.connected
                      ? `Page: ${metaInfo.pageName}${
                          metaInfo.igUsername
                            ? ` · IG @${metaInfo.igUsername}`
                            : ""
                        }`
                      : "Connect a Facebook Page with Instagram Professional linked."}
                  </p>
                  <button type="button" onClick={() => void connectMeta()}>
                    {metaInfo?.connected ? "Reconnect Meta" : "Connect Meta"}
                  </button>
                </article>
                <article>
                  <h3>LinkedIn</h3>
                  <p>
                    {status?.linkedinConfigured
                      ? `Posting as ${status.linkedinMemberName ?? "member"}`
                      : "OAuth for w_member_social posting."}
                  </p>
                  <button type="button" onClick={() => void connectLinkedIn()}>
                    {status?.linkedinConfigured
                      ? "Reconnect LinkedIn"
                      : "Connect LinkedIn"}
                  </button>
                </article>
                <article>
                  <h3>X</h3>
                  <p>
                    No free posting API — use Share to social on the episode for
                    manual X posts.
                  </p>
                </article>
              </section>
            )}

            {tab === "scheduled" && (
              <>
                {scheduled.length === 0 && !loading ? (
                  <p className="pv-admin-empty">
                    No queued posts. Use Schedule on a scorecard.
                  </p>
                ) : (
                  <div className="pv-admin-table-wrap">
                    <table className="pv-admin-table">
                      <thead>
                        <tr>
                          <th>Runs at</th>
                          <th>Scorecard</th>
                          <th>Platforms</th>
                          <th>Status</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {scheduled.map((row) => (
                          <tr key={row.id}>
                            <td>{formatWhen(row.scheduledAt)}</td>
                            <td>{row.episodeTitle}</td>
                            <td>
                              <div className="pv-admin-platform-chips">
                                {row.platforms.map((p) => (
                                  <span key={p}>{p}</span>
                                ))}
                              </div>
                            </td>
                            <td>
                              <span className="pv-admin-msg">
                                {row.status}
                                {row.lastError ? ` — ${row.lastError}` : ""}
                              </span>
                            </td>
                            <td>
                              {row.status === "pending" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void cancelScheduledPost(row.id, activeKey).then(
                                      () => loadData(),
                                    )
                                  }
                                >
                                  Cancel
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {tab === "social" && (
              <>
                <div className="pv-admin-filter-row">
                  <input
                    value={slugDraft}
                    onChange={(e) => setSlugDraft(e.target.value)}
                    placeholder="Filter by scorecard slug (optional)"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSlugApplied(slugDraft.trim());
                    }}
                  >
                    Apply filter
                  </button>
                  {slugApplied && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlugDraft("");
                        setSlugApplied("");
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
                {posts.length === 0 && !loading && (
                  <p className="pv-admin-empty">
                    No social posts logged yet. Run{" "}
                    <code>sql/podverdict_admin_social_posts.sql</code> in
                    Supabase if publish logging is missing.
                  </p>
                )}
                {posts.length > 0 && (
                  <div className="pv-admin-table-wrap">
                    <table className="pv-admin-table">
                      <thead>
                        <tr>
                          <th>When</th>
                          <th>Scorecard</th>
                          <th>Platforms</th>
                          <th>Status</th>
                          <th>Message</th>
                        </tr>
                      </thead>
                      <tbody>
                        {posts.map((post) => (
                          <tr key={post.id}>
                            <td>{formatWhen(post.createdAt)}</td>
                            <td className="pv-admin-post-title">
                              <button
                                type="button"
                                onClick={() => {
                                  setSlugDraft(post.episodeSlug);
                                  setSlugApplied(post.episodeSlug);
                                }}
                              >
                                {post.episodeTitle}
                              </button>
                              <small
                                style={{
                                  display: "block",
                                  color: "var(--pv-muted)",
                                }}
                              >
                                {post.episodeSlug}
                              </small>
                            </td>
                            <td>
                              <div className="pv-admin-platform-chips">
                                {post.platforms.map((p) => (
                                  <span key={p}>{p}</span>
                                ))}
                              </div>
                            </td>
                            <td>
                              <span
                                className={`pv-admin-status ${post.status === "success" ? "is-ok" : "is-fail"}`}
                              >
                                {post.status}
                              </span>
                            </td>
                            <td>
                              <span
                                className="pv-admin-msg"
                                title={post.message}
                              >
                                {post.message}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}