(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.AlphaHistoryActivity = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const kinds = {
    queue: { title: "Daily queue activity", unit: "queue tickets", one: "queue ticket", basis: "Queue/check-in date" },
    smpe: { title: "Daily SMAPE / MAPE activity", unit: "reviewed versions", one: "reviewed version", basis: "Completed review date" },
    smape: { title: "Daily SMAPE activity", unit: "reviewed versions", one: "reviewed version", basis: "Completed review date" },
    mape: { title: "Daily MAPE activity", unit: "reviewed versions", one: "reviewed version", basis: "Completed review date" },
    home: { title: "Daily home-service activity", unit: "appointments", one: "appointment", basis: "Scheduled appointment date" },
    logs: { title: "Daily system activity", unit: "audit events", one: "audit event", basis: "Recorded activity date" },
  };
  function validDay(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
  function dayLabel(value) {
    return validDay(value) ? new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }).format(new Date(value + "T00:00:00Z")) : "No recorded date";
  }
  function summarize(dates) {
    const counts = new Map();
    let undated = 0;
    for (const date of dates) {
      if (!validDay(date)) { undated++; continue; }
      counts.set(date, (counts.get(date) || 0) + 1);
    }
    const days = [...counts].map(([date, count]) => ({ date, count })).sort((a, b) => b.count - a.count || b.date.localeCompare(a.date));
    const peakCount = days[0]?.count || 0;
    return { total: dates.length, dated: dates.length - undated, undated, days, peakCount, peakDate: days[0]?.date || "", tiedDays: days.filter(day => day.count === peakCount).length };
  }
  function render(kind, dates, shown, selected = "", expanded = false) {
    const config = kinds[kind];
    if (!config) return "";
    const stats = summarize(dates), unit = config.unit, selectedDate = validDay(selected) ? selected : "";
    const peak = stats.peakCount ? `${stats.peakCount} ${stats.peakCount === 1 ? config.one : unit}${stats.tiedDays > 1 ? ` · ${stats.tiedDays} days tied (latest shown)` : ""}` : "No dated history";
    const bars = stats.days.slice(0, 7).map(day => `<button type="button" class="history-activity-day" data-history-activity-kind="${kind}" data-history-activity-date="${day.date}" aria-pressed="${day.date === selectedDate}" aria-label="Show ${day.count} ${day.count === 1 ? config.one : unit} for ${escape(dayLabel(day.date))}"><span>${escape(dayLabel(day.date))}</span><span class="history-activity-track" aria-hidden="true"><span style="width:${Math.round(day.count / stats.peakCount * 100)}%"></span></span><strong>${day.count}</strong></button>`).join("");
    return `<section class="history-activity" data-history-activity="${kind}" aria-label="${config.title}" data-history-total="${stats.total}" data-history-peak-count="${stats.peakCount}" data-history-peak-date="${stats.peakDate}">
      <div class="history-activity-heading"><div><h3>${config.title}</h3><p>${config.basis} · Philippine dates</p></div><button type="button" class="history-activity-reset" data-history-activity-kind="${kind}" data-history-activity-date="">All dates</button></div>
      <dl class="history-activity-metrics"><div><dt>Matching history</dt><dd>${stats.total}</dd><small>${unit} across all dates</small></div><div><dt>Busiest day</dt><dd class="history-activity-peak">${stats.peakDate ? escape(dayLabel(stats.peakDate)) : "—"}</dd><small>${escape(peak)}</small></div><div><dt>Shown in table</dt><dd data-history-shown>${Number.isSafeInteger(shown) && shown >= 0 ? shown : 0}</dd><small>${selectedDate ? escape(dayLabel(selectedDate)) : "Current date filters"}</small></div></dl>
      <details class="history-activity-days" data-history-activity-open="${kind}"${expanded ? " open" : ""}><summary>Compare daily counts <span>${stats.days.length} recorded date${stats.days.length === 1 ? "" : "s"}</span></summary><div class="history-activity-bars">${bars || '<p class="history-activity-empty">No dated history matches the current filters.</p>'}</div>${stats.days.length > 7 ? '<p class="history-activity-note">Showing the 7 busiest days. Use the date filter to view another day.</p>' : ""}</details>
      <p class="history-activity-note">Based on loaded history and the other active filters; compares all dates.${stats.undated ? ` ${stats.undated} undated ${stats.undated === 1 ? config.one : unit} excluded from daily counts.` : ""}</p>
    </section>`;
  }
  function today(now = new Date()) {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
    const part = type => parts.find(item => item.type === type).value;
    return `${part("year")}-${part("month")}-${part("day")}`;
  }
  function shiftDay(day, offset) {
    if (!validDay(day) || !Number.isSafeInteger(offset)) return "";
    const date = new Date(day + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + offset);
    const shifted = Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : "";
    return validDay(shifted) ? shifted : "";
  }
  function week(dates, end) {
    if (!validDay(end) || !shiftDay(end, -6)) return null;
    const all = summarize(dates), counts = new Map(all.days.map(day => [day.date, day.count]));
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = shiftDay(end, index - 6);
      return { date, count: counts.get(date) || 0 };
    });
    return { all, days, start: days[0].date, end, total: days.reduce((sum, day) => sum + day.count, 0), peakCount: Math.max(...days.map(day => day.count)) };
  }
  function renderDashboard(datesByKind, end = today(), options = {}) {
    if (!validDay(end) || !shiftDay(end, -6)) end = today();
    const labels = { queue: "Queue History", home: "Home Service History", smpe: "SMAPE / MAPE History", smape: "SMAPE History", mape: "MAPE History" };
    const previous = shiftDay(end, -7), next = shiftDay(end, 7);
    const cards = Object.entries(labels).filter(([kind]) => (options.kinds || ["queue", "home", "smpe"]).includes(kind)).map(([kind, title]) => {
      const config = kinds[kind], stats = week(datesByKind[kind] || [], end), all = stats.all;
      const peak = all.peakCount ? `${dayLabel(all.peakDate)} · ${all.peakCount}${all.tiedDays > 1 ? ` (${all.tiedDays} days tied; latest shown)` : ""}` : "No dated history";
      const bars = stats.days.map(day => {
        const date = new Date(day.date + "T00:00:00Z");
        const label = new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", month: "short", day: "numeric" }).format(date);
        const weekday = new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", weekday: "short" }).format(date);
        return `<button type="button" class="dashboard-history-day" data-dashboard-history-kind="${kind}" data-dashboard-history-date="${day.date}" data-count="${day.count}" aria-label="Open ${title}: ${dayLabel(day.date)}, ${day.count} ${day.count === 1 ? config.one : config.unit}" title="${dayLabel(day.date)}: ${day.count} ${config.unit}"><span class="dashboard-history-column" style="--bar-height:${stats.peakCount ? Math.round(day.count / stats.peakCount * 100) : 0}%"><strong>${day.count}</strong><span class="dashboard-history-bar${day.count ? "" : " is-zero"}" style="height:var(--bar-height)" aria-hidden="true"></span></span><span class="dashboard-history-day-label">${label}<small>${weekday}</small></span></button>`;
      }).join("");
      return `<article class="dashboard-history-card" data-dashboard-history="${kind}" data-history-total="${all.total}" data-history-week-total="${stats.total}" data-history-peak-count="${all.peakCount}" data-history-peak-date="${all.peakDate}"><header><h3>${title}</h3><button type="button" class="dashboard-history-link" data-dashboard-history-kind="${kind}" data-dashboard-history-date="" aria-label="View all ${title}">View history</button></header><dl class="dashboard-history-totals"><div><dt>Selected 7 days</dt><dd>${stats.total}<small>${config.unit}</small></dd></div><div><dt>Loaded history</dt><dd>${all.total}<small>all dates</small></dd></div></dl><div class="dashboard-history-plot" role="group" aria-label="${title} daily counts; bars scaled to ${stats.peakCount} ${config.unit}">${bars}</div><p class="dashboard-history-peak"><strong>Busiest day · all dates</strong><span>${escape(peak)}</span></p><p class="dashboard-history-basis">${config.basis}.${all.undated ? ` ${all.undated} undated ${all.undated === 1 ? config.one : config.unit} excluded from daily counts.` : ""}</p></article>`;
    }).join("");
    return `<section class="dashboard-history-section" aria-labelledby="dashboardHistoryTitle"><div class="dashboard-history-heading"><div><h2 id="dashboardHistoryTitle">Daily history activity</h2><p data-dashboard-history-range>${dayLabel(shiftDay(end, -6))} – ${dayLabel(end)}</p></div><div class="dashboard-history-controls"><button type="button" class="btn btn-secondary" data-dashboard-history-shift="${previous}" aria-label="Previous 7 days"${!shiftDay(previous, -6) ? " disabled" : ""}>‹</button><label for="dashboardHistoryEnd">Week ending<input id="dashboardHistoryEnd" type="date" data-dashboard-history-end min="0001-01-07" max="9999-12-31" value="${end}"></label><button type="button" class="btn btn-secondary" data-dashboard-history-shift="${next}" aria-label="Next 7 days"${!next ? " disabled" : ""}>›</button><button type="button" class="btn btn-secondary" data-dashboard-history-today>Today</button></div></div><div class="dashboard-history-grid">${cards}</div></section>`;
  }
  return { validDay, dayLabel, summarize, render, today, shiftDay, week, renderDashboard };
});
