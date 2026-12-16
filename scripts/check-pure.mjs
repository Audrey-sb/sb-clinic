// Checks for the pure modules (lib/slots.ts, lib/validation.ts). No database,
// no network. Run with:  node scripts/check-pure.mjs
//
// Node strips the TypeScript types as it imports the .ts files.

import assert from "node:assert/strict";

const slots = await import(new URL("../lib/slots.ts", import.meta.url).href);
const v = await import(new URL("../lib/validation.ts", import.meta.url).href);

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
  } catch (error) {
    console.error(`FAIL: ${name}\n  ${error.message}`);
    process.exitCode = 1;
  }
}

const hours = {
  1: { openMinutes: 9 * 60, closeMinutes: 18 * 60 },
  2: { openMinutes: 9 * 60, closeMinutes: 18 * 60 },
  3: { openMinutes: 9 * 60, closeMinutes: 18 * 60 },
  4: { openMinutes: 9 * 60, closeMinutes: 18 * 60 },
  5: { openMinutes: 9 * 60, closeMinutes: 18 * 60 },
  6: { openMinutes: 10 * 60, closeMinutes: 16 * 60 },
};
// A fixed "now": Monday 14 Dec 2026, 11:00 Sydney (UTC+11) = 00:00 UTC.
const NOW = new Date("2026-12-14T00:00:00Z");
const times = (list) => list.map((s) => s.time);
const gen = (date, durationMinutes, busy = [], now = NOW) =>
  slots.generateSlots({ date, durationMinutes, hoursByWeekday: hours, busy, now });

// ---- Time zone --------------------------------------------------------------
check("Sydney is UTC+11 in summer", () => {
  assert.equal(slots.zonedToUtc(2026, 12, 21, 12 * 60).toISOString(), "2026-12-21T01:00:00.000Z");
});
check("daylight saving starts 4 Oct 2026: +10 before, +11 after", () => {
  assert.equal(slots.zonedToUtc(2026, 10, 3, 12 * 60).toISOString(), "2026-10-03T02:00:00.000Z");
  assert.equal(slots.zonedToUtc(2026, 10, 5, 12 * 60).toISOString(), "2026-10-05T01:00:00.000Z");
});
check("daylight saving ends 4 Apr 2027: +11 before, +10 after", () => {
  assert.equal(slots.zonedToUtc(2027, 4, 3, 12 * 60).toISOString(), "2027-04-03T01:00:00.000Z");
  assert.equal(slots.zonedToUtc(2027, 4, 5, 12 * 60).toISOString(), "2027-04-05T02:00:00.000Z");
});
check("a time skipped by daylight saving does not exist", () => {
  assert.equal(slots.zonedToUtc(2026, 10, 4, 2 * 60 + 30), null);
});
check("toLocalDateTime reads the Sydney wall clock", () => {
  assert.deepEqual(slots.toLocalDateTime(new Date("2026-12-21T01:00:00Z")), {
    date: "2026-12-21",
    time: "12:00",
  });
  // 23:30 UTC on the 20th is already the 21st in Sydney.
  assert.deepEqual(slots.toLocalDateTime(new Date("2026-12-20T23:30:00Z")), {
    date: "2026-12-21",
    time: "10:30",
  });
});
check("a day is 24h, or 23h/25h across daylight saving", () => {
  const ms = (d) => {
    const b = slots.dayBoundsUtc(d);
    return (b.end - b.start) / 3_600_000;
  };
  assert.equal(ms("2026-12-21"), 24);
  assert.equal(ms("2026-10-04"), 23);
  assert.equal(ms("2027-04-04"), 25);
});

