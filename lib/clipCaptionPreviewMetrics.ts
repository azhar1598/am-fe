import {
  DEFAULT_CAPTION_SCALE,
  type CaptionStyleId,
  type ClipAspectRatio,
} from "@/lib/admin";

/** Mirror backend clipCaptionStyles.ts so preview matches burned MP4. */
function fontScale(aspect: ClipAspectRatio): number {
  switch (aspect) {
    case "landscape":
      return 1.15;
    case "square":
      return 1.05;
    default:
      return 1;
  }
}

function playResX(aspect: ClipAspectRatio): number {
  switch (aspect) {
    case "landscape":
      return 1920;
    case "square":
      return 1080;
    default:
      return 1080;
  }
}

function normalizeCaptionScale(raw?: number): number {
  const n = raw ?? DEFAULT_CAPTION_SCALE;
  return Math.min(2.2, Math.max(0.75, n));
}

function scaledSize(base: number, aspect: ClipAspectRatio): number {
  return Math.round(base * fontScale(aspect));
}

function assCaptionBasePx(
  style: CaptionStyleId,
  aspect: ClipAspectRatio,
): number {
  switch (style) {
    case "bold":
    case "neon":
    case "pulse":
      return scaledSize(32, aspect);
    case "minimal":
      return scaledSize(26, aspect);
    case "boxed":
    case "brand":
    case "sunset":
    case "ice":
    case "classic":
    default:
      return scaledSize(30, aspect);
  }
}

function quoteDrawtextPx(
  style: CaptionStyleId,
  aspect: ClipAspectRatio,
  mul: number,
): number {
  const base = Math.round(scaledSize(42, aspect) * mul);
  switch (style) {
    case "minimal":
      return base - 6;
    case "boxed":
      return base - 2;
    case "bold":
      return base + 4;
    default:
      return base;
  }
}

/** Font size as % of preview frame width — matches ASS PlayRes + fontsize. */
export function studioCaptionFontCqi(
  aspect: ClipAspectRatio,
  style: CaptionStyleId,
  captionScale?: number,
): number {
  const mul = normalizeCaptionScale(captionScale);
  const px = Math.round(assCaptionBasePx(style, aspect) * mul);
  return (px / playResX(aspect)) * 100;
}

export function studioQuoteFontCqi(
  aspect: ClipAspectRatio,
  style: CaptionStyleId,
  captionScale?: number,
): number {
  const mul = normalizeCaptionScale(captionScale);
  const px = quoteDrawtextPx(style, aspect, mul);
  return (px / playResX(aspect)) * 100;
}