"use client";

import { motion } from "framer-motion";
import {
  ArrowLeft,
  Award,
  Clock3,
  ExternalLink,
  FastForward,
  Quote,
  Share2,
} from "lucide-react";
import { useLocalStorage } from "@mantine/hooks";
import Link from "next/link";
import { useRef, useState } from "react";

import EpisodeChat from "@/components/podverdict/EpisodeChat";
import EpisodeShareModal from "@/components/podverdict/EpisodeShareModal";
import SocialShareExportCards from "@/components/podverdict/SocialShareExportCards";
import { refreshTranscriptMoments } from "@/lib/api";
import { GEMINI_KEY_STORAGE } from "@/lib/gemini-key";
import type { ClaimVerdict, EpisodeRecord } from "@/lib/types";
import type { SocialShareCardRefs } from "@/lib/socialShare";

const VERDICT_CLASS: Record<ClaimVerdict, string> = {
  Verified: "pv-verdict-verified",
  Nuanced: "pv-verdict-nuanced",
  Disputed: "pv-verdict-disputed",
  Unverified: "pv-verdict-unverified",
};

function formatPublishedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function chapterSourceLabel(
  source: NonNullable<EpisodeRecord["analysis"]["chapterSource"]>,
): string {
  if (source === "youtube") return "YouTube chapter markers";
  if (source === "description") return "Description timestamps";
  return "Inferred listening guide";
}

function renderArticle(markdown: string) {
  return markdown
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block, index) => {
      if (block.startsWith("### ")) {
        return <h3 key={index}>{block.slice(4)}</h3>;
      }
      if (block.startsWith("## ")) {
        return <h2 key={index}>{block.slice(3)}</h2>;
      }
      const lines = block.split("\n");
      if (lines.every((line) => line.startsWith("- "))) {
        return (
          <ul key={index}>
            {lines.map((line) => (
              <li key={line}>{line.slice(2)}</li>
            ))}
          </ul>
        );
      }
      return <p key={index}>{block.replace(/\*\*/g, "")}</p>;
    });
}

