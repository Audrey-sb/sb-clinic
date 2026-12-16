// Input validation for the booking forms and APIs.
//
// Pure module: no imports, so plain `node` can run it (scripts/check-pure.mjs).
// Each parser returns the cleaned value, or null when the input is not valid.

export const MAX_NAME_CHARS = 100;
export const MAX_EMAIL_CHARS = 254;

// A positive whole number that fits a Postgres integer (service and dentist ids).
export function parseId(value: unknown): number | null {
  const n = typeof value === "string" && /^\d{1,9}$/.test(value) ? Number(value) : value;
  return typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 2_147_483_647 ? n : null;
}

// Control characters (including newlines) become spaces and runs of whitespace
// collapse, so a name cannot break up a log line or a table cell.
export function parseName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\p{Cc}/gu, " ").replace(/\s+/g, " ").trim();
  return name.length > 0 && name.length <= MAX_NAME_CHARS ? name : null;
}

const EMAIL_PATTERN =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

export function parseEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim();
  if (email.length === 0 || email.length > MAX_EMAIL_CHARS) return null;
  const local = email.split("@")[0];
  if (local.length > 64 || !EMAIL_PATTERN.test(email)) return null;
  return email.toLowerCase();
}

// Accepts Australian numbers written the usual ways (04xx xxx xxx,
// (02) 9999 1234, +61 4xx xxx xxx) or any international number in E.164 form
// (+ then 8 to 15 digits). Returns it normalised to E.164, for example
// "0412 345 678" becomes "+61412345678".
export function parsePhone(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40) return null;
  const cleaned = value.trim().replace(/[\s().-]/g, "");
  if (!/^\+?\d+$/.test(cleaned)) return null;

  if (cleaned.startsWith("+61")) {
    return /^\+61(?:4\d{8}|[2378]\d{8})$/.test(cleaned) ? cleaned : null;
  }
  if (cleaned.startsWith("+")) {
    return /^\+[1-9]\d{7,14}$/.test(cleaned) ? cleaned : null;
  }
  if (/^0(?:4\d{8}|[2378]\d{8})$/.test(cleaned)) {
    return `+61${cleaned.slice(1)}`;
  }
  return null;
}
