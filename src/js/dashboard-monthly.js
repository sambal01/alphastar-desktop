(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./history-activity"));
  else root.AlphaDashboardMonthly = factory(root.AlphaHistoryActivity);
})(typeof window !== "undefined" ? window : globalThis, function (history) {
  "use strict";
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const definitions = [
    { key: "patients", title: "PATIENT RECORDS", unit: "new patients", caption: "New registrations", color: "#087f76" },
    { key: "smape", title: "STUDENT MEDICAL & PHYSICAL EXAMINATION", unit: "completed reviews", caption: "Completed form reviews", color: "#477ac7" },
    { key: "mape", title: "MEDICAL & PHYSICAL EXAMINATION", unit: "completed reviews", caption: "Completed form reviews", color: "#a16bba" },
  ];
  const number = value => new Intl.NumberFormat("en-PH").format(value);
  const compact = value => value < 1000 ? String(value) : new Intl.NumberFormat("en-PH", { notation: "compact", maximumFractionDigits: 1 }).format(value);
  const validYear = value => typeof value === "string" && /^(?!0000)\d{4}$/.test(value);
  const validMonth = value => typeof value === "string" && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value);
  function yearStep(year, amount) {
    const next = Number(year) + amount;
    return validYear(year) && Number.isSafeInteger(amount) && next >= 1 && next <= 9999 ? String(next).padStart(4, "0") : "";
  }
  function axisScale(peak) {
    if (peak <= 4) return { maximum: 4, step: 1 };
    const rough = peak / 5, magnitude = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 5, 10].find(factor => factor * magnitude >= rough) * magnitude;
    return { maximum: Math.ceil(peak / step) * step, step };
  }
  function build(datesByKind = {}, selectedYear = history.today().slice(0, 4), today = history.today()) {
    const year = validYear(selectedYear) ? selectedYear : history.today().slice(0, 4);
    const years = new Set([year, today.slice(0, 4)]);
    const series = definitions.map(config => {
      const counts = Array(12).fill(0); let undated = 0;
      for (const day of datesByKind[config.key] || []) {
        if (!history.validDay(day)) { undated++; continue; }
        years.add(day.slice(0, 4));
        if (day.slice(0, 4) === year) counts[Number(day.slice(5, 7)) - 1]++;
      }
      return { ...config, counts, total: counts.reduce((sum, count) => sum + count, 0), undated };
    });
    const months = Array.from({ length: 12 }, (_, index) => {
      const month = year + "-" + String(index + 1).padStart(2, "0");
      const date = new Date(month + "-01T00:00:00Z");
      const label = new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", month: "short" }).format(date);
      const fullLabel = new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", month: "long", year: "numeric" }).format(date);
      return { month, label, fullLabel, total: series.reduce((sum, item) => sum + item.counts[index], 0), current: month === today.slice(0, 7) };
    });
    const peak = Math.max(0, ...series.flatMap(item => item.counts));
    return { year, years: [...years].sort().reverse(), series, months, total: series.reduce((sum, item) => sum + item.total, 0), ...axisScale(peak), empty: !series.some(item => item.total), undated: series.reduce((sum, item) => sum + item.undated, 0) };
  }
  function render(datesByKind, year, today) {
    const model = build(datesByKind, year, today), previous = yearStep(model.year, -1), next = yearStep(model.year, 1);
    const total = '<div class="dashboard-monthly-total" data-dashboard-monthly-total data-total-count="' + model.total + '" role="group" aria-label="Total activity in ' + model.year + ': new patient registrations plus completed form reviews"><span>TOTAL ACTIVITY</span><strong>' + number(model.total) + '</strong></div>';
    const summaries = model.series.map(item => '<div class="dashboard-monthly-stat" style="--series-color:' + item.color + '"><span class="dashboard-monthly-stat-title"><span aria-hidden="true"></span>' + escape(item.title) + '</span><strong>' + number(item.total) + '</strong><small>' + item.caption + ' in ' + model.year + '</small></div>').join("");
    const groups = model.months.map((month, index) => '<div class="dashboard-monthly-group"' + (month.current ? ' data-current-month' : '') + '><div class="dashboard-monthly-bars">' + model.series.map(item => {
      const count = item.counts[index], description = item.title + ' - ' + month.fullLabel;
      return '<button type="button" class="dashboard-monthly-bar' + (count ? '' : ' is-zero') + '" style="--series-color:' + item.color + ';--monthly-height:' + (count / model.maximum * 100).toFixed(3) + '%" data-dashboard-month-kind="' + item.key + '" data-dashboard-month="' + month.month + '" data-count="' + count + '" data-dashboard-chart-point data-chart-key="' + item.key + '-' + month.month + '" data-chart-label="' + escape(description) + '" data-chart-value="' + count + '" data-chart-unit="' + item.unit + '" data-chart-percent="" aria-label="View ' + escape(description) + ': ' + number(count) + ' ' + item.unit + '" title="' + escape(description) + ': ' + number(count) + ' ' + item.unit + '"><span class="dashboard-monthly-bar-count">' + compact(count) + '</span><span class="dashboard-monthly-bar-fill" aria-hidden="true"></span></button>';
    }).join('') + '</div><span class="dashboard-monthly-label">' + month.label + '</span><span class="dashboard-monthly-month-total" data-dashboard-month-total="' + month.month + '" data-total-count="' + month.total + '" title="' + escape(month.fullLabel) + ': ' + number(month.total) + ' registrations and completed form reviews">Total <strong>' + compact(month.total) + '</strong></span>' + (month.current ? '<small class="dashboard-monthly-current">This month</small>' : '') + '</div>').join("");
    const divisions = model.maximum / model.step;
    const ticks = Array.from({ length: divisions + 1 }, (_, index) => '<span style="top:' + (100 - index / divisions * 100) + '%">' + compact(model.step * index) + '</span>').join("");
    return '<section class="dashboard-monthly-section" data-dashboard-monthly aria-labelledby="dashboardMonthlyTitle"><div class="dashboard-monthly-heading"><div><h2 id="dashboardMonthlyTitle">Monthly clinic activity</h2><p>New patient registrations and completed form reviews, January to December.</p></div><div class="dashboard-monthly-controls">' + total + '<button type="button" class="btn btn-secondary" data-dashboard-year-shift="' + previous + '" aria-label="Previous year" ' + (previous ? '' : 'disabled') + '>&lsaquo;</button><label for="dashboardAnalyticsYear">Year<select id="dashboardAnalyticsYear" data-dashboard-analytics-year aria-label="Analytics year">' + model.years.map(value => '<option value="' + value + '" ' + (value === model.year ? 'selected' : '') + '>' + value + '</option>').join('') + '</select></label><button type="button" class="btn btn-secondary" data-dashboard-year-shift="' + next + '" aria-label="Next year" ' + (next ? '' : 'disabled') + '>&rsaquo;</button></div></div><div data-dashboard-monthly-content><div class="dashboard-monthly-summary">' + summaries + '</div><div class="dashboard-monthly-chart" data-dashboard-chart="monthly"><span class="dashboard-monthly-axis-title">Number of records</span><div class="dashboard-monthly-scroll" role="region" tabindex="0" aria-label="Monthly patient registration and examination review counts. Scroll horizontally on small screens."><div class="dashboard-monthly-plot"><div class="dashboard-monthly-axis" aria-hidden="true">' + ticks + '</div><div class="dashboard-monthly-grid" style="--monthly-grid-step:' + (100 / divisions) + '%">' + groups + '</div></div></div><div id="dashboard-monthly-chart-tooltip" class="dashboard-chart-tooltip" role="tooltip" hidden></div></div>' + (model.empty ? '<p class="dashboard-monthly-empty" role="status">No registrations or completed form reviews recorded for ' + model.year + '.</p>' : '') + (model.undated ? '<p class="dashboard-monthly-undated">' + number(model.undated) + ' undated records excluded.</p>' : '') + '</div></section>';
  }
  return { build, render, validYear, validMonth, yearStep };
});
