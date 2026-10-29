// Six visual boxes backed by one accessible input. No storage or auto-submit.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else {
    root.AlphaDesktopCodeEntry = api;
    if (root.document) api.bind(root.document);
  }
})(typeof window === "object" ? window : globalThis, function () {
  const escape = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const bound = new WeakSet();
  function field({ id, name = "", label, type = "text", autocomplete = "one-time-code", describedBy = "" }) {
    const masked = type === "password";
    return `<div class="reset-field recovery-code-field"><label class="recovery-code-label" for="${escape(id)}">${escape(label)}</label><div class="recovery-code-entry" data-code-entry data-code-mask="${masked}"><input id="${escape(id)}"${name ? ` name="${escape(name)}"` : ""} class="recovery-code-input" type="${masked ? "password" : "text"}" inputmode="numeric" autocomplete="${escape(autocomplete)}" pattern="[0-9]{6}" minlength="6" maxlength="6"${describedBy ? ` aria-describedby="${escape(describedBy)}"` : ""} required /><div class="pin-slots" aria-hidden="true">${Array.from({ length: 6 }, (_, index) => `<span class="pin-slot" data-code-slot="${index}"></span>`).join("")}</div></div></div>`;
  }
  function sync(input, focused = input?.ownerDocument?.activeElement === input) {
    const entry = input?.closest?.("[data-code-entry]");
    if (!entry) return;
    const digits = String(input.value || "").replace(/\D/g, "").slice(0, 6);
    if (input.value !== digits) input.value = digits;
    const masked = input.type === "password";
    const active = Math.min(5, Math.max(0, input.selectionStart ?? digits.length));
    entry.querySelectorAll(".pin-slot").forEach((slot, index) => {
      slot.textContent = masked ? "" : digits[index] || "";
      slot.classList.toggle("filled", index < digits.length);
      slot.classList.toggle("current", focused && !input.disabled && !input.form?.inert && index === active);
    });
  }
  function refresh(root) {
    for (const input of root?.querySelectorAll?.(".recovery-code-input") || []) sync(input);
  }
  function bind(document) {
    if (!document?.addEventListener || bound.has(document)) return;
    bound.add(document);
    document.addEventListener("input", event => {
      if (event.target.matches?.(".recovery-code-input")) sync(event.target);
    });
    document.addEventListener("paste", event => {
      const input = event.target;
      if (!input.matches?.(".recovery-code-input") || input.disabled || input.form?.inert) return;
      const text = event.clipboardData?.getData("text");
      if (typeof text !== "string") return;
      event.preventDefault();
      const digits = text.replace(/\D/g, "");
      if (!digits) return;
      const start = input.selectionStart ?? input.value.length, end = input.selectionEnd ?? start;
      input.value = (input.value.slice(0, start) + digits + input.value.slice(end)).slice(0, 6);
      const caret = Math.min(start + digits.length, input.value.length);
      input.setSelectionRange(caret, caret);
      const EventClass = input.ownerDocument?.defaultView?.Event;
      if (EventClass) input.dispatchEvent(new EventClass("input", { bubbles: true }));
      sync(input);
    });
    for (const name of ["focusin", "focusout", "keyup", "select"]) {
      document.addEventListener(name, event => {
        if (event.target.matches?.(".recovery-code-input")) sync(event.target, name !== "focusout" && document.activeElement === event.target);
      }, true);
    }
    document.addEventListener("click", event => {
      const entry = event.target.closest?.("[data-code-entry]");
      const input = entry?.querySelector(".recovery-code-input");
      if (!input || input.disabled || input.form?.inert) return;
      input.focus();
      if (event.detail > 0 || event.target.hasAttribute?.("data-code-slot")) {
        const slots = [...entry.querySelectorAll(".pin-slot")];
        const index = slots.reduce((nearest, slot, index) => {
          const rect = slot.getBoundingClientRect(), previous = slots[nearest].getBoundingClientRect();
          return Math.abs(event.clientX - rect.left - rect.width / 2) < Math.abs(event.clientX - previous.left - previous.width / 2) ? index : nearest;
        }, 0);
        const offset = Math.min(index, input.value.length);
        input.setSelectionRange(offset, Math.min(offset + 1, input.value.length));
      }
      sync(input);
    });
  }
  return { field, sync, refresh, bind };
});
