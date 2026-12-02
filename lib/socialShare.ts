import type { EpisodeRecord } from "./types";

export type SocialPlatform =
  | "x"
  | "linkedin"
  | "facebook"
  | "whatsapp"
  | "instagram"
  | "threads"
  | "reddit"
  | "copy";

export type SocialImageVariant = "landscape" | "square" | "story";

export type SocialShareCardRefs = {
  landscape: HTMLDivElement | null;
  square: HTMLDivElement | null;
  story: HTMLDivElement | null;
};

type PlatformPack = {
  id: SocialPlatform;
  label: string;
  hint: string;
  imageVariant: SocialImageVariant;
  caption: string;
  /** Attach scorecard artwork via the device share sheet when supported. */
  attachImage: boolean;
};

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

function headline(episode: EpisodeRecord): string {
  return episode.analysis.seoHeadline;
}

function verdictLine(episode: EpisodeRecord): string {
  const { analysis } = episode;
  return `${analysis.credibilityScore}/100 credibility · ${analysis.signalToNoiseScore}% signal/noise · ${analysis.claims.length} claims checked`;
}

function lineOfTheDayHook(episode: EpisodeRecord): string {
  const line = episode.analysis.transcriptMoments?.lineOfTheDay;
  if (!line) return "";
  return `“${truncate(line.text, 160)}” — ${line.formattedTime}`;
}

function topClaimHook(episode: EpisodeRecord): string {
  const pick =
    episode.analysis.claims.find((c) => c.verdict === "Disputed") ||
    episode.analysis.claims.find((c) => c.verdict === "Verified");
  if (!pick) return "";
  return `${pick.verdict}: “${truncate(pick.claimText, 140)}”`;
}

export function episodePagePath(slug: string): string {
  return `/episode/${slug}`;
}

export function resolveEpisodeShareUrl(slug: string): string {
  const path = episodePagePath(slug);
  if (typeof window !== "undefined") {
    return `${window.location.origin}${path}`;
  }
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  return site ? `${site}${path}` : `http://localhost:3000${path}`;
}

function xCaption(episode: EpisodeRecord, url: string): string {
  const quote = lineOfTheDayHook(episode);
  const hook = quote || truncate(headline(episode), 150);
  const stats = `${episode.analysis.credibilityScore}/100 · ${episode.channelName}`;
  const draft = `${hook}\n\n${stats}\n\nEvidence before you hit play ↓\n${url}`;
  return truncate(draft, 275);
}

function linkedInCaption(episode: EpisodeRecord, url: string): string {
  return [
    `Should you invest ${Math.ceil(episode.durationSeconds / 60)} minutes in this episode?`,
    "",
    headline(episode),
    "",
    truncate(episode.analysis.editorialVerdict, 420),
    "",
    verdictLine(episode),
    lineOfTheDayHook(episode) || topClaimHook(episode),
    "",
    `Full PodVerdict scorecard: ${url}`,
    "",
    "#podcasts #media literacy #factchecking",
  ]
    .filter(Boolean)
    .join("\n");
}

function facebookCaption(episode: EpisodeRecord, url: string): string {
  return [
    `I ran “${episode.title}” through PodVerdict before listening.`,
    "",
    headline(episode),
    "",
    `${verdictLine(episode)}`,
    "",
    `See the chapter guide + claim checks: ${url}`,
  ].join("\n");
}

function instagramCaption(episode: EpisodeRecord, url: string): string {
  return [
    headline(episode),
    "",
    truncate(episode.analysis.editorialVerdict, 380),
    "",
    `Credibility ${episode.analysis.credibilityScore}/100 · Signal ${episode.analysis.signalToNoiseScore}%`,
    episode.analysis.timeSavedMinutes > 0
      ? `Listening edit saves ~${episode.analysis.timeSavedMinutes} min`
      : "",
    "",
    `Scorecard + timestamps: ${url}`,
    "",
    "#podverdict #podcast #factcheck #listeningsmart #youtube",
  ]
    .filter(Boolean)
    .join("\n");
}

function threadsCaption(episode: EpisodeRecord, url: string): string {
  return truncate(
  `${headline(episode)} — ${verdictLine(episode)}. Full breakdown: ${url}`,
    500,
  );
}

function whatsappCaption(episode: EpisodeRecord, url: string): string {
  return [
    `*PodVerdict* — ${episode.channelName}`,
    headline(episode),
    `${episode.analysis.credibilityScore}/100 credibility`,
    url,
  ].join("\n");
}

function redditTitle(episode: EpisodeRecord): string {
  return truncate(
    `[PodVerdict] ${headline(episode)} (${episode.analysis.credibilityScore}/100)`,
    280,
  );
}