// ---- Slot generation --------------------------------------------------------
check("weekday 30 min: 09:00 to 17:30", () => {
  const s = times(gen("2026-12-21", 30));
  assert.equal(s[0], "09:00");
  assert.equal(s.at(-1), "17:30");
  assert.equal(s.length, 35);
});
check("a longer service stops earlier so it never runs past closing", () => {
  assert.equal(times(gen("2026-12-21", 60)).at(-1), "17:00");
  assert.equal(times(gen("2026-12-21", 45)).at(-1), "17:15");
});
check("Saturday runs 10:00 to 16:00", () => {
  const s = times(gen("2026-12-19", 30));
  assert.equal(s[0], "10:00");
  assert.equal(s.at(-1), "15:30");
});
check("Sunday is closed", () => {
  assert.deepEqual(gen("2026-12-20", 30), []);
});
check("an existing booking removes every overlapping start", () => {
  const start = slots.zonedToUtc(2026, 12, 21, 10 * 60);
  const busy = [{ start, end: new Date(start.getTime() + 30 * 60_000) }];
  const s = times(gen("2026-12-21", 30, busy));
  for (const t of ["09:45", "10:00", "10:15"]) assert.ok(!s.includes(t), `${t} should be taken`);
  for (const t of ["09:30", "10:30"]) assert.ok(s.includes(t), `${t} should be free`);
});
check("back-to-back bookings are allowed (end == next start)", () => {
  const start = slots.zonedToUtc(2026, 12, 21, 10 * 60);
  const busy = [{ start, end: new Date(start.getTime() + 30 * 60_000) }];
  assert.ok(times(gen("2026-12-21", 30, busy)).includes("10:30"));
  assert.ok(times(gen("2026-12-21", 30, busy)).includes("09:30"));
});
check("past times are removed, including earlier today", () => {
  // 12:00 Sydney on Monday 21 Dec.
  const now = new Date("2026-12-21T01:00:00Z");
  const s = times(gen("2026-12-21", 30, [], now));
  assert.equal(s[0], "12:15");
  assert.deepEqual(gen("2026-12-18", 30, [], now), []);
});
check("more than 90 days ahead is refused", () => {
  assert.deepEqual(gen("2027-06-01", 30), []);
  assert.ok(gen("2027-01-04", 30).length > 0);
});
check("garbage dates give no slots", () => {
  assert.deepEqual(gen("2026-02-30", 30), []);
  assert.deepEqual(gen("tomorrow", 30), []);
});

// ---- Date and time parsing --------------------------------------------------
check("parseDate and parseTime", () => {
  assert.ok(slots.parseDate("2026-12-21"));
  assert.equal(slots.parseDate("2026-02-30"), null);
  assert.equal(slots.parseDate("2026-2-3"), null);
  assert.equal(slots.parseDate(20261221), null);
  assert.equal(slots.parseTime("09:30"), 570);
  assert.equal(slots.parseTime("24:00"), null);
  assert.equal(slots.parseTime("9:30"), null);
  assert.equal(slots.parseTime("09:60"), null);
});

// ---- Phone ------------------------------------------------------------------
check("phone numbers are accepted and normalised", () => {
  assert.equal(v.parsePhone("0412 345 678"), "+61412345678");
  assert.equal(v.parsePhone("(02) 9999 1234"), "+61299991234");
  assert.equal(v.parsePhone("+61 412 345 678"), "+61412345678");
  assert.equal(v.parsePhone("+1 415 555 2671"), "+14155552671");
  assert.equal(v.parsePhone("  0398765432 "), "+61398765432");
});
check("bad phone numbers are rejected", () => {
  for (const bad of ["", "123", "abc", "0512345678", "04123456789", "+610412345678", "+0123456789", "0412 345 67x", "+61 1 2345 6789", 412345678, null]) {
    assert.equal(v.parsePhone(bad), null, `should reject ${String(bad)}`);
  }
});

// ---- Email ------------------------------------------------------------------
check("emails are accepted and lowercased", () => {
  assert.equal(v.parseEmail("Test.User+tag@Example.com"), "test.user+tag@example.com");
  assert.equal(v.parseEmail(" a@b.co "), "a@b.co");
});
check("bad emails are rejected", () => {
  const tooLong = `${"a".repeat(250)}@b.co`;
  for (const bad of ["", "a@b", "a b@c.com", "@x.com", "a@@b.com", "a@.com", "a..b@c.com", ".a@b.com", "a@b..com", tooLong, "plain", 5, null]) {
    assert.equal(v.parseEmail(bad), null, `should reject ${String(bad)}`);
  }
});

// ---- Name and ids -----------------------------------------------------------
check("names are cleaned and length-limited", () => {
  assert.equal(v.parseName("  Jo   Citizen "), "Jo Citizen");
  assert.equal(v.parseName("Jo\nCitizen\t"), "Jo Citizen");
  assert.equal(v.parseName(""), null);
  assert.equal(v.parseName("   "), null);
  assert.equal(v.parseName("x".repeat(101)), null);
  assert.equal(v.parseName(42), null);
});
check("ids", () => {
  assert.equal(v.parseId(3), 3);
  assert.equal(v.parseId("3"), 3);
  for (const bad of [0, -1, 1.5, "abc", "1e3", "3 OR 1=1", 2 ** 40, null, undefined]) {
    assert.equal(v.parseId(bad), null, `should reject ${String(bad)}`);
  }
});

console.log(process.exitCode ? "Some checks failed." : `All ${passed} checks passed.`);
