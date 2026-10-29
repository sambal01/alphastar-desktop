(function (root) {
  "use strict";

  function createCollectionCache() {
    let owner = "";
    let entries = new Map();
    function selectOwner(nextOwner) {
      if (owner !== nextOwner) { owner = nextOwner; entries = new Map(); }
    }
    function invalidate(paths) {
      for (const path of paths || entries.keys()) {
        const entry = entries.get(path) || { revision: 0, loaded: false };
        entry.revision += 1;
        entry.dirty = true;
        entries.set(path, entry);
      }
    }
    async function read(path, loader, force = false) {
      const entry = entries.get(path) || { revision: 0, loaded: false, dirty: true };
      entries.set(path, entry);
      if (!force && entry.loaded && !entry.dirty) return structuredClone(entry.value);
      if (entry.pending) return structuredClone(await entry.pending);
      const revision = entry.revision;
      const currentEntries = entries;
      const pending = Promise.resolve().then(loader).then((value) => {
        if (entries === currentEntries && entry.revision === revision) {
          entry.value = structuredClone(value);
          entry.loaded = true;
          entry.dirty = false;
        }
        return value;
      });
      entry.pending = pending;
      try { return structuredClone(await pending); }
      finally { if (entry.pending === pending) entry.pending = null; }
    }
    return { selectOwner, invalidate, read, reset() { owner = ""; entries = new Map(); } };
  }

  function createEventParser(onEvent) {
    let buffer = "";
    return (chunk) => {
      buffer += chunk;
      if (buffer.length > 1_000_000) throw new Error("The live update connection sent too much data.");
      let match;
      while ((match = /\r?\n\r?\n/.exec(buffer))) {
        const packet = buffer.slice(0, match.index);
        buffer = buffer.slice(match.index + match[0].length);
        let event = "message";
        const data = [];
        for (const line of packet.split(/\r?\n/)) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
        }
        if (data.length) onEvent({ event, data: data.join("\n") });
      }
    };
  }

  function subscribe({ url, token, onChange, onError, fetcher = fetch, retryMs = 1000, idleMs = 70_000 }) {
    let stopped = false;
    let controller;
    let retryTimer;
    let watchdog;
    let failures = 0;
    async function connect() {
      if (stopped) return;
      controller = new AbortController();
      const connection = controller;
      let lastActivity = Date.now();
      let received = false;
      watchdog = setInterval(() => {
        if (Date.now() - lastActivity > idleMs) connection.abort();
      }, Math.min(10_000, idleMs));
      let reader;
      try {
        const response = await fetcher(url, { headers: { Accept: "text/event-stream", Authorization: `Bearer ${token}` }, signal: connection.signal, cache: "no-store" });
        if (!response.ok || !response.body) throw Object.assign(new Error("Live updates are reconnecting."), { status: response.status });
        const parse = createEventParser(({ event, data }) => {
          if (stopped) return;
          if (event === "change") {
            const value = JSON.parse(data);
            if (!Array.isArray(value.paths)) throw new Error("Invalid live update message.");
            failures = 0;
            received = true;
            onChange?.(value.paths);
          } else if (event === "error") {
            const value = JSON.parse(data);
            const error = new Error(value.error || "Live updates are reconnecting.");
            error.code = value.code;
            error.status = /UNAUTHENTICATED|EXPIRED/i.test(value.code || "") ? 401 : /FORBIDDEN|DISABLED/i.test(value.code || "") ? 403 : 503;
            throw error;
          }
        });
        reader = response.body.getReader();
        const decoder = new TextDecoder();
        while (!stopped) {
          const { done, value } = await reader.read();
          if (done) throw new Error("The live update connection closed.");
          lastActivity = Date.now();
          parse(decoder.decode(value, { stream: true }));
        }
      } catch (error) {
        if (!stopped) onError?.(error);
      } finally {
        clearInterval(watchdog);
        connection.abort();
        try { await reader?.cancel(); } catch { /* Connection already closed. */ }
        if (!stopped) {
          const delay = Math.min(30_000, retryMs * 2 ** Math.min(failures++, 5));
          retryTimer = setTimeout(connect, received ? Math.max(retryMs, delay) : delay);
        }
      }
    }
    void connect();
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      clearInterval(watchdog);
      controller?.abort();
    };
  }

  const api = { createCollectionCache, createEventParser, subscribe };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AlphaLiveSync = api;
})(typeof window === "object" ? window : globalThis);
