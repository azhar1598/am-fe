"use client";

import { formatWhen } from "@/lib/adminFormat";

import { useAdmin } from "./AdminProvider";

export function AdminSocialSection() {
  const {
    posts,
    loading,
    slugDraft,
    setSlugDraft,
    slugApplied,
    setSlugApplied,
    loadData,
  } = useAdmin();

  return (
    <div className="pv-admin-panel">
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
            void loadData();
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
              void loadData();
            }}
          >
            Clear
          </button>
        )}
      </div>
      {posts.length === 0 && !loading && (
        <p className="pv-admin-empty">
          No social posts logged yet. Run{" "}
          <code>sql/podverdict_admin_social_posts.sql</code> in Supabase if
          publish logging is missing.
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
                        void loadData();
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
                    <span className="pv-admin-msg" title={post.message}>
                      {post.message}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}