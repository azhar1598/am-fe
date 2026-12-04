"use client";

import { useAdmin } from "./AdminProvider";

export function AdminConnectionsSection() {
  const { status, metaInfo, connectMeta, connectLinkedIn } = useAdmin();

  return (
    <section className="pv-admin-connect-grid pv-admin-panel">
      <article>
        <h3>Meta — Facebook, Instagram, Threads</h3>
        <p>
          {metaInfo?.connected
            ? `Page: ${metaInfo.pageName}${
                metaInfo.igUsername ? ` · IG @${metaInfo.igUsername}` : ""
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
          {status?.linkedinConfigured ? "Reconnect LinkedIn" : "Connect LinkedIn"}
        </button>
      </article>
      <article>
        <h3>X</h3>
        <p>
          No free posting API — use Share to social on the episode for manual X
          posts.
        </p>
      </article>
    </section>
  );
}