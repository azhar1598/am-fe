"use client";

import { cancelScheduledPost } from "@/lib/admin";
import { formatWhen } from "@/lib/adminFormat";

import { useAdmin } from "./AdminProvider";

export function AdminScheduledSection() {
  const { activeKey, scheduled, loading, loadData } = useAdmin();

  if (scheduled.length === 0 && !loading) {
    return (
      <p className="pv-admin-empty-panel">No scheduled posts.</p>
    );
  }

  return (
    <div className="pv-admin-table-wrap pv-admin-table-panel">
      <table className="pv-admin-table">
        <thead>
          <tr>
            <th>When</th>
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
                      void cancelScheduledPost(row.id, activeKey).then(() =>
                        loadData(),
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
  );
}