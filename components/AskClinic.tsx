"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

type ChatMessage = { role: "user" | "assistant"; content: string };

const MAX_INPUT_CHARS = 500; // keep in step with MAX_USER_CHARS in app/api/chat/route.ts
const MAX_HISTORY = 10; // and MAX_MESSAGES there

const suggestions = [
  "What are your opening hours?",
  "How much is a checkup?",
  "How do I book an appointment?",
];

export default function AskClinic() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Instant (not smooth) scroll, so it is also fine for reduced-motion users.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: "auto" });
  }, [messages, loading]);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function send(text: string) {
    const content = text.trim();
    if (!content || content.length > MAX_INPUT_CHARS || loading) return;

    const next: ChatMessage[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setError(null);
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-MAX_HISTORY) }),
        signal: controller.signal,
      });
      const data: { reply?: unknown; error?: unknown } = await res.json().catch(() => ({}));

      if (res.ok && typeof data.reply === "string") {
        setMessages([...next, { role: "assistant", content: data.reply }]);
      } else {
        setError(
          typeof data.error === "string"
            ? data.error
            : "Something went wrong. Please try again, or call the clinic.",
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError("We couldn't reach the chat. Please check your connection and try again.");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void send(input);
  }

  return (
    <section className="mx-auto max-w-2xl p-6 py-16">
      <h2 className="text-center text-2xl font-bold text-blue-900">Ask the clinic</h2>
      <p className="mx-auto mt-3 max-w-xl text-center text-gray-600">
        Questions about our opening hours, services, location or booking? Ask our virtual
        receptionist.
      </p>

      <div className="mt-6 rounded-xl bg-white p-4 shadow">
        <div
          ref={listRef}
          role="log"
          aria-live="polite"
          aria-label="Chat with the clinic"
          className="h-72 space-y-3 overflow-y-auto pr-1"
        >
          {messages.length === 0 && (
            <div className="space-y-3">
              <p className="rounded-lg bg-blue-100 p-3 text-sm text-blue-900">
                Hi! I&apos;m the Parkside Family Dental virtual receptionist. How can I help?
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    disabled={loading}
                    className="rounded-full border border-blue-600 px-3 py-1 text-sm text-blue-600 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400 disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
              <p
                className={
                  m.role === "user"
                    ? "max-w-[85%] whitespace-pre-wrap rounded-lg bg-blue-600 p-3 text-sm text-white"
                    : "max-w-[85%] whitespace-pre-wrap rounded-lg bg-blue-100 p-3 text-sm text-blue-900"
                }
              >
                {m.content}
              </p>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <p className="rounded-lg bg-blue-100 p-3 text-sm text-blue-900">Typing…</p>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
              {error}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
          <label htmlFor="ask-clinic-input" className="sr-only">
            Your question
          </label>
          <input
            id="ask-clinic-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={MAX_INPUT_CHARS}
            placeholder="Type your question…"
            autoComplete="off"
            className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length === 0}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400 disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>

      <p className="mt-3 text-center text-xs text-gray-600">
        This is a virtual assistant and can&apos;t give medical advice. In an emergency, call 000.
      </p>
    </section>
  );
}
