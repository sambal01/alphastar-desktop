(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./history-activity"));
  else {
    root.AlphaDashboardOverview = factory(root.AlphaHistoryActivity);
    root.AlphaDashboardOverview.installChartInteractions(root.document);
  }
})(typeof window !== "undefined" ? window : globalThis, function (history) {
  "use strict";
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const normalize = value => String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const removed = row => !row || row.deleted === true || row.isDeleted === true || Boolean(row.deletedAt);
  function unique(rows = []) {
    const records = new Map();
    rows.forEach((row, index) => {
      if (!row || typeof row !== "object") return;
      const key = String(row.recordKey || row.id || "row:" + index), previous = records.get(key);
      const changed = value => Date.parse(value?.updatedAt || value?.createdAt || "") || 0;
      if (!previous || changed(row) >= changed(previous)) records.set(key, row);
    });
    return [...records.values()].filter(row => !removed(row));
  }
  function dateKey(value) {
    if (history.validDay(value)) return value;
    if (typeof value === "string" && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value) || !history.validDay(value.slice(0, 10)))) return "";
    const ms = typeof value === "number" ? value : typeof value === "string" ? Date.parse(value) : NaN;
    return Number.isFinite(ms) && ms > 0 ? history.today(new Date(ms)) : "";
  }
  function quantity(value) {
    if (!(typeof value === "number" || typeof value === "string" && value.trim())) return null;
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : null;
  }
  function queueStatus(row) {
    const value = normalize(row.status || row._canonicalStatus);
    if (["done", "complete", "completed"].includes(value)) return "completed";
    if (["in_consultation", "in_service", "in_progress", "serving", "being_served"].includes(value)) return "serving";
    return value;
  }
  const number = value => value === null ? "—" : new Intl.NumberFormat("en-PH", { maximumFractionDigits: 2 }).format(value);
  const labels = { waiting: "Waiting", called: "Called", serving: "Serving", completed: "Completed", cancelled: "Cancelled", canceled: "Cancelled", pending: "Pending Review", scheduled: "Approved", checked_in: "Approved", in_progress: "In progress", in_service: "In progress", in_consultation: "In progress", expired: "Expired", no_show: "No show", approved: "Approved", reviewed: "Reviewed", rejected: "Rejected", in_stock: "In Stock", low_stock: "Low Stock", out_of_stock: "Out of Stock", unknown: "Unknown", expiring: "Expiring Soon" };
  const tones = { waiting: "amber", called: "blue", serving: "teal", completed: "teal", approved: "teal", reviewed: "teal", scheduled: "teal", checked_in: "teal", in_stock: "teal", low_stock: "amber", out_of_stock: "red", cancelled: "gray", canceled: "gray", expired: "red", no_show: "gray", pending: "amber", rejected: "red", unknown: "gray", expiring: "amber" };
  function badge(status) {
    return `<span class="dashboard-overview-badge tone-${tones[status] || "gray"}">${escape(labels[status] || "Other")}</span>`;
  }
  function stockRecord(row, today) {
    const stock = quantity(row.stock), reorder = quantity(row.reorder), expiry = history.validDay(row.expiry) ? row.expiry : "";
    const status = stock === null ? "unknown" : stock === 0 ? "out_of_stock" : reorder === null ? "unknown" : stock <= reorder ? "low_stock" : "in_stock";
    const warning = status === "unknown" ? "unknown" : stock > 0 && expiry && expiry < today ? "expired" : status === "out_of_stock" || status === "low_stock" ? status : stock > 0 && expiry && expiry <= history.shiftDay(today, 30) ? "expiring" : "";
    return { ...row, stock, reorder, expiry, stockStatus: status, warning };
  }
  function formStatus(record) {
    const status = normalize(record.status);
    return ["approved", "reviewed", "completed"].includes(status) ? "approved" : status === "rejected" ? "rejected" : "pending";
  }
  function build({ queue = [], appointments = [], homeAppointments = [], inventory = [], supplies = [], forms = [], reviews = [], today = history.today() } = {}) {
    if (!history.validDay(today) || !history.shiftDay(today, -6)) today = history.today();
    const tickets = unique(queue), allAppointments = unique(appointments), byAppointment = new Map();
    for (const row of allAppointments) for (const id of [row.id, row.recordKey, row.ref, row.appointmentNumber]) if (id) byAppointment.set(String(id), row);
    const active = tickets.filter(row => ["waiting", "called", "serving"].includes(queueStatus(row))).sort((a, b) => {
      const priority = { serving: 0, called: 1, waiting: 2 };
      return priority[queueStatus(a)] - priority[queueStatus(b)] || String(a.queueNo || "").localeCompare(String(b.queueNo || ""), undefined, { numeric: true });
    });
    const completionDates = tickets.filter(row => queueStatus(row) === "completed").map(row => {
      const linked = [row.appointmentInternalId, row.appointmentRecordId, row.appointmentId].map(id => byAppointment.get(String(id || ""))).find(Boolean);
      return [row.completedAt, row.completed_at, linked?.completedAt].map(dateKey).find(Boolean) || "";
    });
    const consultations = history.week(completionDates, today);
    const items = unique(inventory).map(row => stockRecord(row, today));
    const priority = { expired: 0, out_of_stock: 1, low_stock: 2, unknown: 3, expiring: 4 };
    const stockOrder = (a, b) => (priority[a.warning] ?? 5) - (priority[b.warning] ?? 5) || (a.expiry || "9999").localeCompare(b.expiry || "9999") || String(a.name || "").localeCompare(String(b.name || ""));
    const stock = items.slice().sort(stockOrder), alerts = stock.filter(row => row.warning);
    const supplyStock = unique(supplies).map(row => stockRecord({ ...row, expiry: "" }, today)).sort(stockOrder);
    const supplyAlerts = supplyStock.filter(row => row.warning);
    const currentForms = unique(forms);
    const formGroups = ["smape", "mape"].map(type => {
      const records = currentForms.filter(record => (record.examinationType === "mape" ? "mape" : "smape") === type);
      return { type, records, counts: ["pending", "approved", "rejected"].map(status => ({ status, count: records.filter(record => formStatus(record) === status).length })) };
    });
    const allHomes = unique(homeAppointments);
    const homes = allHomes.filter(row => row.date === today).sort((a, b) => String(a.startTime || a.time || "99:99").localeCompare(String(b.startTime || b.time || "99:99")) || String(a.patientName || "").localeCompare(String(b.patientName || "")));
    const reviewed = reviews.filter(item => !removed(item.record) && ["approved", "reviewed", "completed", "rejected"].includes(normalize(item.record?.status)) && dateKey(item.record?.reviewedAt) === today).slice().sort((a, b) => Date.parse(b.record.reviewedAt) - Date.parse(a.record.reviewedAt));
    return { today, active, consultations, stock, alerts, supplyStock, supplyAlerts, currentForms, formGroups, pendingForms: currentForms.filter(record => formStatus(record) === "pending").length, homes, reviewed, pending: allHomes.filter(row => normalize(row.status) === "pending").length,
      queueCounts: ["waiting", "called", "serving"].map(status => ({ status, count: active.filter(row => queueStatus(row) === status).length })),
      stockCounts: ["in_stock", "low_stock", "out_of_stock", "unknown"].map(status => ({ status, count: stock.filter(row => row.stockStatus === status).length })),
      supplyCounts: ["in_stock", "low_stock", "out_of_stock", "unknown"].map(status => ({ status, count: supplyStock.filter(row => row.stockStatus === status).length })),
    };
  }
  const chartColors = { waiting: "#e0a21b", called: "#3b8bd4", serving: "#0f9f8f", pending: "#e0a21b", approved: "#18aa86", rejected: "#e66b72", in_stock: "#18aa86", low_stock: "#e0a21b", out_of_stock: "#e66b72", unknown: "#8a9c9f" };
  const formNames = { smape: "STUDENT MEDICAL & PHYSICAL EXAMINATION", mape: "MEDICAL & PHYSICAL EXAMINATION" };
  function chartPointAttributes(key, label, value, unit, total = null) {
    const percent = total === null ? "" : total > 0 ? String(Math.round(value / total * 1000) / 10) : "0";
    const description = `${label}: ${number(value)} ${unit}${percent ? ` (${percent}%)` : ""}`;
    return `data-dashboard-chart-point data-chart-key="${escape(key)}" data-chart-label="${escape(label)}" data-chart-value="${value}" data-chart-unit="${escape(unit)}" data-chart-percent="${percent}" aria-label="${escape(description)}"`;
  }
  function donutPath(start, end) {
    const point = (radius, angle) => [100 + radius * Math.sin(angle), 100 - radius * Math.cos(angle)].map(value => Number(value.toFixed(4))).join(" ");
    if (end - start >= Math.PI * 2 - 0.000001) return "M100 24 A76 76 0 1 1 100 176 A76 76 0 1 1 100 24 L100 48 A52 52 0 1 0 100 152 A52 52 0 1 0 100 48 Z";
    const large = end - start > Math.PI ? 1 : 0;
    return `M${point(76, start)} A76 76 0 ${large} 1 ${point(76, end)} L${point(52, end)} A52 52 0 ${large} 0 ${point(52, start)} Z`;
  }
  function chartTooltip(key) {
    return `<div id="dashboard-${key}-chart-tooltip" class="dashboard-chart-tooltip" role="tooltip" hidden></div>`;
  }
  function donut(rows, total, unit, key) {
    const title = { queue: "Queue distribution", stock: "MEDICINE STOCK", supplies: "SUPPLY STOCK", ...formNames }[key] || unit;
    let angle = 0;
    const segments = rows.filter(row => row.count > 0).map(row => {
      const start = angle;
      angle += row.count / total * Math.PI * 2;
      return `<path class="dashboard-donut-segment" d="${donutPath(start, angle)}" fill="${chartColors[row.status]}" tabindex="0" role="img" data-chart-mid-angle="${(start + angle) / 2}" ${chartPointAttributes(row.status, labels[row.status], row.count, unit.toLowerCase(), total)}></path>`;
    }).join("");
    const legend = rows.map(row => `<button type="button" class="dashboard-donut-legend-item" data-overview-status="${row.status}" data-count="${row.count}" ${chartPointAttributes(row.status, labels[row.status], row.count, unit.toLowerCase(), total)}><span class="dashboard-donut-dot" style="background:${chartColors[row.status]}" aria-hidden="true"></span><span>${labels[row.status]}</span><strong>${number(row.count)}</strong><span class="dashboard-donut-percent">${total ? Math.round(row.count / total * 1000) / 10 : 0}%</span></button>`).join("");
    return `<div class="dashboard-donut" data-dashboard-chart="${key}"><div class="dashboard-donut-graphic"><svg viewBox="18 18 164 164" role="group" aria-label="${escape(title)} doughnut chart"><circle cx="100" cy="100" r="64" fill="none" class="dashboard-donut-track" stroke-width="24"></circle>${segments}</svg><div class="dashboard-overview-total dashboard-donut-total" aria-hidden="true"><strong>${number(total)}</strong><span>${unit}</span></div></div><div class="dashboard-donut-legend">${legend}</div>${chartTooltip(key)}</div>`;
  }
  const chartRoots = new WeakSet();
  function installChartInteractions(root) {
    if (!root?.addEventListener || chartRoots.has(root)) return false;
    chartRoots.add(root);
    const view = root.defaultView;
    let hovered = null, focused = null, active = null, host = null;
    const point = target => target?.closest?.("[data-dashboard-chart-point]") || null;
    function clearActive() {
      if (host) {
        host.removeAttribute("data-chart-hover");
        host.querySelectorAll("[data-chart-active]").forEach(node => node.removeAttribute("data-chart-active"));
        const tip = host.querySelector(".dashboard-chart-tooltip");
        if (tip) tip.hidden = true;
      }
      active?.removeAttribute("aria-describedby");
      active = host = null;
    }
    function position(event) {
      if (!active?.isConnected || !host) return clearActive();
      const tip = host.querySelector(".dashboard-chart-tooltip"), box = host.getBoundingClientRect(), target = active.getBoundingClientRect();
      const x = Number.isFinite(event?.clientX) ? event.clientX : target.left + target.width / 2;
      const y = Number.isFinite(event?.clientY) ? event.clientY : target.top;
      const left = Math.max(6, Math.min(x - box.left + 12, host.clientWidth - tip.offsetWidth - 6));
      const top = Math.max(6, Math.min(y - box.top + 12, host.clientHeight - tip.offsetHeight - 6));
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    }
    function show(event) {
      const next = hovered?.isConnected ? hovered : focused?.isConnected ? focused : null;
      if (!next) return clearActive();
      if (next !== active) {
        clearActive();
        active = next;
        host = next.closest("[data-dashboard-chart]");
        if (!host) return clearActive();
        const tip = host.querySelector(".dashboard-chart-tooltip");
        if (!tip) return clearActive();
        const label = root.createElement("strong"), value = root.createElement("span");
        label.textContent = next.dataset.chartLabel;
        value.textContent = `${number(Number(next.dataset.chartValue))} ${next.dataset.chartUnit}${next.dataset.chartPercent !== "" ? ` · ${next.dataset.chartPercent}%` : ""}`;
        tip.replaceChildren(label, value);
        tip.hidden = false;
        active.setAttribute("aria-describedby", tip.id);
        host.setAttribute("data-chart-hover", "");
        host.querySelectorAll("[data-dashboard-chart-point]").forEach(node => {
          if (node.dataset.chartKey === active.dataset.chartKey) node.setAttribute("data-chart-active", "");
        });
      }
      position(event);
    }
    const reset = () => { hovered = focused = null; clearActive(); };
    root.addEventListener("pointerover", event => { hovered = point(event.target); show(event); });
    root.addEventListener("pointermove", event => { hovered = point(event.target); show(event); });
    root.addEventListener("pointerout", event => { hovered = point(event.relatedTarget); show(); });
    root.addEventListener("focusin", event => { focused = point(event.target); show(); });
    root.addEventListener("focusout", event => { focused = point(event.relatedTarget); show(); });
    root.addEventListener("click", event => {
      const target = point(event.target);
      if (!target) return reset();
      target.focus({ preventScroll: true });
      focused = target;
      show();
    });
    root.addEventListener("keydown", event => { if (event.key === "Escape") reset(); });
    view?.addEventListener("blur", reset);
    view?.addEventListener("resize", reset);
    root.addEventListener("scroll", reset, true);
    return true;
  }
  function renderPerformance(model) {
    const formCards = model.formGroups.map(group => '<article class="dashboard-overview-card" data-overview-card="' + group.type + '"><header><h3>' +
      escape(formNames[group.type]) + '</h3></header>' + donut(group.counts, group.records.length, "Forms", group.type) + '<footer class="dashboard-performance-footer"><span>' + (group.records.length ? 'Current form status' : 'No forms submitted yet') + '</span><button type="button" class="dashboard-overview-link" data-medical-records-view="' + (group.type === "mape" ? "mape" : "approval") +
      '">View forms &rarr;</button></footer></article>').join("");
    const stockCards = [
      ["stock", "MEDICINE STOCK", "medicine", model.stockCounts, model.stock.length, "Medicine items"],
      ["supplies", "SUPPLY STOCK", "supplies", model.supplyCounts, model.supplyStock.length, "Supply items"],
    ].map(([key, title, section, counts, total, unit]) => '<article class="dashboard-overview-card" data-overview-card="' + key + '"><header><h3>' +
      title + '</h3></header>' + donut(counts.filter(row => row.status !== "unknown" || row.count), total, unit, key) + '<footer class="dashboard-performance-footer"><span>' + (total ? 'Current stock availability' : 'No inventory items yet') + '</span><button type="button" class="dashboard-overview-link" data-inventory-section="' + section + '">View inventory &rarr;</button></footer></article>').join("");
    return '<section class="dashboard-performance" data-dashboard-performance><div class="section-head"><div><h2>Clinic performance</h2><p class="dashboard-section-description">Current form status and inventory availability across all records.</p></div><time datetime="' +
      model.today + '">' + history.dayLabel(model.today) + '</time></div><div class="dashboard-performance-grid">' + formCards + stockCards + '</div></section>';
  }

  function renderInventory(model) {
    const cards = [["Medicine Inventory", "medicine", model.stock], ["Supply Inventory", "supplies", model.supplyStock]].map(([title, section, stock]) => {
      const rows = stock.map(row => '<div class="dashboard-stock-row" data-overview-' + (section === "medicine" ? "medicine" : "supply") + '="' + escape(row.recordKey || row.id || "") +
        '"><div><strong>' + escape(row.name || "—") + '</strong>' + (["expired", "expiring"].includes(row.warning) ? badge(row.warning) : "") +
        (section === "medicine" && row.generic ? '<small>' + escape(row.generic) + '</small>' : "") +
        '</div><div><strong>' + number(row.stock) + ' <small>' + escape(row.unit || "") + '</small></strong><small>Reorder ' + number(row.reorder) +
        '</small></div>' + badge(row.stockStatus) + '</div>').join("");
      return '<article class="dashboard-overview-card"><header><h3>' + title + '</h3><button type="button" class="dashboard-overview-link" data-inventory-section="' +
        section + '">View inventory</button></header><div class="dashboard-overview-list" tabindex="0" role="region" aria-label="' + title + ' stock levels">' +
        (rows || '<div class="dashboard-overview-empty" aria-label="No ' + (section === "medicine" ? "medicine" : "supply") + ' records">No items</div>') + '</div></article>';
    }).join("");
    return '<section class="dashboard-inventory-overview" data-dashboard-inventory><div class="section-head"><h2>Inventory overview</h2><span class="dashboard-overview-count">' +
      number(model.alerts.length + model.supplyAlerts.length) + ' alerts</span></div><div class="dashboard-inventory-grid">' + cards + '</div></section>';
  }

  function renderToday(model) {
    const sections = ["smape", "mape"].map(type => {
      const records = model.reviewed.filter(item => (item.record.examinationType === "mape" ? "mape" : "smape") === type);
      const rows = records.map(item => '<div class="dashboard-today-row"><div><strong>' + escape(item.patientName || "—") +
        '</strong><small>Reviewed ' + escape(new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" }).format(new Date(item.record.reviewedAt))) +
        '</small></div>' + badge(normalize(item.record.status)) + '</div>').join("");
      return '<article class="dashboard-overview-card"><header><h3>' + escape(formNames[type]) + '</h3><span class="dashboard-overview-count">' +
        records.length + '</span></header><div class="dashboard-overview-list" tabindex="0" role="region" aria-label="' + escape(formNames[type]) + ' reviews today">' +
        (rows || '<div class="dashboard-overview-empty" aria-label="No ' + escape(formNames[type]) + ' reviews today">No reviews today</div>') + '</div></article>';
    }).join("");
    return '<section class="dashboard-today-activity" data-dashboard-today><div class="section-head"><h2>Today\'s form reviews</h2><time datetime="' +
      model.today + '">' + history.dayLabel(model.today) + '</time></div><div class="dashboard-today-grid">' + sections + '</div></section>';
  }
  return { build, renderPerformance, renderInventory, renderToday, dateKey, quantity, queueStatus, installChartInteractions };
});
