// Creates the booking tables and loads the fictional seed data.
//
//   npm run db:setup                  schema + seed (safe to re-run)
//   npm run db:setup -- --clean-tests delete bookings whose patient name starts
//                                     with "TEST " (left over from manual testing)
//
// DATABASE_URL comes from .env.local via node's --env-file flag. This script
// prints success or failure only, never the connection string.

import postgres from "postgres";
import { fileURLToPath } from "node:url";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Add it to .env.local (see .env.example).");
  process.exit(1);
}

const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 15 });
const here = (file) => fileURLToPath(new URL(file, import.meta.url));

try {
  if (process.argv.includes("--clean-tests")) {
    const removed = await sql`DELETE FROM bookings WHERE patient_name LIKE 'TEST %' RETURNING 1`;
    console.log(`Removed ${removed.length} test booking(s).`);
  } else {
    await sql.file(here("../db/schema.sql"));
    await sql.file(here("../db/seed.sql"));
    const [counts] = await sql`
      SELECT
        (SELECT count(*) FROM services)::int AS services,
        (SELECT count(*) FROM dentists)::int AS dentists,
        (SELECT count(*) FROM opening_hours)::int AS opening_days,
        (SELECT count(*) FROM bookings)::int AS bookings`;
    console.log("Database ready:", counts);
  }
} catch (error) {
  // Code and message only: connection errors can mention the host.
  console.error("Database setup failed:", error?.code ?? error?.name ?? "unknown error");
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
