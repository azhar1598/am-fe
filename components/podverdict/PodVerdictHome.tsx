"use client";

import { useLocalStorage } from "@mantine/hooks";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

import { getApiUrl } from "@/lib/api";
import { GEMINI_KEY_STORAGE } from "@/lib/gemini-key";
import type { EpisodeRecord } from "@/lib/types";

export default function PodVerdictHome({
  trending,
}: Readonly<{ trending: EpisodeRecord[] }>) {
  const router = useRouter();
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [storedKey, setStoredKey, removeStoredKey] = useLocalStorage({
    key: GEMINI_KEY_STORAGE,
    defaultValue: "",
  });
  const [apiKey, setApiKey] = useState("");
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasKey = Boolean(storedKey);

  const openKeyModal = () => {
    setApiKey(storedKey);
    setKeyModalOpen(true);
  };

  const saveKey = () => {
    const cleanKey = apiKey.trim();
    if (cleanKey) {
      setStoredKey(cleanKey);
    } else {
      removeStoredKey();
    }
    setKeyModalOpen(false);
  };

  const analyze = async (event: FormEvent) => {
    event.preventDefault();
    if (!youtubeUrl.trim()) {
      setError("Paste a public YouTube podcast or video URL.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${getApiUrl()}/api/analyze`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(storedKey.trim() ? { "x-gemini-api-key": storedKey.trim() } : {}),
        },
        body: JSON.stringify({ youtubeUrl }),
      });
      const result = (await response.json()) as {
        episodeUrl?: string;
        message?: string;
        code?: string;
      };
      if (!response.ok || !result.episodeUrl) {
        if (result.code === "KEY_REQUIRED" || result.code === "DAILY_LIMIT") {
          openKeyModal();
        }
        throw new Error(result.message ?? "The analysis could not be started.");
      }
      router.push(result.episodeUrl);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Something went wrong.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="pv-shell">
      <header className="pv-masthead">
        <Link href="/" className="pv-wordmark">
          POD<span>VERDICT</span>
        </Link>
        <div className="pv-edition">Independent listening intelligence</div>
        <button type="button" className="pv-key-button" onClick={openKeyModal}>
          <KeyRound size={15} />
          {hasKey ? "Gemini key added" : "Add Gemini key"}
        </button>
      </header>

      <section className="pv-hero">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="pv-hero-copy"
        >
          <div className="pv-kicker">
            <span>Issue No. 01</span>
            <span>Evidence before attention</span>
          </div>
          <h1>
            Check before you invest
            <em> two hours listening.</em>
          </h1>
          <p>
            A visual verdict on any YouTube podcast: verified claims, signal
            density, conversation dynamics, and the moments actually worth your
            time.
          </p>
        </motion.div>

        <motion.form
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.12 }}
          className="pv-search-panel"
          onSubmit={analyze}
        >
          <div className="pv-search-label">
            <Search size={16} />
            The listening desk
          </div>
          <div className="pv-url-row">
            <input
              value={youtubeUrl}
              onChange={(event) => {
                setYoutubeUrl(event.currentTarget.value);
                setError(null);
              }}
              placeholder="Paste a YouTube podcast or video link…"
              aria-label="YouTube URL"
            />
            <button type="submit" disabled={loading}>
              {loading ? "Investigating…" : "Check this episode"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </div>
          {error && <div className="pv-form-error">{error}</div>}
          <div className="pv-search-notes">
            <span>
              <ShieldCheck size={14} /> Cached checks cost nothing
            </span>
            <span>
              <Sparkles size={14} /> One sponsored analysis daily
            </span>
            <button type="button" onClick={openKeyModal}>
              BYOK for unlimited checks
            </button>
          </div>
        </motion.form>
      </section>

      <section className="pv-trending">
        <div className="pv-section-heading">
          <div>
            <span className="pv-overline">The public ledger</span>
            <h2>Trending checked episodes</h2>
          </div>
          <p>
            Already investigated and instantly available. No model call. No
            waiting.
          </p>
        </div>
        <div className="pv-episode-grid">
          {trending.map((episode, index) => (
            <motion.article
              key={episode.videoId}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.08 }}
              className="pv-episode-card"
            >
              <Link href={`/episode/${episode.slug}`}>
                <div
                  className="pv-card-image"
                  style={{
                    backgroundImage: `linear-gradient(180deg, transparent 45%, rgba(20,20,19,.76)), url("${episode.thumbnailUrl}")`,
                  }}
                >
                  <div className="pv-card-score">
                    <strong>{episode.credibilityScore}</strong>
                    <span>credibility</span>
                  </div>
                  <div className="pv-card-index">
                    {String(index + 1).padStart(2, "0")}
                  </div>
                </div>
                <div className="pv-card-body">
                  <div className="pv-card-meta">
                    <span>{episode.channelName}</span>
                    <span>{episode.checksCount.toLocaleString()} checks</span>
                  </div>
                  <h3>{episode.analysis.seoHeadline}</h3>
                  <p>{episode.analysis.editorialVerdict}</p>
                  <div className="pv-card-footer">
                    <span>Signal {episode.signalToNoiseScore}%</span>
                    <span>
                      Read verdict <ArrowRight size={14} />
                    </span>
                  </div>
                </div>
              </Link>
            </motion.article>
          ))}
        </div>
      </section>

      <section className="pv-method">
        <div>
          <span className="pv-overline">How the desk works</span>
          <h2>Not a summary. An evidence map.</h2>
        </div>
        {[
          [
            "01",
            "Watch",
            "The complete public video is assessed, not a clipped transcript.",
          ],
          [
            "02",
            "Verify",
            "Consequential claims are checked against live web sources.",
          ],
          [
            "03",
            "Navigate",
            "Every finding links back to the exact moment in the video.",
          ],
        ].map(([number, title, description]) => (
          <div className="pv-method-item" key={number}>
            <span>{number}</span>
            <h3>{title}</h3>
            <p>{description}</p>
          </div>
        ))}
      </section>

      <footer className="pv-footer">
        <div className="pv-wordmark">
          POD<span>VERDICT</span>
        </div>
        <p>
          AI-assisted editorial analysis. Always inspect original sources before
          relying on a finding.
        </p>
      </footer>

      <AnimatePresence>
        {keyModalOpen && (
          <motion.div
            className="pv-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setKeyModalOpen(false);
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="pv-key-title"
              className="pv-key-modal"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
            >
              <button
                type="button"
                className="pv-modal-close"
                onClick={() => setKeyModalOpen(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
              <div className="pv-modal-icon">
                <KeyRound size={21} />
              </div>
              <span className="pv-overline">Bring your own key</span>
              <h2 id="pv-key-title">Unlimited full-length checks</h2>
              <p>
                Add a Google AI Studio Gemini key. It stays in this browser’s
                local storage and is sent only with your analysis request. It is
                never written to our database.
              </p>
              <label htmlFor="pv-api-key">Gemini API key</label>
              <input
                id="pv-api-key"
                type="password"
                value={apiKey}
                onChange={(event) => setApiKey(event.currentTarget.value)}
                placeholder="AIza…"
                autoComplete="off"
              />
              <div className="pv-modal-assurance">
                <CheckCircle2 size={15} />
                Remove the value and save to forget the key.
              </div>
              <button type="button" className="pv-modal-save" onClick={saveKey}>
                Save on this device
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
