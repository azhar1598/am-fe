"use client";

import { useLocalStorage } from "@mantine/hooks";
import { MessageCircle, Send } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";

import { getApiUrl } from "@/lib/api";
import { GEMINI_KEY_STORAGE } from "@/lib/gemini-key";
import type { EpisodeRecord } from "@/lib/types";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const STARTERS = [
  "Is this episode worth my time?",
  "Who are the main speakers?",
  "What claims are disputed?",
  "Where should I skip to first?",
];

export default function EpisodeChat({
  episode,
  onSeek,
}: Readonly<{
  episode: EpisodeRecord;
  onSeek: (seconds: number) => void;
}>) {
  const [storedKey] = useLocalStorage({
    key: GEMINI_KEY_STORAGE,
    defaultValue: "",
  });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || loading) return;

    setError(null);
    setLoading(true);
    const nextUser: ChatMessage = { role: "user", content: question };
    setMessages((prev) => [...prev, nextUser]);
    setDraft("");

    try {
      const response = await fetch(
        `${getApiUrl()}/api/episodes/${episode.slug}/chat`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...(storedKey.trim()
              ? { "x-gemini-api-key": storedKey.trim() }
              : {}),
          },
          body: JSON.stringify({
            message: question,
            history: messages,
          }),
        },
      );
      const data = (await response.json()) as {
        reply?: string;
        message?: string;
        code?: string;
      };
      if (!response.ok || !data.reply) {
        throw new Error(data.message ?? "The assistant could not reply.");
      }
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply! },
      ]);
    } catch (err) {
      setMessages((prev) => prev.slice(0, -1));
      setDraft(question);
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send(draft);
  };

  const linkTimestampInReply = (content: string) => {
    const pattern = /(?<!\d)(\d{1,2}:\d{2}(?::\d{2})?)(?!\d)/g;
    const parts: Array<string | { time: string; seconds: number }> = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(content)) !== null) {
      if (match.index > lastIndex) {
        parts.push(content.slice(lastIndex, match.index));
      }
      const token = match[1];
      const segments = token.split(":").map(Number);
      const seconds =
        segments.length === 3
          ? segments[0] * 3600 + segments[1] * 60 + segments[2]
          : segments[0] * 60 + segments[1];
      if (Number.isFinite(seconds) && seconds <= episode.durationSeconds) {
        parts.push({ time: token, seconds });
      } else {
        parts.push(token);
      }
      lastIndex = pattern.lastIndex;
    }
    if (lastIndex < content.length) {
      parts.push(content.slice(lastIndex));
    }

    return parts.map((part, index) => {
      if (typeof part === "string") {
        return <span key={`${index}-t`}>{part}</span>;
      }
      return (
        <button
          type="button"
          key={`${index}-${part.time}`}
          className="pv-chat-ts"
          onClick={() => onSeek(part.seconds)}
        >
          {part.time}
        </button>
      );
    });
  };

  return (
    <section className="pv-episode-chat" aria-label="Episode assistant">
      <div className="pv-section-heading">
        <div>
          <span className="pv-overline">Episode assistant</span>
          <h2>Ask about this podcast</h2>
        </div>
        <p>
          Grounded in this scorecard’s dossier and claims — not a full re-watch
          of the video.
        </p>
      </div>

      <div className="pv-chat-panel">
        <div className="pv-chat-thread" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="pv-chat-empty">
              <MessageCircle size={28} strokeWidth={1.5} />
              <p>
                Ask who it’s for, what’s disputed, or where to jump in. Tap a
                starter below.
              </p>
              <div className="pv-chat-starters">
                {STARTERS.map((prompt) => (
                  <button
                    type="button"
                    key={prompt}
                    disabled={loading}
                    onClick={() => void send(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, index) => (
              <div
                key={`${msg.role}-${index}`}
                className={
                  msg.role === "user" ? "pv-chat-bubble-user" : "pv-chat-bubble-ai"
                }
              >
                {msg.role === "assistant"
                  ? linkTimestampInReply(msg.content)
                  : msg.content}
              </div>
            ))
          )}
          {loading && (
            <div className="pv-chat-bubble-ai pv-chat-thinking">Thinking…</div>
          )}
        </div>

        <form className="pv-chat-form" onSubmit={onSubmit}>
          <textarea
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="e.g. Should I trust the health claims here?"
            rows={2}
            maxLength={2000}
            disabled={loading}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send(draft);
              }
            }}
          />
          <button type="submit" disabled={loading || !draft.trim()}>
            <Send size={18} />
            Send
          </button>
        </form>
        {error && <p className="pv-chat-error">{error}</p>}
        {!storedKey.trim() && (
          <p className="pv-chat-note">
            Uses the server Gemini key when configured. Add your own key from
            the home page if chat is unavailable.
          </p>
        )}
      </div>
    </section>
  );
}