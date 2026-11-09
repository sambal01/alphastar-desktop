"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const activity = require("../history-activity");

test("daily totals count records once, retain undated records explicitly, and never mutate the input", () => {
  const dates = ["2026-10-25", "2026-10-25", "2026-10-26", "", undefined, "2026-02-30"];
  const before = dates.slice(), result = activity.summarize(dates);
  assert.equal(result.total, 6); assert.equal(result.dated, 3); assert.equal(result.undated, 3);
  assert.equal(result.peakDate, "2026-10-25"); assert.equal(result.peakCount, 2); assert.equal(result.tiedDays, 1);
  assert.deepEqual(result.days, [{ date: "2026-10-25", count: 2 }, { date: "2026-10-26", count: 1 }]);
  assert.deepEqual(dates, before);
});

test("ties are identified rather than claiming a unique busiest day; the latest tied day is shown", () => {
  const result = activity.summarize(["2026-10-25", "2026-10-26", "2026-10-25", "2026-10-26"]);
  assert.equal(result.peakDate, "2026-10-26"); assert.equal(result.peakCount, 2); assert.equal(result.tiedDays, 2);
  assert.match(activity.render("queue", result.days.flatMap(day => Array(day.count).fill(day.date)), 4), /2 days tied \(latest shown\)/);
});

test("empty and invalid dates never become today's activity, and leap days are validated", () => {
  assert.deepEqual(activity.summarize([]), { total: 0, dated: 0, undated: 0, days: [], peakCount: 0, peakDate: "", tiedDays: 0 });
  for (const day of ["invalid", "2026-02-29", "0000-01-01", "2026-13-01", "10/25/2026", "2026-10-25T00:00:00Z", null]) assert.equal(activity.validDay(day), false);
  assert.equal(activity.validDay("2028-02-29"), true);
  assert.match(activity.render("smpe", [""], 1), /No dated history matches/);
  assert.match(activity.render("smpe", [""], 1), /1 undated reviewed version excluded/);
});

test("history and log pages name their date basis and record units without exposing patient identities", () => {
  for (const [kind, basis, unit] of [["queue", "Queue/check-in date", "queue tickets"], ["smpe", "Completed review date", "reviewed versions"], ["home", "Scheduled appointment date", "appointments"], ["logs", "Recorded activity date", "audit events"]]) {
    const html = activity.render(kind, ["2026-10-25", "2026-10-25"], 1, "2026-10-25", true);
    assert.ok(html.includes(basis)); assert.ok(html.includes(unit)); assert.match(html, /Based on loaded history/);
    assert.match(html, /data-history-shown>1</); assert.match(html, /aria-pressed="true"/); assert.match(html, /data-history-activity-open="[^"]+" open/);
    assert.doesNotMatch(html, /patients|patientName|userId|<script|NaN|Infinity/);
  }
});

test("daily comparison is bounded to seven ranked days while still computing the complete busiest-day total", () => {
  const dates = Array.from({ length: 12 }, (_, i) => "2026-10-" + String(i + 1).padStart(2, "0"));
  dates.push(...Array(5).fill("2026-10-01"));
  const html = activity.render("home", dates, 17);
  assert.equal((html.match(/class="history-activity-day"/g) || []).length, 7);
  assert.match(html, /data-history-peak-date="2026-10-01"/); assert.match(html, /data-history-peak-count="6"/);
  assert.match(html, /Showing the 7 busiest days/); assert.match(html, /12 recorded dates/);
});

test("dashboard weeks are chronological, include zero days and distinguish range totals from all loaded history", () => {
  const dates = ["2026-10-25", "2026-10-25", "2026-10-26", "", "2026-09-01"];
  const before = dates.slice(), result = activity.week(dates, "2026-10-28");
  assert.equal(result.start, "2026-10-22"); assert.equal(result.end, "2026-10-28");
  assert.deepEqual(result.days.map(day => day.count), [0, 0, 0, 2, 1, 0, 0]);
  assert.equal(result.total, 3); assert.equal(result.all.total, 5); assert.equal(result.all.undated, 1); assert.equal(result.peakCount, 2);
  assert.equal(result.all.peakDate, "2026-10-25"); assert.deepEqual(dates, before);
});

test("calendar arithmetic handles leap days, year boundaries and Philippine midnight without UTC date drift", () => {
  assert.equal(activity.today(new Date("2026-10-27T16:00:00Z")), "2026-10-28");
  assert.equal(activity.today(new Date("2026-10-27T15:59:59Z")), "2026-10-27");
  assert.equal(activity.shiftDay("2028-03-01", -1), "2028-02-29");
  assert.equal(activity.shiftDay("2027-01-01", -7), "2026-12-25");
  for (const [date, offset] of [["bad", 1], ["2026-02-30", 1], ["0001-01-01", -1], ["9999-12-31", 1], ["2026-10-25", Infinity]]) assert.equal(activity.shiftDay(date, offset), "");
  assert.equal(activity.week([], "0001-01-06"), null); assert.equal(activity.week([], "bad"), null);
  assert.equal(activity.week([], "0001-01-07").start, "0001-01-01");
});

test("dashboard renders three offline-ready graphs with honest units, totals, ties and accessible daily drilldown", () => {
  const dates = ["2026-10-25", "2026-10-26", "", "2026-09-01"];
  const html = activity.renderDashboard({ queue: dates, home: dates, smpe: dates }, "2026-10-28");
  assert.equal((html.match(/class="dashboard-history-card"/g) || []).length, 3);
  assert.equal((html.match(/class="dashboard-history-day"/g) || []).length, 21);
  assert.equal((html.match(/data-history-week-total="2"/g) || []).length, 3);
  assert.equal((html.match(/data-history-total="4"/g) || []).length, 3);
  assert.match(html, /3 days tied; latest shown/);
  for (const label of ["queue tickets", "appointments", "reviewed versions", "1 undated"]) assert.ok(html.includes(label));
  assert.doesNotMatch(html, /dashboard-history-note|Based on loaded history, independent of history-page filters|Select a bar to view that day's records/);
  assert.match(html, /aria-label="Open Queue History: Oct 25, 2026, 1 queue ticket"/);
  assert.doesNotMatch(html, /canvas|<script|NaN|Infinity|patientName/);
  const empty = activity.renderDashboard({}, "2026-10-28");
  assert.equal((empty.match(/data-count="0"/g) || []).length, 21); assert.match(empty, /No dated history/);
  const edge = activity.renderDashboard({}, "0001-01-07");
  assert.match(edge, /aria-label="Previous 7 days" disabled/);
});

test("Doctor history activity can render only the queue chart without unrelated empty cards", () => {
  const html = activity.renderDashboard({ queue: ["2026-10-28"], home: ["2026-10-28"] }, "2026-10-28", { kinds: ["queue"] });
  assert.equal((html.match(/class="dashboard-history-card"/g) || []).length, 1);
  assert.equal((html.match(/class="dashboard-history-day"/g) || []).length, 7);
  assert.match(html, /data-dashboard-history="queue"/);
  assert.doesNotMatch(html, /Home Service History|SMPE History/);
});
