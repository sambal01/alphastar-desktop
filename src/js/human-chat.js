(function () {
  "use strict";
  let owner = "", revision = 0, selected = "", conversations = [], conversation = null;
  let options, timer, loading = false, error = "", configured = true, lastLoad = 0;
  const esc = value => String(value || "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
  const time = value => Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString("en-PH", { timeZone:"Asia/Manila", month:"short", day:"numeric", hour:"numeric", minute:"2-digit" }) : "";
  const active = () => options?.isCurrent() && options.owner === owner && options.currentOwner() === owner;
  function markup() {
    return `<section class="human-chat-workspace" aria-label="Human Chat"><header class="human-chat-toolbar"><button class="btn btn-secondary" data-human-refresh ${loading ? "disabled" : ""}>${loading ? "Loading..." : "Refresh"}</button><button class="btn" data-human-agent>Open Tawk.to Dashboard</button></header>
      ${!configured ? '<p class="human-chat-note" role="status">Connect the signed Tawk.to webhook to receive chat alerts and transcripts here.</p>' : ''}
      ${error ? `<p class="human-chat-error" role="alert">${esc(error)}</p>` : ''}
      <div class="human-chat-columns"><aside class="human-chat-list" aria-label="Conversations">${conversations.length ? conversations.map(row => `<button class="human-chat-item ${selected === row.id ? 'is-selected' : ''}" data-human-open="${esc(row.id)}" aria-pressed="${selected === row.id}"><strong>${esc(row.visitorName || 'Visitor')}</strong><span>${esc(row.visitorEmail || 'Email not provided')}</span><small>${esc(row.status === 'active' ? 'Active' : row.status === 'offline' ? 'Offline message' : 'Ended')} · ${esc(time(row.updatedAt))}</small></button>`).join('') : `<div class="empty">${loading ? 'Loading conversations...' : 'No human chats yet'}</div>`}</aside>
      <article class="human-chat-detail" aria-label="Conversation details">${conversation ? `<header><h2>${esc(conversation.visitorName || 'Visitor')}</h2><p>${esc(conversation.visitorEmail || 'Email not provided')}</p><small>Tawk.to · ${esc(conversation.status === 'active' ? 'Active' : conversation.status === 'offline' ? 'Offline message' : 'Ended')}</small></header><p class="human-chat-note">Live replies are in Tawk.to. The full transcript appears here after the chat ends.</p><div class="human-chat-messages">${(conversation.messages || []).map(row => `<div class="human-chat-message ${row.sender === 'staff' ? 'is-staff' : ''}"><strong>${esc(row.sender === 'staff' ? row.name || 'Clinic staff' : row.sender === 'system' ? 'System' : conversation.visitorName || 'Visitor')}</strong><p>${esc(row.text)}</p><time>${esc(time(row.time))}</time></div>`).join('') || '<div class="empty">No saved messages yet</div>'}</div>` : '<div class="empty">Select a conversation</div>'}</article></div></section>`;
  }
  function paint() {
    if (!active()) return;
    const node = document.querySelector('.human-chat-workspace');
    if (!node) return;
    const template = document.createElement('template'); template.innerHTML = markup();
    node.replaceWith(template.content.firstElementChild);
  }
  async function refresh(force = false) {
    if (!active() || loading || !force && Date.now() - lastLoad < 10000) return;
    const currentOwner = owner, epoch = revision;
    loading = true; error = ""; paint();
    try {
      const result = await AlphaFirebase.humanChats(options.token());
      if (!active() || owner !== currentOwner || revision !== epoch) return;
      conversations = result.conversations || []; configured = result.configured; lastLoad = Date.now();
      if (selected) {
        const detail = await AlphaFirebase.humanChat(options.token(), selected);
        if (!active() || owner !== currentOwner || revision !== epoch) return;
        conversation = detail.conversation;
      }
    } catch { if (active() && owner === currentOwner && revision === epoch) error = 'Unable to load Human Chat. Refresh or check the backend connection.'; }
    finally { if (owner === currentOwner && revision === epoch) { loading = false; paint(); } }
  }
  function reset() {
    revision++; clearInterval(timer); timer = null; owner = ""; selected = ""; conversations = []; conversation = null; options = null; loading = false; error = ""; configured = true; lastLoad = 0;
  }
  function mount(next) {
    if (owner !== next.owner) { reset(); owner = next.owner; }
    options = next;
    if (next.selected && next.selected !== selected) { revision++; loading = false; selected = next.selected; conversation = null; lastLoad = 0; }
    clearInterval(timer); timer = setInterval(() => { if (active()) void refresh(true); }, 15000);
    void refresh();
  }
  document.addEventListener('click', async event => {
    const button = event.target.closest?.('[data-human-open], [data-human-refresh], [data-human-agent]');
    if (!button || !button.closest('.human-chat-workspace') || !active()) return;
    if (button.hasAttribute('data-human-agent')) {
      try { await window.desktopBridge.openTawkDashboard(); } catch { error = 'Unable to open Tawk.to. Open dashboard.tawk.to in your browser.'; paint(); }
    } else if (button.dataset.humanOpen) {
      revision++; loading = false; selected = button.dataset.humanOpen; conversation = null; lastLoad = 0; options.onSelect?.(selected); void refresh(true);
    } else void refresh(true);
  });
  window.AlphaHumanChat = { markup, mount, reset };
})();
