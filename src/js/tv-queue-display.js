(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AlphaTvQueueDisplay = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const CALLED_MS = 60000, PAGE_LIMIT = 15;
  const timestamp = value => {
    if (value === undefined || value === null || value === "") return null;
    const parsed = typeof value === "number" ? value : Date.parse(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  };
  function create({ read = () => null, write = () => {} } = {}) {
    let owner = null, saved = "", calls = new Map();
    function select(entries, identity, now = Date.now()) {
      if (!identity) return [];
      if (owner !== identity) {
        owner = identity; calls = new Map(); saved = "";
        try {
          const rows = JSON.parse(read(owner) || "[]");
          for (const row of Array.isArray(rows) ? rows : []) {
            if (Array.isArray(row) && typeof row[0] === "string" && Number.isFinite(row[1]) && row[1] >= 0 && (row[2] === null || Number.isFinite(row[2]))) calls.set(row[0], { start: Math.min(row[1], now), stamp: row[2] });
          }
        } catch (_) { /* Storage is an optional, tab-local display cache. */ }
      }
      const active = new Set(), visible = [];
      for (const row of entries) {
        const id = row.recordKey || row.id || row.queueNo;
        if (!id) continue;
        const key = JSON.stringify([String(id), String(row.appointmentServiceId || "")]);
        if (active.has(key)) continue;
        active.add(key);
        const stamp = timestamp(row.calledAt ?? row.called_at ?? row.lastCalledAt);
        let call = calls.get(key);
        if (!call || (stamp !== null && stamp !== call.stamp)) {
          call = { start: Math.min(stamp ?? timestamp(row.updatedAt) ?? now, now), stamp };
          calls.set(key, call);
        }
        if (now >= call.start && now - call.start < CALLED_MS) visible.push(row);
      }
      for (const key of calls.keys()) if (!active.has(key)) calls.delete(key);
      const serialized = JSON.stringify([...calls].map(([key, call]) => [key, call.start, call.stamp]));
      if (serialized !== saved) {
        saved = serialized;
        try { write(owner, serialized); } catch (_) { /* Expiry still works when storage is unavailable. */ }
      }
      return visible;
    }
    return { select };
  }
  function page(rows, tick, capacity = PAGE_LIMIT) {
    const size = Math.max(1, Math.min(PAGE_LIMIT, Math.floor(capacity) || 1)), pages = Math.max(1, Math.ceil(rows.length / size));
    const index = Math.floor(Math.max(0, tick)) % pages;
    return { rows: rows.slice(index * size, (index + 1) * size), pages, index, size, total: rows.length };
  }
  return { create, page, CALLED_MS, PAGE_LIMIT };
});
