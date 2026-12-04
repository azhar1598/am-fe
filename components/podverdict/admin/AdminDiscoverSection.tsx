"use client";

import { ExternalLink, Megaphone, Radar } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";

import { ADMIN_ROUTES } from "@/lib/adminRoutes";
import { formatWhen } from "@/lib/adminFormat";

import { useAdmin } from "./AdminProvider";

export function AdminDiscoverSection() {
  const {
    status,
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
    setPublishSlug,
    setSlugDraft,
    setSlugApplied,
  } = useAdmin();

  useEffect(() => {
    void loadDiscoverPodcasters();
  }, [loadDiscoverPodcasters]);

  return (
    <section className="pv-admin-discover pv-admin-panel">
      <div
        className="pv-admin-discover-chips"
        role="listbox"
        aria-label="Popular podcasters"
      >
        {discoverPodcasters.map((p) => (
          <button
            key={p.id}
            type="button"
            role="option"
            aria-selected={selectedPodcasterId === p.id}
            className={
              selectedPodcasterId === p.id
                ? "pv-admin-discover-chip is-active"
                : "pv-admin-discover-chip"
            }
            onClick={() => {
              setSelectedPodcasterId(p.id);
              setDiscoverItems([]);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      {!status?.geminiConfigured && (
        <p className="pv-admin-error">
          Set <code>GEMINI_API_KEY</code> on the backend to analyze new videos
          from Discover.
        </p>
      )}
      <form
        className="pv-admin-discover-form"
        onSubmit={(e) => {
          e.preventDefault();
          void loadDiscover();
        }}
      >
        <label>
          Topic in episode title (optional)
          <input
            type="search"
            value={discoverTopic}
            onChange={(e) => setDiscoverTopic(e.target.value)}
            placeholder="e.g. AI, health, election"
            disabled={!selectedPodcasterId}
          />
        </label>
        <label>
          Last N days
          <select
            value={discoverDays}
            onChange={(e) => setDiscoverDays(Number(e.currentTarget.value))}
          >
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
            <option value={60}>60 days</option>
          </select>
        </label>
        <button type="submit" disabled={discoverBusy || !selectedPodcasterId}>
          <Radar size={14} aria-hidden />
          {discoverBusy ? "Searching…" : "Search episodes"}
        </button>
      </form>
      {discoverNotice && (
        <p className="pv-clip-editor-note">{discoverNotice}</p>
      )}
      {discoverSource && (
        <p className="pv-admin-discover-meta">
          Source: {discoverSource === "youtube_api" ? "YouTube API" : "yt-dlp"}
        </p>
      )}
      {discoverItems.length === 0 && !discoverBusy ? (
        <p className="pv-admin-empty">
          Choose a podcaster above, then Search episodes.
        </p>
      ) : discoverItems.length > 0 ? (
        <div className="pv-admin-table-wrap">
          <table className="pv-admin-table">
            <thead>
              <tr>
                <th>Video</th>
                <th>Views</th>
                <th>Published</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {discoverItems.map((item) => (
                <tr key={item.videoId}>
                  <td>
                    <div className="pv-admin-ep-title">
                      <Image
                        src={item.thumbnailUrl}
                        alt=""
                        width={56}
                        height={32}
                        className="pv-admin-thumb"
                      />
                      <span>
                        <span>{item.title}</span>
                        <small>{item.channelName}</small>
                      </span>
                    </div>
                  </td>
                  <td>
                    {item.viewCount != null
                      ? item.viewCount.toLocaleString()
                      : "—"}
                  </td>
                  <td>
                    {item.publishedAt ? formatWhen(item.publishedAt) : "—"}
                  </td>
                  <td>
                    <div className="pv-admin-row-actions">
                      {item.alreadyAnalyzed && item.analyzedSlug ? (
                        <>
                          <Link href={`/episode/${item.analyzedSlug}`}>
                            <ExternalLink size={12} />
                            Scorecard
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setSlugDraft(item.analyzedSlug!);
                              setSlugApplied(item.analyzedSlug!);
                              setPublishSlug(item.analyzedSlug!);
                            }}
                          >
                            <Megaphone size={12} />
                            Publish
                          </button>
                          <Link
                            href={`${ADMIN_ROUTES.clips}?slug=${encodeURIComponent(item.analyzedSlug!)}`}
                          >
                            Clips
                          </Link>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={
                            analyzeBusyId === item.videoId ||
                            !status?.geminiConfigured
                          }
                          onClick={() =>
                            void runAdminAnalyze(item.youtubeUrl, item.videoId)
                          }
                        >
                          {analyzeBusyId === item.videoId
                            ? "Analyzing…"
                            : "Analyze"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}