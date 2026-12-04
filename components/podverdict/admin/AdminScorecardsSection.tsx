"use client";

import {
  Archive,
  ArchiveRestore,
  Clapperboard,
  ExternalLink,
  Megaphone,
  MoreHorizontal,
  Search,
  Trash2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  archiveAdminEpisode,
  deleteAdminEpisode,
  restoreAdminEpisode,
  type AdminEpisodeSummary,
} from "@/lib/admin";
import { ADMIN_ROUTES } from "@/lib/adminRoutes";
import { formatWhen } from "@/lib/adminFormat";

import { AdminConfirmDialog } from "./AdminConfirmDialog";
import { useAdmin } from "./AdminProvider";

type ScorecardFilter = "active" | "archived" | "all";

type PendingAction =
  | { kind: "archive"; episode: AdminEpisodeSummary }
  | { kind: "restore"; episode: AdminEpisodeSummary }
  | { kind: "delete"; episode: AdminEpisodeSummary }
  | null;

function scoreBar(value: number, tone: "cred" | "signal") {
  return (
    <div className={`pv-admin-meter is-${tone}`}>
      <div className="pv-admin-meter-track">
        <div className="pv-admin-meter-fill" style={{ width: `${value}%` }} />
      </div>
      <span>{value}</span>
    </div>
  );
}