export function buildPlatformPack(
  episode: EpisodeRecord,
  platform: SocialPlatform,
  shareUrl: string,
): PlatformPack {
  const packs: Record<SocialPlatform, PlatformPack> = {
    x: {
      id: "x",
      label: "X",
      hint: "Opens X compose with post text and your scorecard link.",
      imageVariant: "landscape",
      attachImage: false,
      caption: xCaption(episode, shareUrl),
    },
    linkedin: {
      id: "linkedin",
      label: "LinkedIn",
      hint: "Opens LinkedIn with your scorecard URL (rich link preview).",
      imageVariant: "landscape",
      attachImage: false,
      caption: linkedInCaption(episode, shareUrl),
    },
    facebook: {
      id: "facebook",
      label: "Facebook",
      hint: "Opens Facebook share with your scorecard link.",
      imageVariant: "landscape",
      attachImage: false,
      caption: facebookCaption(episode, shareUrl),
    },
    whatsapp: {
      id: "whatsapp",
      label: "WhatsApp",
      hint: "Opens WhatsApp with a ready-to-send message.",
      imageVariant: "square",
      attachImage: false,
      caption: whatsappCaption(episode, shareUrl),
    },
    instagram: {
      id: "instagram",
      label: "Instagram",
      hint: "Share sheet or Instagram create (no text popup like Threads — Meta limitation).",
      imageVariant: "square",
      attachImage: true,
      caption: instagramCaption(episode, shareUrl),
    },
    threads: {
      id: "threads",
      label: "Threads",
      hint: "Opens Threads compose with your post text.",
      imageVariant: "square",
      attachImage: false,
      caption: threadsCaption(episode, shareUrl),
    },
    reddit: {
      id: "reddit",
      label: "Reddit",
      hint: "Opens Reddit submit with title + link.",
      imageVariant: "landscape",
      attachImage: false,
      caption: redditTitle(episode),
    },
    copy: {
      id: "copy",
      label: "Copy post",
      hint: "Copies caption + link for any app.",
      imageVariant: "landscape",
      attachImage: false,
      caption: linkedInCaption(episode, shareUrl),
    },
  };
  return packs[platform];
}

const SHARE_POPUP = "noopener,noreferrer,width=640,height=760";

function openWebShareIntent(
  platform: SocialPlatform,
  pack: PlatformPack,
  shareUrl: string,
): void {
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(pack.caption);

  switch (platform) {
    case "x":
      window.open(
        `https://twitter.com/intent/tweet?text=${encodedText}`,
        "podverdict-x-share",
        SHARE_POPUP,
      );
      break;
    case "linkedin":
      window.open(
        `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
        "_blank",
        "noopener,noreferrer",
      );
      break;
    case "facebook":
      window.open(
        `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
        "_blank",
        "noopener,noreferrer",
      );
      break;
    case "whatsapp":
      window.open(
        `https://wa.me/?text=${encodedText}`,
        "_blank",
        "noopener,noreferrer",
      );
      break;
    case "threads":
      window.open(
        `https://www.threads.com/intent/post?text=${encodedText}&url=${encodedUrl}`,
        "podverdict-threads-share",
        SHARE_POPUP,
      );
      break;
    case "reddit":
      window.open(
        `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodeURIComponent(pack.caption)}`,
        "_blank",
        "noopener,noreferrer",
      );
      break;
    default:
      break;
  }
}

export async function dataUrlToFile(
  dataUrl: string,
  filename: string,
): Promise<File> {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return new File([blob], filename, { type: "image/png" });
}

export async function tryNativeShare(options: {
  title: string;
  text: string;
  url?: string;
  file?: File;
  /** Instagram drops caption when files are attached — share image only. */
  filesOnly?: boolean;
}): Promise<"shared" | "unavailable" | "dismissed"> {
  if (typeof navigator === "undefined" || !navigator.share) {
    return "unavailable";
  }
  try {
    if (options.file && navigator.canShare?.({ files: [options.file] })) {
      await navigator.share({
        title: options.title,
        ...(options.filesOnly ? {} : { text: options.text, url: options.url }),
        files: [options.file],
      });
      return "shared";
    }

    const payload: ShareData = {
      title: options.title,
      text: options.text,
    };
    if (options.url) payload.url = options.url;
    await navigator.share(payload);
    return "shared";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return "dismissed";
    }
    return "unavailable";
  }
}

function openInstagramComposeWindow(): void {
  window.open(
    "https://www.instagram.com/create/details/",
    "podverdict-instagram-share",
    SHARE_POPUP,
  );
}

