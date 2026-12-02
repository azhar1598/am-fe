"use client";

import { Download } from "lucide-react";
import { Fragment } from "react";

import type { ClaimVerdict, EpisodeRecord } from "@/lib/types";
import type { SocialShareCardRefs } from "@/lib/socialShare";

const VERDICT_CLASS: Record<ClaimVerdict, string> = {
  Verified: "pv-verdict-verified",
  Nuanced: "pv-verdict-nuanced",
  Disputed: "pv-verdict-disputed",
  Unverified: "pv-verdict-unverified",
};

export default function SocialShareExportCards({
  episode,
  cardRefs,
}: Readonly<{
  episode: EpisodeRecord;
  cardRefs: React.MutableRefObject<SocialShareCardRefs>;
}>) {
  const analysis = episode.analysis;
  const topClaims = analysis.claims
    .filter(
      (claim) => claim.verdict === "Verified" || claim.verdict === "Disputed",
    )
    .slice(0, 3);
  const displayClaims =
    topClaims.length > 0 ? topClaims : analysis.claims.slice(0, 3);

  const variants: Array<{
    key: keyof SocialShareCardRefs;
    className: string;
    claims: typeof displayClaims;
  }> = [
    { key: "landscape", className: "pv-social-card-landscape", claims: displayClaims },
    { key: "square", className: "pv-social-card-square", claims: displayClaims.slice(0, 2) },
    { key: "story", className: "pv-social-card-story", claims: displayClaims.slice(0, 2) },
  ];

  return (
    <div className="pv-social-render-stage" aria-hidden="true">
      {variants.map((variant) => (
        <div
          key={variant.key}
          ref={(node) => {
            cardRefs.current[variant.key] = node;
          }}
          className={`pv-social-card ${variant.className}`}
        >
          <div className="pv-social-brand">PODVERDICT / EVIDENCE EDITION</div>
          <div className="pv-social-score">
            <span>Credibility</span>
            <strong>{analysis.credibilityScore}</strong>
            <small>/ 100</small>
          </div>
          <h2>{analysis.seoHeadline}</h2>
          <p>{analysis.editorialVerdict}</p>
          <div className="pv-social-claims">
            {variant.claims.map((claim) => (
              <Fragment key={claim.claimText}>
                <div>
                  <span className={VERDICT_CLASS[claim.verdict]}>
                    {claim.verdict}
                  </span>
                  <strong>{claim.claimText}</strong>
                </div>
              </Fragment>
            ))}
          </div>
          <div className="pv-social-footer">
            <Download size={18} />
            {episode.channelName} · Signal {analysis.signalToNoiseScore}%
          </div>
        </div>
      ))}
    </div>
  );
}