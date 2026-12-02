"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Download, Link2, Share2, Smartphone, X } from "lucide-react";
import { useCallback, useState } from "react";

import type { EpisodeRecord } from "@/lib/types";
import {
  SOCIAL_PLATFORMS,
  buildPlatformPack,
  copyText,
  downloadDataUrl,
  renderShareImage,
  resolveEpisodeShareUrl,
  shareEpisodeStory,
  shareEpisodeToPlatform,
  tryNativeShare,
  type SocialImageVariant,
  type SocialPlatform,
  type SocialShareCardRefs,
} from "@/lib/socialShare";

const PLATFORM_LABEL: Record<SocialPlatform, string> = {
  x: "X",
  instagram: "Instagram",
  threads: "Threads",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  whatsapp: "WhatsApp",
  reddit: "Reddit",
  copy: "Copy post",
};

export default function EpisodeShareModal({
  episode,
  open,
  onClose,
  cardRefs,
}: Readonly<{
  episode: EpisodeRecord;
  open: boolean;
  onClose: () => void;
  cardRefs: React.MutableRefObject<SocialShareCardRefs>;
}>) {
  const [busy, setBusy] = useState<SocialPlatform | "story" | "download" | null>(
    null,
  );
  const [status, setStatus] = useState<string | null>(null);

  const shareUrl = resolveEpisodeShareUrl(episode.slug);

  const getImageNode = useCallback(
    (variant: SocialImageVariant) => cardRefs.current[variant],
    [cardRefs],
  );

  const shareTo = async (platform: SocialPlatform) => {
    setStatus(null);
    setBusy(platform);
    try {
      const result = await shareEpisodeToPlatform(
        platform,
        episode,
        shareUrl,
        getImageNode,
      );
      setStatus(result.message);
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Could not open this share.",
      );
    } finally {
      setBusy(null);
    }
  };

  const nativeShare = async () => {
    setBusy("copy");
    setStatus(null);
    try {
      const pack = buildPlatformPack(episode, "copy", shareUrl);
      const native = await tryNativeShare({
        title: episode.analysis.seoHeadline,
        text: truncateForShare(pack.caption, 500),
        url: shareUrl,
      });
      if (native === "shared") {
        setStatus("System share sheet opened — pick any app.");
      } else if (native === "dismissed") {
        setStatus(null);
      } else {
        await copyText(pack.caption);
        setStatus("Post copied — this browser has no share sheet.");
      }
    } finally {
      setBusy(null);
    }
  };

  const copyLinkOnly = async () => {
    await copyText(shareUrl);
    setStatus("Scorecard link copied.");
  };

  const shareStory = async () => {
    setBusy("story");
    setStatus(null);
    try {
      const result = await shareEpisodeStory(episode, shareUrl, getImageNode);
      setStatus(result.message);
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Could not share story.",
      );
    } finally {
      setBusy(null);
    }
  };

  const downloadSquare = async () => {
    setBusy("download");
    try {
      const node = getImageNode("square");
      if (!node) throw new Error("Share artwork is not ready yet.");
      const dataUrl = await renderShareImage(node, 1.5);
      downloadDataUrl(dataUrl, `${episode.slug}-podverdict-feed.png`);
      setStatus("Square post image saved to downloads.");
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Could not save image.",
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="pv-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="pv-share-modal"
            role="dialog"
            aria-labelledby="pv-share-title"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="pv-modal-close"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <div className="pv-share-modal-head">
              <Share2 size={22} />
              <div>
                <h2 id="pv-share-title">Share this scorecard</h2>
                <p>
                  X, Threads, and others open compose in a popup. Instagram has
                  no web text intent — we use the share sheet, then create-post
                  (caption copied for you).
                </p>
              </div>
            </div>

            <div className="pv-share-platforms">
              {SOCIAL_PLATFORMS.map((platform) => (
                <button
                  type="button"
                  key={platform}
                  disabled={busy !== null}
                  className={`pv-share-platform pv-share-platform-${platform}`}
                  onClick={() => void shareTo(platform)}
                >
                  <span>{PLATFORM_LABEL[platform]}</span>
                  <small>
                    {buildPlatformPack(episode, platform, shareUrl).hint}
                  </small>
                </button>
              ))}
            </div>

            <div className="pv-share-secondary">
              <button type="button" onClick={() => void nativeShare()}>
                <Smartphone size={16} />
                System share
              </button>
              <button type="button" onClick={() => void copyLinkOnly()}>
                <Link2 size={16} />
                Copy link
              </button>
              <button type="button" onClick={() => void shareStory()}>
                <Share2 size={16} />
                Story / Reel (9:16)
              </button>
              <button type="button" onClick={() => void downloadSquare()}>
                <Download size={16} />
                Save image only
              </button>
            </div>

            {status && <p className="pv-share-status">{status}</p>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function truncateForShare(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}