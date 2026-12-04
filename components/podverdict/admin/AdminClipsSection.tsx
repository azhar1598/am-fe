"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import AdminMomentClips from "@/components/podverdict/AdminMomentClips";

import { useAdmin } from "./AdminProvider";

export function AdminClipsSection() {
  const { activeKey, episodes, status } = useAdmin();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slugFromUrl = searchParams.get("slug");
  const [clipSlug, setClipSlug] = useState<string | null>(slugFromUrl);

  useEffect(() => {
    if (slugFromUrl) setClipSlug(slugFromUrl);
  }, [slugFromUrl]);

  const resolvedSlug =
    clipSlug ?? slugFromUrl ?? episodes[0]?.slug ?? null;

  if (episodes.length === 0) {
    return (
      <p className="pv-admin-empty-panel">Analyze an episode first.</p>
    );
  }

  return (
    <div className="pv-admin-clips-panel pv-admin-panel">
      <label className="pv-admin-clips-pick">
        Scorecard
        <select
          value={resolvedSlug ?? ""}
          onChange={(event) => {
            const next = event.currentTarget.value || null;
            setClipSlug(next);
            if (next) {
              router.replace(`/admin/clips?slug=${encodeURIComponent(next)}`);
            } else {
              router.replace("/admin/clips");
            }
          }}
        >
          {episodes.map((ep) => (
            <option key={ep.slug} value={ep.slug}>
              {ep.title}
            </option>
          ))}
        </select>
      </label>
      {resolvedSlug && (
        <AdminMomentClips
          adminKey={activeKey}
          slug={resolvedSlug}
          geminiConfigured={status?.geminiConfigured}
          title={episodes.find((e) => e.slug === resolvedSlug)?.title}
        />
      )}
    </div>
  );
}