function openMobileInstagramApp(): boolean {
  if (typeof navigator === "undefined") return false;
  const mobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  if (!mobile) return false;
  const opened = window.open("instagram://camera", "_blank");
  return Boolean(opened);
}

export type ShareEpisodeResult = {
  ok: boolean;
  message: string;
  usedDownloadFallback?: boolean;
};

export async function shareEpisodeToPlatform(
  platform: SocialPlatform,
  episode: EpisodeRecord,
  shareUrl: string,
  getImageNode: (variant: SocialImageVariant) => HTMLElement | null,
): Promise<ShareEpisodeResult> {
  const pack = buildPlatformPack(episode, platform, shareUrl);

  if (platform === "copy") {
    await copyText(pack.caption);
    return { ok: true, message: "Post copied — paste into any app." };
  }

  if (platform === "instagram") {
    await copyText(pack.caption);

    const node = getImageNode(pack.imageVariant);
    let imageFile: File | null = null;
    let imageDataUrl: string | null = null;
    if (node) {
      imageDataUrl = await renderShareImage(node, 1.5);
      imageFile = await dataUrlToFile(
        imageDataUrl,
        `${episode.slug}-podverdict-feed.png`,
      );
      const native = await tryNativeShare({
        title: episode.analysis.seoHeadline,
        text: pack.caption,
        file: imageFile,
        filesOnly: true,
      });
      if (native === "shared") {
        return {
          ok: true,
          message:
            "Share sheet opened — pick Instagram. Caption is already copied (Instagram won't prefill it from the web).",
        };
      }
      if (native === "dismissed") {
        return { ok: true, message: "Share cancelled." };
      }
    }

    if (imageDataUrl && imageFile) {
      downloadDataUrl(imageDataUrl, imageFile.name);
    }

    if (openMobileInstagramApp()) {
      return {
        ok: true,
        message:
          "Caption copied · scorecard image saved. Instagram app opened — create a post and paste the caption.",
      };
    }

    openInstagramComposeWindow();
    return {
      ok: true,
      message:
        "Instagram has no Threads-style text popup. Caption copied, image saved, and create post opened (log in if needed) — upload the image and paste the caption.",
    };
  }

  openWebShareIntent(platform, pack, shareUrl);

  const messages: Partial<Record<SocialPlatform, string>> = {
    x: "X compose opened with your post.",
    linkedin: "LinkedIn share opened — your link preview loads from this page.",
    facebook: "Facebook share opened.",
    whatsapp: "WhatsApp opened with your message.",
    threads: "Threads compose opened.",
    reddit: "Reddit submit opened.",
  };

  if (platform === "linkedin") {
    await copyText(pack.caption).catch(() => undefined);
    return {
      ok: true,
      message:
        messages.linkedin +
        " Long caption also copied if you want to paste it into the post.",
    };
  }

  return {
    ok: true,
    message: messages[platform] ?? "Share opened.",
  };
}

export async function shareEpisodeStory(
  episode: EpisodeRecord,
  shareUrl: string,
  getImageNode: (variant: SocialImageVariant) => HTMLElement | null,
): Promise<ShareEpisodeResult> {
  const pack = buildPlatformPack(episode, "instagram", shareUrl);
  const node = getImageNode("story");
  if (!node) {
    return { ok: false, message: "Story artwork is not ready yet." };
  }
  const dataUrl = await renderShareImage(node, 1);
  const file = await dataUrlToFile(dataUrl, `${episode.slug}-podverdict-story.png`);
  const native = await tryNativeShare({
    title: episode.analysis.seoHeadline,
    text: pack.caption,
    file,
  });
  if (native === "shared") {
    return {
      ok: true,
      message: "Share sheet opened — pick Instagram Stories (or similar).",
    };
  }
  downloadDataUrl(dataUrl, file.name);
  await copyText(pack.caption);
  return {
    ok: true,
    usedDownloadFallback: true,
    message:
      "No share sheet available here — story image saved and caption copied.",
  };
}

export const SOCIAL_PLATFORMS: SocialPlatform[] = [
  "x",
  "instagram",
  "threads",
  "linkedin",
  "facebook",
  "whatsapp",
  "reddit",
  "copy",
];

export async function renderShareImage(
  node: HTMLElement,
  pixelRatio = 1,
): Promise<string> {
  const { toPng } = await import("html-to-image");
  return toPng(node, {
    cacheBust: true,
    pixelRatio,
    backgroundColor: "#f4efe4",
  });
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const anchor = document.createElement("a");
  anchor.download = filename;
  anchor.href = dataUrl;
  anchor.click();
}

export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}