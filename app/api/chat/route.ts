import Anthropic from "@anthropic-ai/sdk";
import { RECEPTIONIST_SYSTEM_PROMPT } from "../../../lib/prompts/receptionist";

// The API key is read from ANTHROPIC_API_KEY by the SDK. Locally that comes from
// .env.local (git-ignored); on Vercel it comes from the project's environment
// variables. It is never exposed to the browser: no NEXT_PUBLIC_ prefix.
const MODEL = "claude-opus-5-5";
const MAX_OUTPUT_TOKENS = 1500; // includes thinking tokens, so keep some headroom

// Input limits. This endpoint is public and every call costs money.
const MAX_BODY_CHARS = 30_000;
const MAX_MESSAGES = 10;
const MAX_USER_CHARS = 500;
const MAX_ASSISTANT_CHARS = 2000;

// Best-effort per-IP limit. State lives in one server instance's memory, so on
// serverless it is a speed bump, not a guarantee. Add a Vercel Firewall rate
// limit rule and an Anthropic spend limit for real protection.
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 60_000;

const FALLBACK_REPLY =
  "Sorry, I can't help with that one. For anything else, please call +1 555 123 4567 or email hello@parksidedental.com.";

type ChatMessage = { role: "user" | "assistant"; content: string };

const hits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  const limited = recent.length >= RATE_LIMIT_MAX;
  if (!limited) recent.push(now);
  hits.set(ip, recent);

  if (hits.size > 1000) {
    for (const [key, times] of hits) {
      if (times.every((t) => now - t >= RATE_LIMIT_WINDOW_MS)) hits.delete(key);
    }
  }
  return limited;
}

function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

// Blocks other websites from calling this endpoint from a visitor's browser.
// Requests with no Origin header (curl, servers) pass; the rate limit covers them.
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = request.headers.get("host") ?? new URL(request.url).host;
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function parseMessages(body: unknown): ChatMessage[] | null {
  if (typeof body !== "object" || body === null) return null;
  const raw = (body as { messages?: unknown }).messages;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_MESSAGES) return null;

  const messages: ChatMessage[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) return null;
    const { role, content } = item as { role?: unknown; content?: unknown };
    if (role !== "user" && role !== "assistant") return null;
    if (typeof content !== "string") return null;

    const text = content.trim();
    const limit = role === "user" ? MAX_USER_CHARS : MAX_ASSISTANT_CHARS;
    if (text.length === 0 || text.length > limit) return null;
    messages.push({ role, content: text });
  }

  if (messages[messages.length - 1].role !== "user") return null;
  // The API needs the first message to come from the user; the client may have
  // trimmed the history so that it starts with an assistant reply.
  while (messages[0].role !== "user") messages.shift();
  return messages;
}

function json(body: { reply: string } | { error: string }, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return json({ error: "Forbidden." }, 403);
  }

  if (isRateLimited(clientIp(request))) {
    return json({ error: "You're sending messages too quickly. Please wait a minute and try again." }, 429);
  }

  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) {
    return json({ error: "That request is too large." }, 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  const messages = parseMessages(body);
  if (!messages) {
    return json(
      { error: `Please send up to ${MAX_MESSAGES} messages, ending with yours, each under ${MAX_USER_CHARS} characters.` },
      400,
    );
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("Chat unavailable: ANTHROPIC_API_KEY is not set.");
    return json({ error: "Chat isn't available right now. Please call or email the clinic instead." }, 503);
  }

  try {
    const anthropic = new Anthropic();
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: MAX_OUTPUT_TOKENS,
      system: RECEPTIONIST_SYSTEM_PROMPT,
      output_config: { effort: "low" },
      messages,
    });

    const reply = response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("")
      .trim();

    if (response.stop_reason === "refusal" || !reply) {
      return json({ reply: FALLBACK_REPLY });
    }
    return json({ reply });
  } catch (error) {
    // Log the status only: never the key, the visitor's messages or the upstream body.
    if (error instanceof Anthropic.RateLimitError) {
      console.error("Anthropic rate limit hit.");
      return json({ error: "We're a bit busy right now. Please try again in a moment." }, 429);
    }
    if (error instanceof Anthropic.APIError) {
      console.error("Anthropic API error, status:", error.status);
      return json({ error: "Something went wrong. Please try again, or call the clinic." }, 502);
    }
    console.error("Chat route error:", error instanceof Error ? error.name : "unknown");
    return json({ error: "Something went wrong. Please try again, or call the clinic." }, 500);
  }
}
