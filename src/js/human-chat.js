(function () {
  "use strict";

  let owner = "", generation = 0, selected = "", previous = false;
  let options, timer, sessionFlight, inboxLoading = false, inboxError = "", lastInboxLoad = 0;
  let conversations = [], olderCursor = "", olderLoading = false, pageInitialized = false;
  const chats = new Map();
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
  let typingIdle;
  function reportTyping(chat, isTyping) {
    if (chat && chat.typingCycle !== chat.data.cycle) { chat.typingOn = false; chat.lastTyping = 0; chat.typingCycle = chat.data.cycle; }
    if (!chat || !options?.token() || !AlphaFirebase.humanChatTyping || !chat.data.canReply || chat.data.status !== "connected") return;
    if (isTyping && chat.typingOn && Date.now() - chat.lastTyping < 2000 || !isTyping && !chat.typingOn) return;
    chat.typingOn = isTyping; chat.lastTyping = Date.now();
    chat.typingId ||= crypto.randomUUID(); chat.typingSequence = (chat.typingSequence || 0) + 1;
    void AlphaFirebase.humanChatTyping(options.token(), chat.data.id, { cycle: chat.data.cycle, isTyping, clientId: chat.typingId, sequence: chat.typingSequence }).catch(() => {});
  }
  function stopTyping() { clearTimeout(typingIdle); reportTyping(chats.get(selected), false); }
  function changedDraft(chat) {
    clearTimeout(typingIdle);
    reportTyping(chat, Boolean(chat.draft.trim()));
    typingIdle = setTimeout(() => reportTyping(chat, false), 1800);
  }
  function typingMarkup(chat) {
    const visible = chat?.data.provider === "alphastar" && ["waiting", "connected"].includes(chat.data.status) && chat.data.typing?.visitor?.expiresAt > Date.now();
    return visible ? `<span class="human-chat-typing-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(firstName(chat.data.visitorName))} is typing…</span>` : "";
  }

  function entry(id) {
    if (!chats.has(id)) {
      const summary = conversations.find(row => row.id === id);
      chats.set(id, { data: { ...summary, id, messages: [] }, loaded: false, loading: false, paging: false, sending: false, draft: "", error: "", sendError: "", pending: null, lastLoad: 0, identity: "", action: false, readSequence: 0, endConfirm: false });
    }
    return chats.get(id);
  }

  function listMarkup() {
    const visible = conversations.filter(row => previous ? row.provider !== "alphastar" || row.status === "ended" : row.provider === "alphastar" && ["waiting", "connected"].includes(row.status));
    const list = visible.map(row => `<button class="human-chat-item ${selected === row.id ? "is-selected" : ""}" data-human-open="${esc(row.id)}" aria-pressed="${selected === row.id}">${avatar("initials", row.visitorInitials || initials(row.visitorName))}<strong>${esc(firstName(row.visitorName))}</strong>${row.unread ? '<i class="human-chat-unread" aria-label="Unread patient messages"></i>' : ""}<span class="human-chat-item-email">${esc(row.visitorEmail || "Email not provided")}</span><small title="${esc(time(row.updatedAt))}">${esc(row.source === "mobile" ? "Mobile" : previous ? "Chats history" : "Website")} · ${esc(relative(row.updatedAt))}</small></button>`).join("") || `<div class="empty">${inboxLoading ? "Connecting…" : "No human chats yet"}</div>`;
    return list + (olderCursor ? `<button class="btn btn-secondary" data-human-older ${olderLoading ? "disabled" : ""}>${olderLoading ? "Loading…" : "Older chats"}</button>` : "");
  }

  function headerMarkup(chat) {
    const readonly = chat.data.provider !== "alphastar" || chat.data.status === "ended", feedback = chat.data.feedback;
    return `<div class="human-chat-person">${avatar("initials", chat.data.visitorInitials || initials(chat.data.visitorName))}<div><h2>${esc(firstName(chat.data.visitorName))}</h2><p>${esc(chat.data.visitorEmail || "Email not provided")}</p><small>${readonly ? "Chats history · read-only" : chat.data.status === "connected" ? "Connected · " + esc(firstName(chat.data.connectedName || "Support assistant")) : "Waiting for support"}</small></div></div>${feedback ? `<p class="human-chat-feedback">${feedback.rating === "up" ? "👍" : "👎"}${feedback.comment ? " " + esc(feedback.comment) : ""}</p>` : ""}`;
  }

  function messagesMarkup(chat) {
    const earlier = chat.data.before ? `<button class="btn btn-secondary" data-human-earlier ${chat.paging ? "disabled" : ""}>${chat.paging ? "Connecting…" : "Earlier messages"}</button>` : "";
    const messages = chat.data.messages.map(row => `<div class="human-chat-message ${row.sender === "staff" ? "is-staff" : ""}" data-human-message="${esc(row.id)}">${row.sender === "system" ? "" : avatar(row.avatar || (row.sender === "staff" && ["Support assistant", "Alphastar Staff", "Clinic staff"].includes(row.name || "Clinic staff") ? "clinic" : "initials"), row.initials || initials(row.sender === "visitor" ? row.name || chat.data.visitorName : row.name))}<div class="human-chat-message-body"><strong>${esc(row.sender === "staff" ? staffLabel(row) : row.sender === "system" ? "System" : firstName(row.name || chat.data.visitorName))}</strong><p>${esc(row.text)}</p><time data-human-time="${esc(row.time)}" datetime="${esc(row.time)}" title="${esc(time(row.time))}" aria-label="${esc(time(row.time))}">${esc(relative(row.time))}</time></div></div>`).join("");
    return earlier + (messages || `<div class="empty" role="status">${chat.loaded ? "No messages yet" : chat.error ? "Messages unavailable" : "Connecting…"}</div>`);
  }

  function composerMarkup(chat) {
    if (chat.data.provider !== "alphastar" || chat.data.status === "ended") return "";
    if (!chat.loaded && !chat.data.canReply && !chat.data.canConnect) return '<div class="empty" role="status">Connecting…</div>';
    if (chat.data.canConnect) return `<div class="human-chat-connect">${identityMarkup(chat)}<button class="btn" data-human-connect ${!chat.identity || chat.action ? "disabled" : ""}>${chat.action ? "Connecting…" : "Connect to me"}</button>${endMarkup(chat)}</div>`;
    if (!chat.data.canReply) return `<div class="empty">Connected to ${esc(chat.data.connectedName || "another assistant")}</div>${endMarkup(chat)}`;
    const suggestion = suggestionMarkup(chat);
    return `<div class="human-chat-identity">${identityMarkup(chat)}</div><div class="human-chat-suggestion" ${suggestion ? "" : "hidden"}>${suggestion}</div><form class="human-chat-composer" data-human-chat-id="${esc(chat.data.id)}"><textarea aria-label="${chat.data.source === "mobile" ? "Message to patient" : "Message to visitor"}" placeholder="Type a message…" maxlength="2000" rows="2">${esc(chat.draft)}</textarea><button type="submit" class="btn" ${chat.sending || !chat.draft.trim() ? "disabled" : ""}>${chat.sending ? "Sending…" : "Send"}</button></form><div class="human-chat-end">${endMarkup(chat)}</div>`;
  }
  function identityMarkup(chat) {
    const chosen = chat.data.canReply ? chat.data.connectedIdentity || "clinic" : chat.identity;
    return `<details class="human-chat-identity-menu"><summary>${chat.data.canReply ? avatar(chat.data.connectedAvatar || "clinic", chat.data.connectedInitials) : ""}<span>${chat.data.canReply ? "Connected to this chat" : "Connect to this chat"}</span><span aria-hidden="true">▾</span></summary><div role="group" aria-label="Your display name"><button class="btn btn-secondary" data-human-identity="account" aria-pressed="${chosen === "account"}" ${chat.action ? "disabled" : ""}>Your account</button><button class="btn btn-secondary" data-human-identity="clinic" aria-pressed="${chosen === "clinic"}" ${chat.action ? "disabled" : ""}>Alphastar Staff</button></div></details>`;
  }
  function endMarkup(chat) {
    if (!chat.data.canEnd) return "";
    return chat.endConfirm ? `<span>End this conversation?</span><button class="btn btn-secondary" data-human-end-confirm ${chat.action ? "disabled" : ""}>End conversation</button><button class="btn btn-secondary" data-human-end-back>Keep chatting</button>` : '<button class="btn btn-secondary btn-sm" data-human-end>End conversation</button>';
  }

  function suggestedReply(chat) {
    return chat.loaded && !chat.error && chat.data.provider === "alphastar" && chat.data.canReply ? window.AlphaHumanSmartReplies?.generate(chat.data) : null;
  }

  function suggestionMarkup(chat) {
    const reply = suggestedReply(chat);
    if (!reply) return "";
    return `<div class="human-chat-suggestion-header"><strong>Suggested reply</strong><button type="button" class="btn btn-secondary btn-sm" data-human-smart-reply="${esc(reply.sourceId)}" data-human-chat-id="${esc(chat.data.id)}" ${chat.sending ? "disabled" : ""}>${chat.draft.trim() ? "Add to reply" : "Use reply"}</button></div><p>${esc(reply.text)}</p>`;
  }

  function detailMarkup(chat) {
    if (!chat) return '<div class="empty">Select a conversation</div>';
    return `<header>${headerMarkup(chat)}</header><div class="human-chat-messages" role="log" aria-live="polite" aria-relevant="additions text" aria-label="Saved messages">${messagesMarkup(chat)}</div><div class="human-chat-typing" role="status" aria-live="polite">${typingMarkup(chat)}</div><div class="human-chat-reply">${composerMarkup(chat)}</div>`;
  }

  function markup() {
    const chat = selected ? entry(selected) : null, error = chat?.sendError || chat?.error || inboxError;
    return `<section class="human-chat-workspace" aria-label="Human Chat"><header class="human-chat-toolbar"><button class="btn btn-secondary" data-human-previous>${previous ? "Current chats" : "Chats history"}</button></header><p class="human-chat-error" role="alert" ${error ? "" : "hidden"}>${esc(error)}</p><div class="human-chat-columns"><aside class="human-chat-list" aria-label="Conversations">${listMarkup()}</aside><article class="human-chat-detail" data-human-detail="${esc(selected)}" aria-label="Conversation details">${detailMarkup(chat)}</article></div></section>`;
  }

  function reconcile(container, html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    const key = node => node.dataset.humanOpen || node.dataset.humanMessage || (node.hasAttribute("data-human-earlier") ? "earlier" : "empty");
    const existing = new Map([...container.children].map(node => [key(node), node]));
    const keep = new Set();
    let cursor = container.firstElementChild;
    for (const next of [...template.content.children]) {
      const old = existing.get(key(next)), node = old && (old.dataset.humanMessage || old.outerHTML === next.outerHTML) ? old : next;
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
    if (!chat.data.canReply || chat.data.status === "ended" || chat.data.provider !== "alphastar") { const html = composerMarkup(chat); if (wrapper.innerHTML !== html) wrapper.innerHTML = html; return; }
    if (!wrapper.querySelector("form")) wrapper.innerHTML = composerMarkup(chat);
    const identity = wrapper.querySelector(".human-chat-identity"), identityHTML = identityMarkup(chat);
    if (identity && identity.innerHTML !== identityHTML && !identity.querySelector("details[open]")) identity.innerHTML = identityHTML;
    const ending = wrapper.querySelector(".human-chat-end");
    if (ending && ending.innerHTML !== endMarkup(chat)) ending.innerHTML = endMarkup(chat);
    const suggestion = wrapper.querySelector(".human-chat-suggestion"), html = suggestionMarkup(chat);
    suggestion.hidden = !html;
    if (suggestion.innerHTML !== html) suggestion.innerHTML = html;
    const input = wrapper.querySelector("textarea"), button = wrapper.querySelector('button[type="submit"]');
    if (input.value !== chat.draft) input.value = chat.draft;
    button.disabled = chat.sending || !chat.draft.trim();
    const label = chat.sending ? "Sending…" : "Send";
    if (button.textContent !== label) button.textContent = label;
  }

  function paint({ focus = false, prepend = false, bottom = false } = {}) {
    if (!active()) return;
    const root = document.querySelector(".human-chat-workspace");
    if (!root) return;
    const chat = selected ? entry(selected) : null;
    root.querySelector("[data-human-previous]").textContent = previous ? "Current chats" : "Chats history";
    const error = root.querySelector(".human-chat-error"), message = chat?.sendError || chat?.error || inboxError;
    error.hidden = !message;
    if (error.textContent !== message) error.textContent = message;
    const list = root.querySelector(".human-chat-list"), listTop = list.scrollTop;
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

  async function token(epoch, account) {
    const currentOptions = options;
    if (!sessionFlight) sessionFlight = Promise.resolve().then(() => currentOptions.ensureSession?.());
    const flight = sessionFlight;
    let allowed;
    try { allowed = await flight; } finally { if (sessionFlight === flight) sessionFlight = null; }
    if (allowed === false || !sameSession(epoch, account) || !active()) throw Error("Session unavailable");
    const value = currentOptions.token();
    if (!value) throw Error("Session unavailable");
    return value;
  }

  async function loadInbox(force = false) {
    if (!active() || inboxLoading || !force && Date.now() - lastInboxLoad < 1500) return;
    const account = owner, epoch = generation;
    inboxLoading = true;
    paint();
    try {
      const auth = await token(epoch, account);
      const result = await AlphaFirebase.humanChats(auth);
      if (!sameSession(epoch, account) || !active()) return;
      conversations = [...new Map([...conversations, ...(result.conversations || [])].map(row => [row.id, row])).values()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).map(row => {
        const cachedChat = chats.get(row.id), cached = cachedChat?.data;
        if (cachedChat && row.visitorSequence > 0 && cachedChat.readSequence >= row.visitorSequence) row = { ...row, unread: false };
        if (!cached || !(cached.updatedAt > row.updatedAt)) return row;
        const { messages, before, ...metadata } = cached;
        return { ...row, ...metadata };
      });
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
      if (sameSession(epoch, account)) { inboxLoading = false; paint(); }
    }
  }

  async function loadOlderChats() {
    if (!active() || olderLoading || !olderCursor) return;
    const epoch = generation, account = owner, cursor = olderCursor;
    olderLoading = true; paint();
    try {
      const auth = await token(epoch, account), result = await AlphaFirebase.humanChats(auth, cursor);
      if (!sameSession(epoch, account)) return;
      conversations = [...new Map([...(result.conversations || []), ...conversations].map(row => [row.id, row])).values()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
      olderCursor = result.before || ""; inboxError = "";
    } catch { if (sameSession(epoch, account)) inboxError = "Unable to load older chats. Please retry."; }
    finally { if (sameSession(epoch, account)) { olderLoading = false; paint(); } }
  }

  async function loadConversation(id, { force = false, before = "" } = {}) {
    if (!id || !active()) return;
    const chat = entry(id), paging = Boolean(before);
    if (paging ? chat.paging : chat.loading || !force && Date.now() - chat.lastLoad < 1500) return;
    const account = owner, epoch = generation;
    chat[paging ? "paging" : "loading"] = true;
    paint();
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
      chat.loaded = true;
      chat.error = "";
      chat.lastLoad = Date.now();
      paint({ prepend: paging && id === selected });
      if (id === selected && !document.hidden && document.hasFocus?.() !== false && row.provider === "alphastar" && row.visitorSequence > chat.readSequence) {
        const sequence = row.visitorSequence;
        try {
          await AlphaFirebase.humanChatRead(auth, id, sequence);
          if (!sameSession(epoch, account)) return;
          chat.readSequence = Math.max(chat.readSequence, sequence);
          if ((chat.data.visitorSequence || 0) <= sequence) chat.data.unread = false;
          const summary = conversations.find(item => item.id === id);
          if (summary && (summary.visitorSequence || 0) <= sequence) summary.unread = false;
        } catch { /* Retry the read marker on the next poll without hiding loaded messages. */ }
      }
      if (id === selected) previous = chat.data.status === "ended" || chat.data.provider !== "alphastar";
    } catch {
      if (sameSession(epoch, account) && active()) chat.error = "Unable to load messages. Reconnecting…";
    } finally {
      if (sameSession(epoch, account)) {
        chat[paging ? "paging" : "loading"] = false;
        paint({ prepend: paging && id === selected });
      }
    }
  }

  function refresh(force = false) {
    void loadInbox(force);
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
      if (sameSession(epoch, account)) { chat.sending = false; paint({ bottom: confirmed && id === selected }); }
    }
  }

  async function lifecycleAction(kind) {
    if (!active() || !selected) return;
    const id = selected, chat = entry(id), account = owner, epoch = generation;
    if (chat.action || kind === "connect" && (!chat.identity || !chat.data.canConnect && !chat.data.canReply)) return;
    if (kind === "end") stopTyping();
    chat.action = true; chat.sendError = ""; paint();
    try {
      const auth = await token(epoch, account);
      const result = kind === "connect" ? await AlphaFirebase.humanChatConnect(auth, id, chat.data.cycle, chat.identity) : await AlphaFirebase.humanChatEnd(auth, id, chat.data.cycle);
      if (!sameSession(epoch, account)) return;
      chat.data = { ...result.conversation, messages: merge(chat.data.messages, result.conversation.messages || []) };
      chat.loaded = true; chat.endConfirm = false;
      if (id === selected) previous = chat.data.status === "ended";
      void loadInbox(true);
    } catch { if (sameSession(epoch, account)) { chat.sendError = "This chat changed or could not connect. Reconnecting…"; void loadConversation(id, { force: true }); } }
    finally { if (sameSession(epoch, account)) { chat.action = false; paint({ focus: kind === "connect" && id === selected && chat.data.canReply }); } }
  }

  function select(id, focus = false) {
    if (id !== selected) stopTyping();
    selected = id;
    if (id) {
      const chat = entry(id);
      previous = Boolean(chat.data.status === "ended" || chat.data.provider && chat.data.provider !== "alphastar");
    }
    options.onSelect?.(id);
    paint({ focus });
    void loadConversation(id);
  }

  function reset() {
    stopTyping();
    generation++;
    clearInterval(timer);
    timer = null;
    owner = ""; selected = ""; previous = false; options = null;
    conversations = []; olderCursor = ""; olderLoading = pageInitialized = false; chats.clear(); sessionFlight = null;
    inboxLoading = false; inboxError = ""; lastInboxLoad = 0;
  }

  function mount(next) {
    if (owner !== next.owner) { reset(); owner = next.owner; }
    options = next;
    if (next.selected && next.selected !== selected) select(next.selected);
    paint();
    if (!timer) timer = setInterval(() => { if (active() && !document.hidden) refresh(); else stopTyping(); }, 2000);
    refresh();
  }

  document.addEventListener("input", event => {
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
  document.addEventListener("keydown", event => {
    if (event.target.matches?.(".human-chat-composer textarea") && event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (event.target.closest("form").dataset.humanChatId === selected) void send();
    }
  });
  document.addEventListener("click", event => {
    const button = event.target.closest?.("[data-human-open], [data-human-previous], [data-human-earlier], [data-human-smart-reply], [data-human-identity], [data-human-connect], [data-human-end], [data-human-end-confirm], [data-human-end-back], [data-human-older]");
    if (!button?.closest(".human-chat-workspace") || !active()) return;
    if (button.hasAttribute("data-human-older")) void loadOlderChats();
    else if (button.hasAttribute("data-human-identity")) { const chat = entry(selected); chat.identity = button.dataset.humanIdentity; button.closest("details")?.removeAttribute?.("open"); if (chat.data.canReply) void lifecycleAction("connect"); else paint(); }
    else if (button.hasAttribute("data-human-connect")) void lifecycleAction("connect");
    else if (button.hasAttribute("data-human-end-confirm")) void lifecycleAction("end");
    else if (button.hasAttribute("data-human-end")) { entry(selected).endConfirm = true; paint(); }
    else if (button.hasAttribute("data-human-end-back")) { entry(selected).endConfirm = false; paint(); }
    else if (button.hasAttribute("data-human-smart-reply")) {
      if (button.dataset.humanChatId !== selected) return;
      const chat = entry(selected), reply = suggestedReply(chat);
      if (!reply || chat.sending || reply.sourceId !== button.dataset.humanSmartReply) return;
      const draft = chat.draft.includes(reply.text) ? chat.draft : chat.draft.trim() ? `${chat.draft.trimEnd()}\n\n${reply.text}` : reply.text;
      if (draft.length > 2000) { chat.sendError = "Shorten your draft before adding a suggestion."; paint(); return; }
      chat.draft = draft;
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
  document.addEventListener("focusout", event => { if (event.target.matches?.(".human-chat-composer textarea")) stopTyping(); });
  const reconnect = () => { if (document.hidden) stopTyping(); else if (active()) refresh(true); };
  document.addEventListener("visibilitychange", reconnect);
  window.addEventListener?.("online", reconnect);
  window.addEventListener?.("focus", reconnect);
  window.addEventListener?.("blur", stopTyping);
  window.AlphaHumanChat = { markup, mount, reset, canRefresh: (account, role) => active() && options.owner === account && options.role === role };
})();