export function AdminScorecardsSection() {
  const {
    activeKey,
    episodes,
    loading,
    postsBySlug,
    setPublishSlug,
    setNotice,
    setError,
    loadData,
  } = useAdmin();
  const [filter, setFilter] = useState<ScorecardFilter>("active");
  const [search, setSearch] = useState("");
  const [menuSlug, setMenuSlug] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction>(null);
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    if (!menuSlug) return;
    const close = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".pv-admin-more-wrap")) return;
      setMenuSlug(null);
    };
    const timer = window.setTimeout(() => {
      document.addEventListener("click", close);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("click", close);
    };
  }, [menuSlug]);

  const stats = useMemo(() => {
    const active = episodes.filter((ep) => !ep.archivedAt).length;
    const archived = episodes.filter((ep) => ep.archivedAt).length;
    const socialSends = episodes.reduce(
      (sum, ep) => sum + (postsBySlug.get(ep.slug) ?? 0),
      0,
    );
    return { active, archived, total: episodes.length, socialSends };
  }, [episodes, postsBySlug]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return episodes.filter((ep) => {
      if (filter === "active" && ep.archivedAt) return false;
      if (filter === "archived" && !ep.archivedAt) return false;
      if (!q) return true;
      return (
        ep.title.toLowerCase().includes(q) ||
        ep.channelName.toLowerCase().includes(q) ||
        ep.slug.toLowerCase().includes(q)
      );
    });
  }, [episodes, filter, search]);

  const runPending = async () => {
    if (!pending || !activeKey) return;
    setActionBusy(true);
    setError(null);
    try {
      const slug = pending.episode.slug;
      const result =
        pending.kind === "archive"
          ? await archiveAdminEpisode(activeKey, slug)
          : pending.kind === "restore"
            ? await restoreAdminEpisode(activeKey, slug)
            : await deleteAdminEpisode(activeKey, slug);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setNotice(result.message);
      setPending(null);
      setMenuSlug(null);
      if (pending.kind === "archive") setFilter("archived");
      if (pending.kind === "restore") setFilter("active");
      await loadData();
    } finally {
      setActionBusy(false);
    }
  };

  if (episodes.length === 0 && !loading) {
    return (
      <div className="pv-admin-empty-panel">
        <p>No analyzed episodes yet.</p>
        <div className="pv-admin-empty-actions">
          <Link href="/" className="pv-admin-btn-secondary">
            Analyze from home
          </Link>
          <Link href={ADMIN_ROUTES.discover} className="pv-admin-btn-primary">
            Open Discover
          </Link>
        </div>
      </div>
    );
  }

  return (
    <section className="pv-admin-scorecards">
      <div className="pv-admin-stat-grid">
        <article className="pv-admin-stat-card">
          <span className="pv-admin-stat-label">Active</span>
          <strong>{stats.active}</strong>
        </article>
        <article className="pv-admin-stat-card">
          <span className="pv-admin-stat-label">Archived</span>
          <strong>{stats.archived}</strong>
        </article>
        <article className="pv-admin-stat-card">
          <span className="pv-admin-stat-label">Social sends</span>
          <strong>{stats.socialSends}</strong>
        </article>
        <article className="pv-admin-stat-card">
          <span className="pv-admin-stat-label">Library</span>
          <strong>{stats.total}</strong>
        </article>
      </div>

      <div className="pv-admin-scorecards-toolbar">
        <div className="pv-admin-filter-pills" role="tablist">
          {(
            [
              ["active", `Active · ${stats.active}`],
              ["archived", `Archived · ${stats.archived}`],
              ["all", `All · ${stats.total}`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={filter === id ? "is-active" : undefined}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="pv-admin-search">
          <Search size={15} aria-hidden />
          <input
            type="search"
            value={search}
            placeholder="Search episodes…"
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      {loading && visible.length === 0 && (
        <p className="pv-admin-loading">Loading scorecards…</p>
      )}

      {visible.length === 0 && !loading && (
        <p className="pv-admin-empty-panel">No matches for this filter.</p>
      )}

      <ul className="pv-admin-episode-grid">
        {visible.map((ep) => {
          const archived = Boolean(ep.archivedAt);
          return (
            <li
              key={ep.slug}
              className={`pv-admin-episode-card${
                archived ? " is-archived" : ""
              }${menuSlug === ep.slug ? " is-menu-open" : ""}`}
            >
              <div className="pv-admin-episode-card-top">
                <Link
                  href={`/episode/${ep.slug}`}
                  className="pv-admin-episode-thumb-link"
                >
                  <Image
                    src={ep.thumbnailUrl}
                    alt=""
                    width={320}
                    height={180}
                    className="pv-admin-episode-thumb"
                  />
                </Link>
                <span
                  className={
                    archived
                      ? "pv-admin-status-pill is-archived"
                      : "pv-admin-status-pill is-active"
                  }
                >
                  {archived ? "Archived" : "Active"}
                </span>
              </div>

              <div className="pv-admin-episode-card-body">
                <Link href={`/episode/${ep.slug}`} className="pv-admin-episode-title">
                  {ep.title}
                </Link>
                <p className="pv-admin-episode-channel">{ep.channelName}</p>
                <p className="pv-admin-episode-meta">
                  {formatWhen(ep.createdAt)} · {ep.checksCount} checks ·{" "}
                  {postsBySlug.get(ep.slug) ?? 0} social
                </p>

                <div className="pv-admin-episode-scores">
                  <ScoreRow
                    label="Credibility"
                    value={ep.credibilityScore}
                    tone="cred"
                  />
                  <ScoreRow
                    label="Signal"
                    value={ep.signalToNoiseScore}
                    tone="signal"
                  />
                </div>
              </div>

              <footer className="pv-admin-episode-card-foot">
                <Link
                  href={`/episode/${ep.slug}`}
                  className="pv-admin-btn-ghost"
                >
                  <ExternalLink size={14} />
                  View
                </Link>
                <Link
                  href={`${ADMIN_ROUTES.clips}?slug=${encodeURIComponent(ep.slug)}`}
                  className="pv-admin-btn-ghost"
                >
                  <Clapperboard size={14} />
                  Clips
                </Link>
                {!archived && (
                  <button
                    type="button"
                    className="pv-admin-btn-ghost"
                    onClick={() => {
                      setPublishSlug(ep.slug);
                      setNotice(null);
                    }}
                  >
                    <Megaphone size={14} />
                    Publish
                  </button>
                )}
                <div
                  className="pv-admin-more-wrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="pv-admin-more-btn"
                    aria-label="More actions"
                    aria-expanded={menuSlug === ep.slug}
                    aria-haspopup="menu"
                    onClick={() => {
                      setMenuSlug((prev) =>
                        prev === ep.slug ? null : ep.slug,
                      );
                    }}
                  >
                    <MoreHorizontal size={16} />
                  </button>
                  {menuSlug === ep.slug && (
                    <div className="pv-admin-more-menu" role="menu">
                      <Link
                        role="menuitem"
                        href={`${ADMIN_ROUTES.social}?slug=${encodeURIComponent(ep.slug)}`}
                      >
                        Social log
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuSlug(null);
                          setPending(
                            archived
                              ? { kind: "restore", episode: ep }
                              : { kind: "archive", episode: ep },
                          );
                        }}
                      >
                        {archived ? (
                          <>
                            <ArchiveRestore size={14} />
                            Restore
                          </>
                        ) : (
                          <>
                            <Archive size={14} />
                            Archive
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="is-danger"
                        onClick={() => {
                          setMenuSlug(null);
                          setPending({ kind: "delete", episode: ep });
                        }}
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </footer>
            </li>
          );
        })}
      </ul>

      <AdminConfirmDialog
        open={pending?.kind === "archive"}
        title="Archive this scorecard?"
        description={`"${pending?.episode.title ?? ""}" will be hidden from trending. You can restore it later.`}
        confirmLabel="Archive"
        busy={actionBusy}
        onCancel={() => setPending(null)}
        onConfirm={() => void runPending()}
      />
      <AdminConfirmDialog
        open={pending?.kind === "restore"}
        title="Restore scorecard?"
        description={`"${pending?.episode.title ?? ""}" will be active in trending again.`}
        confirmLabel="Restore"
        busy={actionBusy}
        onCancel={() => setPending(null)}
        onConfirm={() => void runPending()}
      />
      <AdminConfirmDialog
        open={pending?.kind === "delete"}
        title="Delete permanently?"
        variant="danger"
        requirePhrase="DELETE"
        description={`Removes "${pending?.episode.title ?? ""}" from the database. Type DELETE to confirm.`}
        confirmLabel="Delete"
        busy={actionBusy}
        onCancel={() => setPending(null)}
        onConfirm={() => void runPending()}
      />
    </section>
  );
}

function ScoreRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "cred" | "signal";
}) {
  return (
    <div className="pv-admin-score-row">
      <span>{label}</span>
      {scoreBar(value, tone)}
    </div>
  );
}