export default function EpisodeScorecard({
  episode: initialEpisode,
}: Readonly<{ episode: EpisodeRecord }>) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const socialCardRefs = useRef<SocialShareCardRefs>({
    landscape: null,
    square: null,
    story: null,
  });
  const [shareOpen, setShareOpen] = useState(false);
  const [activeSecond, setActiveSecond] = useState(0);
  const [episode, setEpisode] = useState(initialEpisode);
  const [momentsBusy, setMomentsBusy] = useState(false);
  const [momentsError, setMomentsError] = useState<string | null>(null);
  const [momentsNotice, setMomentsNotice] = useState<string | null>(null);
  const [geminiKey] = useLocalStorage({
    key: GEMINI_KEY_STORAGE,
    defaultValue: "",
  });
  const analysis = episode.analysis;
  const hasMoments =
    analysis.transcriptMoments?.source === "captions" &&
    Boolean(
      analysis.transcriptMoments.lineOfTheDay ||
        analysis.transcriptMoments.keyMoments?.length ||
        analysis.transcriptMoments.lighterMoments?.length,
    );

  const extractMoments = async () => {
    const key = geminiKey.trim();
    if (!key) {
      setMomentsError("Add a Gemini API key on the home page first.");
      return;
    }
    setMomentsBusy(true);
    setMomentsError(null);
    setMomentsNotice(null);
    try {
      const result = await refreshTranscriptMoments(episode.slug, key);
      if (!result.ok) {
        throw new Error(result.message);
      }
      setEpisode(result.episode);
      const tm = result.episode.analysis.transcriptMoments;
      if (tm?.source === "unavailable") {
        setMomentsError(
          result.notice ??
            tm.unavailableDetail ??
            "Couldn't find lines and moments for this video.",
        );
        setMomentsNotice(null);
      } else {
        setMomentsNotice(result.notice ?? null);
      }
    } catch (err) {
      setMomentsError(
        err instanceof Error ? err.message : "Extraction failed.",
      );
    } finally {
      setMomentsBusy(false);
    }
  };

  const seekTo = (seconds: number) => {
    setActiveSecond(seconds);
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({
        event: "command",
        func: "seekTo",
        args: [seconds, true],
      }),
      "https://www.youtube.com",
    );
    iframeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const publicRecord = [
    analysis.publishedAt
      ? { label: "Uploaded", value: formatPublishedAt(analysis.publishedAt) }
      : null,
    analysis.freshnessLabel
      ? { label: "Freshness", value: analysis.freshnessLabel }
      : null,
    analysis.youtubeCategory
      ? { label: "Category", value: analysis.youtubeCategory }
      : null,
    analysis.channelReachLabel
      ? { label: "Channel", value: analysis.channelReachLabel }
      : null,
    analysis.hasCaptions !== undefined
      ? {
          label: "Captions",
          value: analysis.hasCaptions
            ? analysis.captionLanguages?.length
              ? `Yes · ${analysis.captionLanguages.slice(0, 4).join(", ")}`
              : "Yes"
            : "Not detected on page",
        }
      : null,
    analysis.isLiveRecording
      ? { label: "Recording", value: "Live or live-style replay" }
      : null,
  ].filter(Boolean) as { label: string; value: string }[];

  const markerClaims = analysis.claims.slice(0, 16);

  return (
    <main className="pv-shell pv-episode-page">
      <header className="pv-masthead">
        <Link href="/" className="pv-wordmark">
          POD<span>VERDICT</span>
        </Link>
        <div className="pv-edition">The evidence edition</div>
        <Link href="/" className="pv-back-link">
          <ArrowLeft size={15} /> Check another episode
        </Link>
      </header>

      <article>
        <section className="pv-verdict-hero">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="pv-verdict-copy"
          >
            <div className="pv-kicker">
              <span>{episode.channelName}</span>
              <span>{episode.checksCount.toLocaleString()} public checks</span>
            </div>
            <h1>{analysis.seoHeadline}</h1>
            <p className="pv-deck">{analysis.editorialVerdict}</p>
            <div className="pv-original-title">
              Original episode: <strong>{episode.title}</strong>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, rotate: -2, scale: 0.96 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            transition={{ delay: 0.12 }}
            className="pv-seal-card"
          >
            <div className="pv-seal">
              <Award size={28} />
              <span>Credibility</span>
              <strong>{analysis.credibilityScore}</strong>
              <small>out of 100</small>
            </div>
            <div className="pv-seal-caption">Worth listening?</div>
            <div className="pv-seal-answer">
              {analysis.credibilityScore >= 75
                ? "Yes—with context"
                : analysis.credibilityScore >= 55
                  ? "Selectively"
                  : "Read the checks first"}
            </div>
          </motion.div>
        </section>

        <section className="pv-metrics-strip">
          <div>
            <span>Signal / noise</span>
            <strong>{analysis.signalToNoiseScore}%</strong>
            <div className="pv-mini-meter">
              <i style={{ width: `${analysis.signalToNoiseScore}%` }} />
            </div>
          </div>
          <div>
            <span>Estimated time saved</span>
            <strong>{analysis.timeSavedMinutes} min</strong>
            <small>by following the listening guide</small>
          </div>
          <div>
            <span>Claims investigated</span>
            <strong>{analysis.claims.length}</strong>
            <small>with external evidence</small>
          </div>
          <button type="button" onClick={() => setShareOpen(true)}>
            <Share2 size={18} />
            Share to social
          </button>
        </section>

        {publicRecord.length > 0 && (
          <section className="pv-public-record" aria-label="Public YouTube record">
            <div className="pv-public-record-heading">
              <span className="pv-overline">Public record</span>
              <p>
                Hard facts from the watch page — use them to judge currency and
                accessibility before you commit time.
              </p>
            </div>
            <div className="pv-public-record-grid">
              {publicRecord.map((item) => (
                <div key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </div>
              ))}
            </div>
          </section>
        )}

        {(analysis.topic ||
          analysis.speakers?.length ||
          analysis.keyThemes?.length ||
          analysis.whyListen) && (
          <section className="pv-dossier">
            <div className="pv-section-heading">
              <div>
                <span className="pv-overline">Episode dossier</span>
                <h2>What this link is</h2>
              </div>
              <p>
                Built from public page metadata and web context — not a
                frame-by-frame watch.
              </p>
            </div>
            <div className="pv-dossier-grid">
              {analysis.topic && (
                <div>
                  <span>Topic</span>
                  <strong>{analysis.topic}</strong>
                </div>
              )}
              {analysis.showName && (
                <div>
                  <span>Show</span>
                  <strong>{analysis.showName}</strong>
                </div>
              )}
              {analysis.format && (
                <div>
                  <span>Format</span>
                  <strong>{analysis.format}</strong>
                </div>
              )}
              {analysis.language && (
                <div>
                  <span>Language</span>
                  <strong>{analysis.language}</strong>
                </div>
              )}
              {analysis.audience && (
                <div className="pv-dossier-wide">
                  <span>Audience</span>
                  <strong>{analysis.audience}</strong>
                </div>
              )}
              {analysis.speakers && analysis.speakers.length > 0 && (
                <div className="pv-dossier-wide">
                  <span>Speakers</span>
                  <ul className="pv-speaker-list">
                    {analysis.speakers.map((speaker) => (
                      <li key={`${speaker.role}-${speaker.name}`}>
                        <strong>{speaker.name}</strong>
                        <em>{speaker.role}</em>
                        {speaker.note ? <small>{speaker.note}</small> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {analysis.keyThemes && analysis.keyThemes.length > 0 && (
                <div className="pv-dossier-wide">
                  <span>Key themes</span>
                  <div className="pv-theme-row">
                    {analysis.keyThemes.map((theme) => (
                      <span key={theme}>{theme}</span>
                    ))}
                  </div>
                </div>
              )}
              {analysis.whyListen && (
                <div>
                  <span>Why listen</span>
                  <p>{analysis.whyListen}</p>
                </div>
              )}
              {analysis.whoShouldSkip && (
                <div>
                  <span>Who should skip</span>
                  <p>{analysis.whoShouldSkip}</p>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="pv-investigation-grid">
          <div className="pv-player-column">
            <div className="pv-sticky-player">
              <div className="pv-video-frame">
                <iframe
                  ref={iframeRef}
                  src={`https://www.youtube.com/embed/${episode.videoId}?enablejsapi=1&rel=0&modestbranding=1`}
                  title={episode.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <div className="pv-timeline-panel">
                <div className="pv-timeline-heading">
                  <span>Truth & tone timeline</span>
                  <code>
                    {Math.floor(activeSecond / 60)}:
                    {String(activeSecond % 60).padStart(2, "0")}
                  </code>
                </div>
                <div className="pv-timeline" aria-label="Fact-check timeline">
                  <div className="pv-timeline-track" />
                  {markerClaims.map((claim) => (
                    <button
                      type="button"
                      key={`${claim.timestampSeconds}-${claim.claimText}`}
                      className={`pv-timeline-marker ${VERDICT_CLASS[claim.verdict]}`}
                      style={{
                        left: `${Math.min(
                          99,
                          (claim.timestampSeconds / episode.durationSeconds) *
                            100,
                        )}%`,
                      }}
                      onClick={() => seekTo(claim.timestampSeconds)}
                      aria-label={`${claim.verdict} claim at ${claim.formattedTime}`}
                      title={`${claim.formattedTime} · ${claim.verdict}`}
                    />
                  ))}
                </div>
                <div className="pv-timeline-legend">
                  <span>
                    <i className="pv-dot-verified" /> Verified
                  </span>
                  <span>
                    <i className="pv-dot-nuanced" /> Nuanced
                  </span>
                  <span>
                    <i className="pv-dot-disputed" /> Disputed
                  </span>
                  <span>
                    <i className="pv-dot-unverified" /> Unverified
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pv-listening-column">
            <div className="pv-column-title">
              <span className="pv-overline">The listening edit</span>
              <h2>Skip to the gold</h2>
              {analysis.chapterSource && (
                <p className="pv-chapter-source">
                  Jump points from{" "}
                  <strong>{chapterSourceLabel(analysis.chapterSource)}</strong>
                </p>
              )}
            </div>
            {analysis.skipIntroUntilSeconds > 0 && (
              <button
                type="button"
                className="pv-skip-warning"
                onClick={() => seekTo(analysis.skipIntroUntilSeconds)}
              >
                <FastForward size={20} />
                <span>
                  <strong>
                    Skip the first{" "}
                    {Math.ceil(analysis.skipIntroUntilSeconds / 60)} minutes
                  </strong>
                  Intro, setup, ads, or low-signal banter
                </span>
              </button>
            )}
            <div className="pv-gold-list">
              {analysis.skipToGoldChapters.slice(0, 5).map((chapter, index) => (
                <button
                  type="button"
                  key={`${chapter.timestampSeconds}-${chapter.title}`}
                  onClick={() => seekTo(chapter.timestampSeconds)}
                >
                  <span className="pv-gold-index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>
                    <code>{chapter.formattedTime}</code>
                    <strong>{chapter.title}</strong>
                    <small>{chapter.summary}</small>
                  </span>
                </button>
              ))}
            </div>

            <div className="pv-dynamics">
              <div className="pv-dynamics-heading">
                <span>Conversation dynamics</span>
                <span>Estimated talk time</span>
              </div>
              <div className="pv-talk-ribbon">
                <div
                  className="pv-host-ribbon"
                  style={{ width: `${analysis.hostTalkPercentage}%` }}
                />
                <div
                  className="pv-guest-ribbon"
                  style={{ width: `${analysis.guestTalkPercentage}%` }}
                />
              </div>
              <div className="pv-talk-labels">
                <span>Host {Math.round(analysis.hostTalkPercentage)}%</span>
                <span>Guest {Math.round(analysis.guestTalkPercentage)}%</span>
              </div>
            </div>
          </div>
        </section>

        {!hasMoments &&
          (analysis.hasCaptions ?? analysis.captionLanguages?.length) && (
            <section className="pv-moments-section pv-moments-cta">
              <p>
                Find the <strong>line of the day</strong> and other memorable
                beats from this episode.
              </p>
              <button
                type="button"
                className="pv-moments-extract"
                disabled={momentsBusy}
                onClick={() => void extractMoments()}
              >
                {momentsBusy ? "Finding moments…" : "Find lines & moments"}
              </button>
              {momentsNotice && (
                <p className="pv-moments-notice">{momentsNotice}</p>
              )}
              {momentsError && <p className="pv-moments-error">{momentsError}</p>}
            </section>
          )}

        {hasMoments && analysis.transcriptMoments && (
            <section className="pv-moments-section">
              <div className="pv-section-heading">
                <div>
                  <span className="pv-overline">Highlights</span>
                  <h2>Lines &amp; moments</h2>
                </div>
                <p>Verbatim quotes with timestamps — click to jump in the video.</p>
              </div>

              {analysis.transcriptMoments.lineOfTheDay && (
                <blockquote className="pv-line-of-day">
                  <span className="pv-overline">Line of the day</span>
                  <p>{analysis.transcriptMoments.lineOfTheDay.text}</p>
                  <button
                    type="button"
                    onClick={() =>
                      seekTo(
                        analysis.transcriptMoments!.lineOfTheDay!
                          .timestampSeconds,
                      )
                    }
                  >
                    {analysis.transcriptMoments.lineOfTheDay.formattedTime}
                  </button>
                  {analysis.transcriptMoments.lineOfTheDay.whyItMatters && (
                    <small>
                      {analysis.transcriptMoments.lineOfTheDay.whyItMatters}
                    </small>
                  )}
                </blockquote>
              )}

              <div className="pv-moments-grid">
                {(analysis.transcriptMoments.keyMoments?.length ?? 0) > 0 && (
                  <div>
                    <h3>Key moments</h3>
                    <ul>
                      {analysis.transcriptMoments.keyMoments!.map((m) => (
                        <li key={`key-${m.timestampSeconds}-${m.text.slice(0, 24)}`}>
                          <button
                            type="button"
                            onClick={() => seekTo(m.timestampSeconds)}
                          >
                            {m.formattedTime}
                          </button>
                          <p>{m.text}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {(analysis.transcriptMoments.lighterMoments?.length ?? 0) > 0 && (
                  <div>
                    <h3>Lighter beats</h3>
                    <ul>
                      {analysis.transcriptMoments.lighterMoments!.map((m) => (
                        <li
                          key={`light-${m.timestampSeconds}-${m.text.slice(0, 24)}`}
                        >
                          <button
                            type="button"
                            onClick={() => seekTo(m.timestampSeconds)}
                          >
                            {m.formattedTime}
                          </button>
                          <p>{m.text}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}

        <section className="pv-claims-section">
          <div className="pv-section-heading">
            <div>
              <span className="pv-overline">Evidence ledger</span>
              <h2>Claim-by-claim fact-check</h2>
            </div>
            <p>
              Timestamped findings with the sources used to reach each verdict.
            </p>
          </div>
          <div className="pv-claims-list">
            {analysis.claims.map((claim, index) => (
              <motion.article
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="pv-claim-card"
                key={`${claim.timestampSeconds}-${claim.claimText}`}
              >
                <div className="pv-claim-number">
                  {String(index + 1).padStart(2, "0")}
                </div>
                <div className="pv-claim-main">
                  <div className="pv-claim-topline">
                    <button
                      type="button"
                      onClick={() => seekTo(claim.timestampSeconds)}
                    >
                      {claim.formattedTime}
                    </button>
                    <span>{claim.speaker}</span>
                    <strong className={VERDICT_CLASS[claim.verdict]}>
                      {claim.verdict}
                    </strong>
                  </div>
                  <blockquote>
                    <Quote size={18} />
                    {claim.claimText}
                  </blockquote>
                  <p>{claim.explanation}</p>
                  {claim.sources.length > 0 && (
                    <div className="pv-sources">
                      <span>Sources</span>
                      {claim.sources.map((source) => (
                        <a
                          key={source.url}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {source.title} <ExternalLink size={12} />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="pv-deep-dive">
          <aside>
            <span className="pv-overline">Editor’s notebook</span>
            <h2>The deep-dive</h2>
            <div>
              <Clock3 size={17} />A readable alternative to the full{" "}
              {Math.ceil(episode.durationSeconds / 60)}-minute episode
            </div>
          </aside>
          <div className="pv-article-body">
            {renderArticle(analysis.seoArticleMarkdown)}
          </div>
        </section>

        <EpisodeChat episode={episode} onSeek={seekTo} />
      </article>

      <footer className="pv-footer">
        <div className="pv-wordmark">
          POD<span>VERDICT</span>
        </div>
        <p>
          Findings are AI-assisted and may contain errors. Review cited sources
          and the original recording before relying on a verdict.
        </p>
      </footer>

      <SocialShareExportCards episode={episode} cardRefs={socialCardRefs} />
      <EpisodeShareModal
        episode={episode}
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        cardRefs={socialCardRefs}
      />
    </main>
  );
}
