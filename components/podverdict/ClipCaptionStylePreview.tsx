import type { CSSProperties } from "react";

import type { CaptionStyleId, ClipAspectRatio } from "@/lib/admin";

type Props = {
  aspectRatio: ClipAspectRatio;
  captionStyle: CaptionStyleId;
  burnCaptions: boolean;
  overlayQuote: boolean;
  highlightQuoteWords?: boolean;
  captionScale?: number;
};

const SAMPLE_BEFORE = "And that's the ";
const SAMPLE_HIGHLIGHT = "insight";
const SAMPLE_AFTER = " you clip.";
const SAMPLE_QUOTE =
  "The moment line shows here when quote card is on.";

export function ClipCaptionStylePreview({
  aspectRatio,
  captionStyle,
  burnCaptions,
  overlayQuote,
  highlightQuoteWords = true,
  captionScale = 1.4,
}: Readonly<Props>) {
  if (!burnCaptions && !overlayQuote) {
    return (
      <p className="pv-clip-editor-note pv-caption-style-preview-empty">
        Turn on speech captions or a quote card to preview text styles.
      </p>
    );
  }

  return (
    <div
      className={`pv-caption-style-preview is-${aspectRatio}`}
      aria-hidden
    >
      <div className="pv-caption-style-preview-bg" />
      <div
        className="pv-caption-style-preview-stage"
        style={
          {
            "--pv-caption-scale": String(captionScale),
          } as CSSProperties
        }
      >
        {overlayQuote && (
          <p
            className={`pv-caption-style-quote is-style-${captionStyle}`}
          >
            {SAMPLE_QUOTE}
          </p>
        )}
        {burnCaptions && (
          <p
            className={`pv-caption-style-line is-style-${captionStyle}`}
          >
            {SAMPLE_BEFORE}
            {highlightQuoteWords ? (
              <span
                className={`pv-caption-word-highlight is-style-${captionStyle}`}
              >
                {SAMPLE_HIGHLIGHT}
              </span>
            ) : (
              SAMPLE_HIGHLIGHT
            )}
            {SAMPLE_AFTER}
          </p>
        )}
      </div>
      <span className="pv-caption-style-preview-badge">
        Style preview — export may vary slightly
      </span>
    </div>
  );
}