(function () {
  "use strict";

  let owner = "", generation = 0, selected = "", previous = false;
  let options, timer, sessionFlight, inboxLoading = false, inboxError = "", lastInboxLoad = 0;
  let workspaceOpen = false, finishInboxProgress;
  let conversations = [], olderCursor = "", olderLoading = false, pageInitialized = false;
  let searches = { history: "" }, unreadPending = false, renderedTitle = "";
  const pageTitle = () => previous ? "Chats history" : "Current chats";
  const systemLabel = "Alphastar Support (System Message)";
  const chats = new Map();
  const unreadIndex = new Map(), readShadow = new Map(), unreadVersions = new Map();
  const historySeen = new Map(), historyKnown = new Map();
  const historySeenKey = () => `alphastar.human-chat.history-seen.v1:${owner}`;
  const hasNewHistory = () => [...historyKnown].some(([id, row]) => row.version && historySeen.get(id) !== row.version);
  const historyDot = () => `<span class="human-chat-nav-dot" data-human-history-new ${hasNewHistory() ? "" : "hidden"} role="img" aria-label="New chats in history"></span>`;
  const historyToggle = () => `<svg class="human-chat-view-icon" data-human-view-icon="${previous ? "current" : "history"}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${previous ? '<path d="M21 11a8 8 0 0 1-8 8H7l-4 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z"/><path d="M7 9h10M7 13h6"/>' : '<path d="M3 11a9 9 0 1 1 2.6 7M3 4v7h7M12 7v5l3 2"/>'}</svg><span>${previous ? "Current chats" : "Chats history"}</span>${previous ? "" : historyDot()}`;
  function restoreHistorySeen() {
    try {
      const saved = localStorage.getItem(historySeenKey()) || "[]";
      if (saved.length > 200000) return;
      const rows = JSON.parse(saved);
      if (!Array.isArray(rows) || rows.length > 2000) return;
      for (const row of rows) if (Array.isArray(row) && typeof row[0] === "string" && typeof row[1] === "string" && /^[a-f0-9]{64}$/.test(row[0]) && /^\d{1,16}:\d{1,16}$/.test(row[1])) historySeen.set(row[0], row[1]);
    } catch { /* A blocked/corrupt preference must not prevent opening chat. */ }
  }
  function rememberHistory(row) {
    if (row.provider !== "alphastar" || !/^[a-f0-9]{64}$/.test(row.id)) return;
    const known = historyKnown.get(row.id), cycle = Number.isSafeInteger(row.cycle) && row.cycle > 0 ? row.cycle : 1;
    const updated = Date.parse(row.updatedAt) || 0;
    if (known && (cycle < known.cycle || cycle === known.cycle && updated < known.updated)) return;
    const ended = Date.parse(row.endedAt);
    const saved = historySeen.get(row.id) || "";
    const stable = (known?.cycle === cycle && known.version) || (saved.startsWith(`${cycle}:`) ? saved : "");
    const endedStamp = Number.isFinite(ended) && ended >= 0 ? ended : stable ? Number(stable.split(":")[1]) : Math.max(0, updated);
    const version = row.status === "ended" ? `${cycle}:${endedStamp}` : "";
    historyKnown.set(row.id, { cycle, updated, version });
  }
  function acknowledgeHistory() {
    if (!active() || !previous || document.hidden) return;
    let changed = false;
    for (const [id, row] of historyKnown) if (row.version && historySeen.get(id) !== row.version) {
      historySeen.delete(id); historySeen.set(id, row.version); changed = true;
    }
    if (!changed) return;
    while (historySeen.size > 2000) historySeen.delete(historySeen.keys().next().value);
    // Device-local view preference only: opaque IDs and cycle/end timestamps.
    try { localStorage.setItem(historySeenKey(), JSON.stringify([...historySeen])); } catch { /* Keep the in-memory acknowledgement if storage is unavailable. */ }
  }
  let unreadLoading = false, lastUnreadLoad = 0, unreadRevision = 0;
  const authorized = () => Boolean(owner && options?.currentOwner() === owner && (options.isAuthorized?.() ?? true));
  const observedSequence = id => Math.max(readShadow.get(id) || 0, chats.get(id)?.readSequence || 0);
  const hasUnread = history => [...unreadIndex.values()].some(row => (history === undefined || row.history === history) && row.sequence > observedSequence(row.id));
  const unreadDot = (target = "all") => `<span class="human-chat-nav-dot" data-human-nav-unread="${target}" ${hasUnread(target === "all" ? undefined : target === "history") ? "" : "hidden"} aria-label="Unread patient messages"></span>`;
  function syncUnread() {
    for (const node of document.querySelectorAll?.("[data-human-nav-unread]") || []) node.hidden = !hasUnread(node.dataset.humanNavUnread === "all" ? undefined : node.dataset.humanNavUnread === "history");
    for (const node of document.querySelectorAll?.("[data-human-history-new]") || []) node.hidden = !hasNewHistory();
  }
  function rememberUnread(row) {
    if (row.provider !== "alphastar") return;
    unreadVersions.set(row.id, ++unreadRevision);
    if (row.unread && (row.visitorSequence || 1) >= (unreadIndex.get(row.id)?.sequence || 0)) unreadIndex.set(row.id, { id: row.id, sequence: row.visitorSequence || 1, history: row.status === "ended" });
    else if ((unreadIndex.get(row.id)?.sequence || 0) <= (row.visitorSequence || 0)) unreadIndex.delete(row.id);
  }
  async function loadUnread(force = false) {
    if (!authorized() || unreadLoading || !AlphaFirebase.humanChatUnread || !force && Date.now() - lastUnreadLoad < 1800) return;
    const epoch = generation, account = owner, revision = unreadRevision; unreadLoading = true;
    unreadPending = false;
    try {
      const auth = await token(epoch, account, false);
      const result = await AlphaFirebase.humanChatUnread(auth).catch(async cause => {
        if (![400, 404, 501].includes(cause.status) || !AlphaFirebase.humanChats) throw cause;
        // Older local backends can still provide the authorized inbox. Never
        // fall back after an authorization failure or mark unopened chats read.
        const inbox = await AlphaFirebase.humanChats(auth);
        const native = (inbox.conversations || []).filter(row => row.provider === "alphastar");
        return { partial: true, read: native.filter(row => !row.unread).map(row => ({ id: row.id, sequence: row.visitorSequence || 0 })), unread: native.filter(row => row.unread).map(row => ({ id: row.id, sequence: row.visitorSequence || 1, history: row.status === "ended" })) };
      });
      if (!sameSession(epoch, account) || !authorized()) return;
      const incoming = new Map((result.unread || []).map(row => [row.id, row]));
      for (const id of unreadIndex.keys()) if (!result.partial && !incoming.has(id) && (unreadVersions.get(id) || 0) <= revision) unreadIndex.delete(id);
      for (const row of result.read || []) if ((unreadVersions.get(row.id) || 0) <= revision && (unreadIndex.get(row.id)?.sequence || 0) <= row.sequence) unreadIndex.delete(row.id);
      for (const row of incoming.values()) if ((unreadVersions.get(row.id) || 0) <= revision) unreadIndex.set(row.id, row);
      lastUnreadLoad = Date.now(); syncUnread();
    } catch { /* Keep the last known indicator while offline. */ }
    finally { if (sameSession(epoch, account)) { unreadLoading = false; if (unreadPending && !document.hidden) void loadUnread(true); } }
  }
  function onLiveChange(paths = []) {
    if (!authorized() || paths.length && !paths.some(path => ["humanChats", "notifications"].includes(path))) return;
    unreadPending = true;
    if (document.hidden) return;
    void loadUnread(true);
    if (active()) refresh({ force: true });
  }
  function acknowledge(chat, sequence) {
    readShadow.set(chat.data.id, Math.max(observedSequence(chat.data.id), sequence || 0));
    unreadVersions.set(chat.data.id, ++unreadRevision); syncUnread();
  }
  const esc = value => String(value || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const time = value => Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString("en-PH", { timeZone: "Asia/Manila", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  const firstName = value => ["Alphastar Staff", "Support assistant", "Clinic staff"].includes(value) ? value : String(value || "Visitor").trim().split(/\s+/u)[0];
  const initials = value => String(value || "?").trim().split(/\s+/u).filter(Boolean).map((part, index, all) => index === 0 || index === all.length - 1 ? Array.from(part)[0] : "").join("").toLocaleUpperCase().slice(0, 4);
  const relative = value => { const minutes = Math.floor(Math.max(0, Date.now() - Date.parse(value)) / 60000); if (!Number.isFinite(minutes)) return ""; const [count, unit] = minutes >= 1440 ? [Math.floor(minutes / 1440), "day"] : minutes >= 60 ? [Math.floor(minutes / 60), "hour"] : [minutes, "minute"]; return count ? `${count} ${unit}${count === 1 ? "" : "s"} ago` : "Just now"; };
  const avatar = (kind, letters) => kind === "clinic" ? '<span class="human-chat-avatar"><img src="assets/alphastarlogo.png" alt="" /></span>' : `<span class="human-chat-avatar" aria-hidden="true">${esc(letters || "?")}</span>`;
  const sameSession = (epoch, account) => generation === epoch && owner === account && options?.currentOwner() === account;
  const active = () => Boolean(owner && options?.isCurrent() && options.owner === owner && options.currentOwner() === owner);
  const merge = (oldRows, newRows) => [...new Map([...oldRows, ...newRows].map(row => [row.id, row])).values()].sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
  const staffLabel = row => firstName(typeof row.name === "string" && row.name.trim() || "Clinic staff") + (row.staffRole === "admin" ? " · Admin" : row.staffRole === "staff" ? " · Staff" : "");
  function reportTyping(chat, isTyping) {
    if (chat && chat.typingCycle !== chat.data.cycle) { chat.typingOn = false; chat.lastTyping = 0; chat.typingCycle = chat.data.cycle; }
    if (!chat || !options?.token() || !AlphaFirebase.humanChatTyping || !chat.data.canReply || chat.data.status !== "connected") return;
    if (isTyping && chat.typingOn && Date.now() - chat.lastTyping < 2000 || !isTyping && !chat.typingOn) return;
    chat.typingOn = isTyping; chat.lastTyping = Date.now();
    chat.typingId ||= crypto.randomUUID(); chat.typingSequence = (chat.typingSequence || 0) + 1;
    void AlphaFirebase.humanChatTyping(options.token(), chat.data.id, { cycle: chat.data.cycle, isTyping, clientId: chat.typingId, sequence: chat.typingSequence }).catch(() => {});
  }
  function stopTyping() { reportTyping(chats.get(selected), false); }
  function refreshTyping() {
    const chat = chats.get(selected);
    reportTyping(chat, Boolean(active() && !document.hidden && !chat?.sending && !chat?.endConfirm && chat?.draft.trim()));
  }
  function changedDraft(chat) {
    reportTyping(chat, Boolean(!document.hidden && !chat.sending && chat.draft.trim()));
  }
  function typingMarkup(chat) {
    const visible = chat?.data.provider === "alphastar" && ["waiting", "connected"].includes(chat.data.status) && chat.data.typing?.visitor?.expiresAt > Date.now();
    return visible ? `${avatar("initials", chat.data.visitorInitials || initials(chat.data.visitorName))}<div class="human-chat-typing-content"><span class="human-chat-typing-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(firstName(chat.data.visitorName))} is typing…</span></div>` : "";
  }

  function entry(id) {
    if (!chats.has(id)) {
      const summary = conversations.find(row => row.id === id);
      chats.set(id, { data: { ...summary, id, messages: [] }, loaded: false, loading: false, paging: false, sending: false, draft: "", error: "", sendError: "", pending: null, lastLoad: 0, identity: "", action: false, readSequence: 0, endConfirm: false });
    }
    return chats.get(id);
  }

  function listMarkup() {
    const query = previous ? searches.history.trim().toLocaleLowerCase() : "";
    const visible = conversations.filter(row => previous ? row.provider !== "alphastar" || row.status === "ended" : row.provider === "alphastar" && ["waiting", "connected"].includes(row.status)).filter(row => !query || [row.visitorName, row.visitorEmail, row.source].join(" ").toLocaleLowerCase().includes(query));
    const list = visible.map(row => `<button class="human-chat-item ${selected === row.id ? "is-selected" : ""}" data-human-open="${esc(row.id)}" aria-pressed="${selected === row.id}">${avatar("initials", row.visitorInitials || initials(row.visitorName))}<strong>${esc(firstName(row.visitorName))}</strong><i class="human-chat-unread" data-unread="${Boolean(row.unread && (row.visitorSequence || 1) > (readShadow.get(row.id) || 0))}" aria-hidden="true"></i><span class="human-chat-item-email">${esc(row.visitorEmail || "Email not provided")}</span><small title="${esc(time(row.updatedAt))}">${esc(row.source === "mobile" ? "Mobile" : "Website")} · ${esc(row.status === "waiting" ? "Waiting" : row.status === "connected" ? "Connected" : "Ended")} · ${esc(relative(row.updatedAt))}</small></button>`).join("") || `<div class="human-chat-empty-state" role="status" ${inboxLoading ? "data-desktop-spinner" : ""} ${previous && !inboxLoading && !query ? "hidden" : ""}>${inboxLoading ? "Connecting…" : query ? "No matching chats" : previous ? "No chats in history" : "No current chats"}</div>`;
    return list + (previous && olderCursor ? `<button class="btn btn-secondary" data-human-older aria-busy="${olderLoading}" ${olderLoading ? "disabled" : ""}>${olderLoading ? "Loading…" : "Load more"}</button>` : "");
  }

  function headerMarkup(chat) {
    const readonly = chat.data.provider !== "alphastar" || chat.data.status === "ended", feedback = chat.data.feedback;
    const hasFeedback = feedback && (["up", "down"].includes(feedback.rating) || typeof feedback.comment === "string" && feedback.comment.trim());
    const feedbackLabel = feedback?.rating === "up" ? "👍 Helpful" : feedback?.rating === "down" ? "👎 Not helpful" : "Patient feedback";
    return `<div class="human-chat-person">${avatar("initials", chat.data.visitorInitials || initials(chat.data.visitorName))}<div><h2>${esc(firstName(chat.data.visitorName))}</h2><p>${esc(chat.data.visitorEmail || "Email not provided")}</p><small>${readonly ? "Chats history · read-only" : chat.data.status === "connected" ? "Connected · " + esc(firstName(chat.data.connectedName || "Support assistant")) : "Waiting for support"}</small></div></div><div class="human-chat-header-actions">${endMarkup(chat)}</div>${hasFeedback ? `<div class="human-chat-feedback"><strong>${feedbackLabel}</strong>${feedback.comment ? `<p>${esc(feedback.comment)}</p>` : ""}</div>` : ""}`;
  }

  function messagesMarkup(chat) {
    const earlier = chat.data.before ? `<button class="btn btn-secondary" data-human-earlier aria-busy="${chat.paging}" ${chat.paging ? "disabled" : ""}>${chat.paging ? "Connecting…" : "Earlier messages"}</button>` : "";
    const messages = chat.data.messages.map(row => `<div class="human-chat-message ${row.sender === "staff" ? "is-staff" : row.sender === "system" ? "is-system" : ""}" data-human-message="${esc(row.id)}">${row.sender === "system" ? avatar("initials", "S") : avatar(row.avatar || (row.sender === "staff" && ["Support assistant", "Alphastar Staff", "Clinic staff"].includes(row.name || "Clinic staff") ? "clinic" : "initials"), row.initials || initials(row.sender === "visitor" ? row.name || chat.data.visitorName : row.name))}<div class="human-chat-message-body"><strong>${esc(row.sender === "staff" ? staffLabel(row) : row.sender === "system" ? systemLabel : firstName(row.name || chat.data.visitorName))}</strong><div class="human-chat-message-bubble"><p>${esc(row.text)}</p><time data-human-time="${esc(row.time)}" datetime="${esc(row.time)}" title="${esc(time(row.time))}" aria-label="${esc(time(row.time))}">${esc(relative(row.time))}</time></div></div></div>`).join("");
    return earlier + (messages || `<div class="empty" role="status" ${chat.loading && !chat.loaded ? "data-desktop-spinner" : ""}>${chat.loaded ? "No messages yet" : chat.error ? "Messages unavailable" : "Connecting…"}</div>`);
  }

  function composerMarkup(chat) {
    if (chat.data.provider !== "alphastar" || chat.data.status === "ended") return "";
    if (!chat.loaded && !chat.data.canReply && !chat.data.canConnect) return '<div class="empty" role="status">Connecting…</div>';
    if (chat.data.supportHours?.open === false) return `<div class="empty" role="status">${esc(chat.data.supportHours.message)}</div>`;
    if (chat.data.canConnect) return `<div class="human-chat-connect"><div class="human-chat-identity">${identityMarkup(chat)}</div><button class="btn" data-human-connect ${!chat.identity || chat.action ? "disabled" : ""} aria-busy="${chat.action}">${chat.action ? "Connecting…" : "Connect to me"}</button></div>`;
    if (!chat.data.canReply) return `<div class="empty">Connected to ${esc(chat.data.connectedName || "another assistant")}</div>`;
    const suggestion = suggestionMarkup(chat);
    return `<div class="human-chat-identity">${identityMarkup(chat)}</div><div class="human-chat-suggestion" ${suggestion ? "" : "hidden"}>${suggestion}</div><form class="human-chat-composer" data-human-chat-id="${esc(chat.data.id)}"><textarea aria-label="${chat.data.source === "mobile" ? "Message to patient" : "Message to visitor"}" placeholder="Type a message…" maxlength="2000" rows="2">${esc(chat.draft)}</textarea><button type="submit" class="btn" aria-busy="${chat.sending}" ${chat.sending || !chat.draft.trim() ? "disabled" : ""}>${chat.sending ? "Sending…" : "Send"}</button></form>`;
  }
  function identityMarkup(chat) {
    if (chat.data.canReply) return `<div class="human-chat-connection">${avatar(chat.data.connectedAvatar || "clinic", chat.data.connectedInitials)}<span>Connected as <strong>${esc(firstName(chat.data.connectedName || "Support assistant"))}</strong></span></div>`;
    return `<label class="human-chat-identity-select"><span>Connect to this chat</span><select data-human-identity aria-label="Connect to this chat" ${chat.action ? "disabled" : ""}><option value="" ${!chat.identity ? "selected" : ""}>Choose display name</option><option value="account" ${chat.identity === "account" ? "selected" : ""}>Your account name</option><option value="clinic" ${chat.identity === "clinic" ? "selected" : ""}>Anonymous AlphaStar name</option></select></label>`;
  }
  function endMarkup(chat) {
    if (!chat.data.canEnd) return "";
    return `<button class="btn btn-secondary btn-sm" data-human-end aria-expanded="${Boolean(chat.endConfirm)}" ${chat.action ? "disabled" : ""}>End conversation</button>${chat.endConfirm ? `<div class="human-chat-end-confirmation" role="alertdialog" aria-label="End this conversation?"><strong>End this conversation?</strong><div><button class="btn btn-secondary" data-human-end-back ${chat.action ? "disabled" : ""}>Keep chatting</button><button class="btn" data-human-end-confirm aria-busy="${chat.action}" ${chat.action ? "disabled" : ""}>${chat.action ? "Ending…" : "End conversation"}</button></div></div>` : ""}`;
  }

  function suggestedReply(chat) {
    return chat.loaded && !chat.error && chat.data.provider === "alphastar" && chat.data.canReply ? window.AlphaHumanSmartReplies?.generate(chat.data) : null;
  }

  function suggestionMarkup(chat) {
    const reply = suggestedReply(chat);
    if (!reply) return "";
    return `<div class="human-chat-suggestion-header"><strong>Suggested reply</strong><button type="button" class="btn btn-secondary btn-sm" data-human-smart-reply="${esc(reply.sourceId)}" data-human-chat-id="${esc(chat.data.id)}" ${chat.sending ? "disabled" : ""}>${chat.draft.trim() ? "Add to reply" : "Use reply"}</button></div><p tabindex="0" aria-label="Suggested reply draft">${esc(reply.text)}</p>`;
  }

  function detailMarkup(chat) {
    if (!chat) return '<div class="human-chat-empty-state" role="status">Select a conversation</div>';
    return `<header>${headerMarkup(chat)}</header><div class="human-chat-messages" role="log" aria-live="polite" aria-relevant="additions text" aria-label="Saved messages">${messagesMarkup(chat)}</div><div class="human-chat-typing" role="status" aria-live="polite">${typingMarkup(chat)}</div><div class="human-chat-reply" data-mode="${esc(composerMode(chat))}">${composerMarkup(chat)}</div>`;
  }
  const composerMode = chat => `${chat.data.provider}:${chat.data.status}:${Boolean(chat.data.canReply)}:${Boolean(chat.data.canConnect)}`;

  const historySearchMarkup = () => `<label class="human-chat-search"><span class="sr-only">Search chat history by name or email</span><input type="search" data-human-search aria-label="Search chat history by name or email" placeholder="Search name or email" maxlength="150" value="${esc(searches.history)}" /></label>`;

  function markup() {
    const chat = selected ? entry(selected) : null, error = chat?.sendError || chat?.error || inboxError;
    return `<section class="human-chat-workspace" aria-label="Chat Support"><header class="human-chat-toolbar"><button type="button" class="btn human-chat-view-toggle" data-human-previous>${historyToggle()}</button></header><p class="human-chat-error" role="alert" ${error ? "" : "hidden"}>${esc(error)}</p><div class="human-chat-columns"><aside class="human-chat-list" aria-label="Conversations"><div class="human-chat-list-search" ${previous ? "" : "hidden"}>${previous ? historySearchMarkup() : ""}</div><div class="human-chat-list-items">${listMarkup()}</div></aside><article class="human-chat-detail" data-human-detail="${esc(selected)}" aria-label="Conversation details">${detailMarkup(chat)}</article></div></section>`;
  }

  function reconcile(container, html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    const key = node => node.dataset.humanOpen || node.dataset.humanMessage || (node.hasAttribute("data-human-earlier") ? "earlier" : "empty");
    const existing = new Map([...container.children].map(node => [key(node), node]));
    const keep = new Set();
    let cursor = container.firstElementChild;
    for (const next of [...template.content.children]) {
      const old = existing.get(key(next));
      if (old?.dataset.humanOpen) {
        old.className = next.className;
        old.setAttribute("aria-pressed", next.getAttribute("aria-pressed"));
        const oldDot = old.querySelector(".human-chat-unread"), nextDot = next.querySelector(".human-chat-unread");
        if (oldDot && nextDot) oldDot.dataset.unread = nextDot.dataset.unread;
        for (const selector of [".human-chat-avatar", "strong", ".human-chat-item-email", "small"]) {
          const child = old.querySelector(selector), replacement = next.querySelector(selector);
          if (child && replacement && child.outerHTML !== replacement.outerHTML) child.replaceWith(replacement);
        }
      }
      const node = old && (old.dataset.humanOpen || old.dataset.humanMessage || old.outerHTML === next.outerHTML) ? old : next;
      if (node === old && old.dataset.humanMessage) { const timestamp = old.querySelector("time"), nextTime = next.querySelector("time"); if (timestamp && nextTime && timestamp.textContent !== nextTime.textContent) timestamp.textContent = nextTime.textContent; }
      if (node !== cursor) container.insertBefore(node, cursor);
      keep.add(node);
      cursor = node.nextElementSibling;
    }
    for (const node of [...container.children]) if (!keep.has(node)) node.remove();
  }

  function syncComposer(detail, chat) {
    const wrapper = detail.querySelector(".human-chat-reply");
    if (!wrapper) return;
    const mode = composerMode(chat);
    if (wrapper.dataset.mode !== mode) { wrapper.innerHTML = composerMarkup(chat); wrapper.dataset.mode = mode; }
    const identity = wrapper.querySelector("select[data-human-identity]");
    if (identity) { if (identity.value !== chat.identity) identity.value = chat.identity; identity.disabled = chat.action; }
    const connect = wrapper.querySelector("[data-human-connect]");
    if (connect) { connect.disabled = !chat.identity || chat.action; connect.setAttribute("aria-busy", String(chat.action)); connect.textContent = chat.action ? "Connecting…" : "Connect to me"; }
    if (!chat.data.canReply || chat.data.status !== "connected") return;
    const suggestion = wrapper.querySelector(".human-chat-suggestion"), html = suggestionMarkup(chat);
    suggestion.hidden = !html;
    if (suggestion.innerHTML !== html) suggestion.innerHTML = html;
    const input = wrapper.querySelector("textarea"), button = wrapper.querySelector('button[type="submit"]');
    if (input.value !== chat.draft) input.value = chat.draft;
    button.disabled = chat.sending || !chat.draft.trim();
    button.setAttribute("aria-busy", String(chat.sending));
    const label = chat.sending ? "Sending…" : "Send";
    if (button.textContent !== label) button.textContent = label;
  }

  function paint({ focus = false, prepend = false, bottom = false } = {}) {
    if (!active()) return;
    acknowledgeHistory();
    const title = pageTitle();
    if (options.onViewChange && renderedTitle !== title) { renderedTitle = title; options.onViewChange(title); }
    const root = document.querySelector(".human-chat-workspace");
    if (!root) return;
    const chat = selected ? entry(selected) : null;
    const historyButton = root.querySelector("[data-human-previous]");
    const historyLabel = historyToggle();
    if (historyButton.innerHTML !== historyLabel) historyButton.innerHTML = historyLabel;
    const searchBox = root.querySelector(".human-chat-list-search");
    searchBox.hidden = !previous;
    if (previous) {
      if (!searchBox.querySelector("[data-human-search]")) searchBox.innerHTML = historySearchMarkup();
      const search = searchBox.querySelector("[data-human-search]");
      if (search.value !== searches.history) search.value = searches.history;
    } else if (searchBox.firstChild) searchBox.replaceChildren();
    syncUnread();
    const error = root.querySelector(".human-chat-error"), message = chat?.sendError || chat?.error || inboxError;
    error.hidden = !message;
    if (error.textContent !== message) error.textContent = message;
    const list = root.querySelector(".human-chat-list-items"), listTop = list.scrollTop;
    reconcile(list, listMarkup());
    list.scrollTop = listTop;
    const detail = root.querySelector(".human-chat-detail"), switched = detail.dataset.humanDetail !== selected;
    if (switched) {
      detail.dataset.humanDetail = selected;
      detail.innerHTML = detailMarkup(chat);
    } else if (chat) {
      const header = detail.querySelector("header"), html = headerMarkup(chat);
      if (header.innerHTML !== html) header.innerHTML = html;
      const log = detail.querySelector(".human-chat-messages"), top = log.scrollTop, height = log.scrollHeight;
      const atBottom = height - top - log.clientHeight < 80;
      reconcile(log, messagesMarkup(chat));
      const indicator = detail.querySelector(".human-chat-typing"), indicatorHTML = typingMarkup(chat);
      if (indicator && indicator.innerHTML !== indicatorHTML) indicator.innerHTML = indicatorHTML;
      syncComposer(detail, chat);
      log.scrollTop = bottom ? log.scrollHeight : prepend ? top + log.scrollHeight - height : atBottom ? log.scrollHeight : top;
    }
    if (switched) {
      const log = detail.querySelector(".human-chat-messages");
      if (log) log.scrollTop = log.scrollHeight;
    }
    if (focus) detail.querySelector("textarea")?.focus({ preventScroll: true });
  }

  async function token(epoch, account, viewOnly = true) {
    const currentOptions = options;
    if (!sessionFlight) sessionFlight = Promise.resolve().then(() => currentOptions.ensureSession?.());
    const flight = sessionFlight;
    let allowed;
    try { allowed = await flight; } finally { if (sessionFlight === flight) sessionFlight = null; }
    if (allowed === false || !sameSession(epoch, account) || !authorized() || viewOnly && !active()) throw Error("Session unavailable");
    const value = currentOptions.token();
    if (!value) throw Error("Session unavailable");
    return value;
  }

  function clearInboxProgress() {
    finishInboxProgress?.();
    finishInboxProgress = null;
  }

  async function loadInbox({ force = false, showProgress = false } = {}) {
    if (!active() || !force && Date.now() - lastInboxLoad < 1500) return;
    if (showProgress && !finishInboxProgress) {
      finishInboxProgress = window.AlphaDesktopLoading?.beginWorkspaceLoad(options.workspaceGeneration);
    }
    if (inboxLoading) return;
    const account = owner, epoch = generation;
    inboxLoading = true;
    try {
      paint();
      const auth = await token(epoch, account);
      const result = await AlphaFirebase.humanChats(auth);
      if (!sameSession(epoch, account) || !active()) return;
      for (const row of result.conversations || []) rememberUnread(row);
      syncUnread();
      conversations = [...new Map([...conversations, ...(result.conversations || [])].map(row => [row.id, row])).values()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).map(row => {
        const cachedChat = chats.get(row.id), cached = cachedChat?.data;
        if (cachedChat && row.visitorSequence > 0 && cachedChat.readSequence >= row.visitorSequence) row = { ...row, unread: false };
        if (!cached || !(cached.updatedAt > row.updatedAt)) return row;
        const { messages, before, ...metadata } = cached;
        return { ...row, ...metadata };
      });
      for (const row of conversations) rememberHistory(row);
      if (!pageInitialized) { olderCursor = result.before || ""; pageInitialized = true; }
      inboxError = "";
      lastInboxLoad = Date.now();
      for (const summary of conversations) {
        const chat = chats.get(summary.id);
        if (chat) {
          const { messages, before, ...metadata } = summary;
          if (chat.data.cycle && summary.cycle !== chat.data.cycle) { chat.draft = ""; chat.pending = null; chat.identity = ""; chat.endConfirm = false; }
          chat.data = { ...chat.data, ...metadata };
        }
      }
    } catch {
      if (sameSession(epoch, account) && active()) inboxError = "Unable to connect. Reconnecting…";
    } finally {
      if (sameSession(epoch, account)) {
        clearInboxProgress();
        inboxLoading = false;
        paint();
      }
    }
  }

  async function loadOlderChats() {
    if (!active() || olderLoading || !olderCursor) return;
    const epoch = generation, account = owner, cursor = olderCursor;
    olderLoading = true; paint();
    const finishLoading = window.AlphaDesktopLoading?.beginWorkspaceLoad(options.workspaceGeneration);
    try {
      const auth = await token(epoch, account), result = await AlphaFirebase.humanChats(auth, cursor);
      if (!sameSession(epoch, account)) return;
      for (const row of result.conversations || []) rememberUnread(row);
      syncUnread();
      conversations = [...new Map([...(result.conversations || []), ...conversations].map(row => [row.id, row])).values()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
      for (const row of conversations) rememberHistory(row);
      olderCursor = result.before || ""; inboxError = "";
    } catch { if (sameSession(epoch, account)) inboxError = "Unable to load older chats. Please retry."; }
    finally {
      finishLoading?.();
      if (sameSession(epoch, account)) { olderLoading = false; paint(); }
    }
  }

  async function loadConversation(id, { force = false, before = "" } = {}) {
    if (!id || !active()) return;
    const chat = entry(id), paging = Boolean(before);
    if (paging ? chat.paging : chat.loading || !force && Date.now() - chat.lastLoad < 1500) return;
    const account = owner, epoch = generation;
    chat[paging ? "paging" : "loading"] = true;
    paint();
    const finishLoading = paging || !chat.loaded ? window.AlphaDesktopLoading?.beginWorkspaceLoad(options.workspaceGeneration) : null;
    try {
      const auth = await token(epoch, account);
      const result = await AlphaFirebase.humanChat(auth, id, before);
      if (!sameSession(epoch, account) || !active()) return;
      const row = result.conversation;
      if (!row || row.id !== id) throw Error("Invalid conversation");
      const cursor = paging || !chat.loaded ? row.before : chat.data.before;
      const metadata = chat.data.updatedAt > row.updatedAt ? chat.data : row;
      if (chat.data.cycle && metadata.cycle !== chat.data.cycle) { chat.draft = ""; chat.pending = null; chat.identity = ""; chat.endConfirm = false; }
      chat.data = { ...metadata, id, messages: merge(chat.data.messages, row.messages || []), before: cursor || "" };
      rememberHistory(chat.data);
      chat.loaded = true;
      chat.error = "";
      chat.lastLoad = Date.now();
      rememberUnread(row);
      const visibleRead = id === selected && !document.hidden && (chat.explicitRead || document.hasFocus?.() !== false);
      if (visibleRead) acknowledge(chat, row.visitorSequence);
      paint({ prepend: paging && id === selected });
      if (visibleRead && row.provider === "alphastar" && row.visitorSequence > chat.readSequence) {
        const sequence = row.visitorSequence;
        try {
          await AlphaFirebase.humanChatRead(auth, id, sequence);
          if (!sameSession(epoch, account)) return;
          chat.readSequence = Math.max(chat.readSequence, sequence);
          acknowledge(chat, sequence);
          if ((chat.data.visitorSequence || 0) <= sequence) chat.data.unread = false;
          const summary = conversations.find(item => item.id === id);
          if (summary && (summary.visitorSequence || 0) <= sequence) summary.unread = false;
        } catch { if (sameSession(epoch, account)) { readShadow.set(id, chat.readSequence); syncUnread(); } }
      }
      if (visibleRead) chat.explicitRead = false;
      if (id === selected) previous = chat.data.status === "ended" || chat.data.provider !== "alphastar";
    } catch {
      if (sameSession(epoch, account) && active()) {
        chat.error = "Unable to load messages. Reconnecting…";
        if (!paging) { readShadow.set(id, chat.readSequence); syncUnread(); }
      }
    } finally {
      finishLoading?.();
      if (sameSession(epoch, account)) {
        chat[paging ? "paging" : "loading"] = false;
        paint({ prepend: paging && id === selected });
      }
    }
  }

  function refresh({ force = false, showProgress = false } = {}) {
    void loadInbox({ force, showProgress });
    void loadConversation(selected, { force });
  }

  async function send() {
    if (!active() || !selected) return;
    const chat = entry(selected), text = chat.draft.trim();
    if (chat.sending || !text || chat.data.provider !== "alphastar" || !chat.data.canReply || chat.data.status !== "connected") return;
    if (text.length > 2000) { chat.sendError = "Use up to 2,000 characters."; paint(); return; }
    const account = owner, epoch = generation, id = selected, originalDraft = chat.draft;
    const attempt = chat.pending?.text === text ? chat.pending : { text, id: crypto.randomUUID() };
    chat.pending = attempt;
    stopTyping();
    chat.sending = true;
    chat.sendError = "";
    paint();
    let confirmed = false;
    const finishLoading = window.AlphaDesktopLoading?.beginWorkspaceLoad(options.workspaceGeneration);
    try {
      const auth = await token(epoch, account);
      const result = await AlphaFirebase.humanChatSend(auth, id, text, attempt.id, chat.data.cycle);
      if (!sameSession(epoch, account) || !active()) return;
      if (!result.message?.id) throw Error("Message not confirmed");
      chat.data.messages = merge(chat.data.messages, [result.message]);
      if (chat.draft === originalDraft) chat.draft = "";
      chat.pending = null;
      confirmed = true;
    } catch {
      if (sameSession(epoch, account) && active()) chat.sendError = "Message not confirmed. Click Send to retry.";
    } finally {
      finishLoading?.();
      if (sameSession(epoch, account)) { chat.sending = false; paint({ bottom: confirmed && id === selected }); }
    }
  }

  async function lifecycleAction(kind) {
    if (!active() || !selected) return;
    const id = selected, chat = entry(id), account = owner, epoch = generation;
    if (chat.action || kind === "connect" && (!chat.identity || !chat.data.canConnect)) return;
    if (kind === "end") stopTyping();
    chat.action = true; chat.sendError = ""; paint();
    const finishLoading = window.AlphaDesktopLoading?.beginWorkspaceLoad(options.workspaceGeneration);
    try {
      const auth = await token(epoch, account);
      const result = kind === "connect" ? await AlphaFirebase.humanChatConnect(auth, id, chat.data.cycle, chat.identity) : await AlphaFirebase.humanChatEnd(auth, id, chat.data.cycle);
      if (!sameSession(epoch, account)) return;
      chat.data = { ...result.conversation, messages: merge(chat.data.messages, result.conversation.messages || []) };
      rememberHistory(chat.data);
      chat.loaded = true; chat.endConfirm = false;
      if (id === selected) previous = chat.data.status === "ended";
      void loadInbox({ force: true });
    } catch { if (sameSession(epoch, account)) { chat.sendError = "This chat changed or could not connect. Reconnecting…"; void loadConversation(id, { force: true }); } }
    finally {
      finishLoading?.();
      if (sameSession(epoch, account)) { chat.action = false; paint({ focus: kind === "connect" && id === selected && chat.data.canReply }); }
    }
  }

  function select(id, focus = false) {
    if (id !== selected) stopTyping();
    selected = id;
    if (id) {
      const chat = entry(id);
      chat.explicitRead = true;
      chat.endConfirm = false;
      acknowledge(chat, chat.data.visitorSequence);
      previous = Boolean(chat.data.status === "ended" || chat.data.provider && chat.data.provider !== "alphastar");
    }
    options.onSelect?.(id);
    paint({ focus });
    void loadConversation(id, { force: true });
  }

  function reset() {
    stopTyping();
    clearInboxProgress();
    workspaceOpen = false;
    generation++;
    clearInterval(timer);
    timer = null;
    owner = ""; selected = ""; previous = false; renderedTitle = ""; options = null;
    conversations = []; olderCursor = ""; olderLoading = pageInitialized = false; chats.clear(); sessionFlight = null;
    historySeen.clear(); historyKnown.clear();
    unreadIndex.clear(); readShadow.clear(); unreadVersions.clear(); unreadRevision = 0; unreadLoading = unreadPending = false; searches = { history: "" }; lastUnreadLoad = 0; syncUnread();
    inboxLoading = false; inboxError = ""; lastInboxLoad = 0;
  }

  function mount(next) {
    if (owner !== next.owner) { reset(); owner = next.owner; restoreHistorySeen(); }
    options = next;
    const inWorkspace = active();
    const opening = inWorkspace && !workspaceOpen;
    workspaceOpen = inWorkspace;
    if (!inWorkspace) clearInboxProgress();
    if (inWorkspace && next.selected && next.selected !== selected) select(next.selected);
    paint();
    if (!timer) timer = setInterval(() => {
      if (!authorized()) { stopTyping(); if (!options?.currentOwner()) reset(); return; }
      if (!document.hidden) { if (active()) { refreshTyping(); refresh(); } else { stopTyping(); void loadUnread(); } }
      else stopTyping();
    }, 2000);
    void loadUnread();
    if (inWorkspace) refresh({ force: opening, showProgress: opening });
  }

  document.addEventListener("input", event => {
    if (active() && previous && event.target.matches?.("[data-human-search]")) { searches.history = event.target.value.slice(0, 150); paint(); return; }
    if (!active() || !selected || !event.target.matches?.(".human-chat-composer textarea")) return;
    const chat = entry(selected);
    chat.draft = event.target.value;
    changedDraft(chat);
    const button = event.target.closest("form").querySelector("button");
    button.disabled = chat.sending || !chat.draft.trim();
    const use = event.target.closest(".human-chat-reply")?.querySelector("[data-human-smart-reply]");
    if (use) use.textContent = chat.draft.trim() ? "Add to reply" : "Use reply";
  });
  document.addEventListener("submit", event => {
    if (!event.target.matches?.(".human-chat-composer")) return;
    event.preventDefault();
    if (event.target.dataset.humanChatId === selected) void send();
  });
  document.addEventListener("change", event => {
    if (!active() || !selected || !event.target.matches?.("select[data-human-identity]")) return;
    const chat = entry(selected);
    if (!chat.data.canConnect || chat.action) return;
    chat.identity = ["account", "clinic"].includes(event.target.value) ? event.target.value : "";
    paint();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && active() && selected && entry(selected).endConfirm) { entry(selected).endConfirm = false; paint(); document.querySelector("[data-human-end]")?.focus(); }
    if (event.target.matches?.(".human-chat-composer textarea") && event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (event.target.closest("form").dataset.humanChatId === selected) void send();
    }
  });
  document.addEventListener("click", event => {
    const button = event.target.closest?.("[data-human-open], [data-human-previous], [data-human-earlier], [data-human-smart-reply], [data-human-connect], [data-human-end], [data-human-end-confirm], [data-human-end-back], [data-human-older]");
    if (!button?.closest(".human-chat-workspace") || !active()) return;
    if (button.hasAttribute("data-human-older")) void loadOlderChats();
    else if (button.hasAttribute("data-human-connect")) void lifecycleAction("connect");
    else if (button.hasAttribute("data-human-end-confirm")) void lifecycleAction("end");
    else if (button.hasAttribute("data-human-end")) { const chat = entry(selected); chat.endConfirm = !chat.endConfirm; if (chat.endConfirm) stopTyping(); else refreshTyping(); paint(); if (chat.endConfirm) document.querySelector("[data-human-end-back]")?.focus(); }
    else if (button.hasAttribute("data-human-end-back")) { entry(selected).endConfirm = false; paint(); }
    else if (button.hasAttribute("data-human-smart-reply")) {
      if (button.dataset.humanChatId !== selected) return;
      const chat = entry(selected), reply = suggestedReply(chat);
      if (!reply || chat.sending || reply.sourceId !== button.dataset.humanSmartReply) return;
      const draft = chat.draft.includes(reply.text) ? chat.draft : chat.draft.trim() ? `${chat.draft.trimEnd()}\n\n${reply.text}` : reply.text;
      if (draft.length > 2000) { chat.sendError = "Shorten your draft before adding a suggestion."; paint(); return; }
      chat.draft = draft;
      changedDraft(chat);
      paint({ focus: true });
    } else if (button.hasAttribute("data-human-previous")) {
      stopTyping();
      previous = !previous;
      selected = "";
      options.onSelect?.("");
      paint();
    } else if (button.dataset.humanOpen) select(button.dataset.humanOpen, true);
    else if (button.hasAttribute("data-human-earlier")) void loadConversation(selected, { before: entry(selected).data.before });
  });
  const reconnect = () => { if (document.hidden) stopTyping(); else if (active()) { refreshTyping(); refresh({ force: true }); } else void loadUnread(true); };
  document.addEventListener("visibilitychange", reconnect);
  window.addEventListener?.("online", reconnect);
  window.addEventListener?.("focus", reconnect);
  window.AlphaHumanChat = { markup, mount, reset, unreadDot, onLiveChange, pageTitle, canRefresh: (account, role) => active() && options.owner === account && options.role === role };
})();
