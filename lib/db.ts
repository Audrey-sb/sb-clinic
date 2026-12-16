import "server-only";
import postgres from "postgres";

// One shared Postgres client. DATABASE_URL comes from .env.local locally and
// from the Neon integration's project env var on Vercel. It is never exposed
// to the browser (no NEXT_PUBLIC_ prefix).
//
// prepare: false because Neon's pooled connection string runs through a
// transaction-mode pooler, which does not support prepared statements.

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not set.");
    this.name = "DatabaseNotConfiguredError";
  }
}

type Sql = ReturnType<typeof postgres>;
const globalForDb = globalThis as unknown as { __parksideSql?: Sql };

export function getDb(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new DatabaseNotConfiguredError();

  // Cached on globalThis so dev-mode hot reloads don't open a new pool each time.
  globalForDb.__parksideSql ??= postgres(url, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  });
  return globalForDb.__parksideSql;
}
