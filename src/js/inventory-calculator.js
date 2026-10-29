(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AlphaInventoryCalculator = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  // Twelve-place fixed-point decimals avoid binary rounding for prices.
  const SCALE = 10n ** 12n, LIMIT = 10n ** 24n;
  const symbols = { "+": "+", "-": "−", "*": "×", "/": "÷" };
  function decimal(value) {
    const [whole, fraction = ""] = value.replace(/^-/, "").split(".");
    return (BigInt(whole || "0") * SCALE + BigInt((fraction + "000000000000").slice(0, 12))) * (value.startsWith("-") ? -1n : 1n);
  }
  function rounded(numerator, denominator) {
    const negative = (numerator < 0n) !== (denominator < 0n);
    const n = numerator < 0n ? -numerator : numerator, d = denominator < 0n ? -denominator : denominator;
    return (n / d + (n % d * 2n >= d ? 1n : 0n)) * (negative ? -1n : 1n);
  }
  function formatted(value) {
    if (value >= LIMIT || value <= -LIMIT) throw new Error("Result is too large");
    const absolute = value < 0n ? -value : value;
    const fraction = String(absolute % SCALE).padStart(12, "0").replace(/0+$/, "");
    return `${value < 0n ? "-" : ""}${absolute / SCALE}${fraction ? "." + fraction : ""}`;
  }
  function calculate(left, operator, right) {
    const a = decimal(left), b = decimal(right);
    if (operator === "/" && b === 0n) throw new Error("Cannot divide by zero");
    return formatted(operator === "+" ? a + b : operator === "-" ? a - b : operator === "*" ? rounded(a * b, SCALE) : rounded(a * SCALE, b));
  }
  class Calculator {
    constructor() { this.clear(); }
    clear() {
      this.entry = "0"; this.accumulator = null; this.operator = null;
      this.replaceEntry = false; this.lastOperation = null; this.history = ""; this.error = "";
    }
    press(key) {
      if (key === "clear") { this.clear(); return; }
      if (this.error) { if (!/^[0-9.]$/.test(key)) return; this.clear(); }
      try {
        if (/^[0-9]$/.test(key)) {
          if (this.replaceEntry) { this.entry = "0"; this.replaceEntry = false; if (!this.operator) this.history = ""; }
          const [whole, fraction] = this.entry.replace(/^-/, "").split(".");
          if (fraction !== undefined && fraction.length >= 12 || fraction === undefined && whole.length >= 12) return;
          this.entry = this.entry === "0" ? key : this.entry === "-0" ? "-" + key : this.entry + key;
          this.lastOperation = null;
        } else if (key === ".") {
          if (this.replaceEntry) { this.entry = "0"; this.replaceEntry = false; if (!this.operator) this.history = ""; }
          if (!this.entry.includes(".")) this.entry += ".";
          this.lastOperation = null;
        } else if (key === "backspace") {
          if (this.replaceEntry) return;
          this.entry = this.entry.slice(0, -1);
          if (!this.entry || this.entry === "-") this.entry = "0";
          this.lastOperation = null;
        } else if (key === "sign") {
          this.entry = this.entry.startsWith("-") ? this.entry.slice(1) : "-" + this.entry;
          this.replaceEntry = false; this.lastOperation = null;
          if (!this.operator) this.history = "";
        } else if (key === "%") {
          this.entry = formatted(this.accumulator !== null && ["+", "-"].includes(this.operator)
            ? rounded(decimal(this.accumulator) * decimal(this.entry), 100n * SCALE) : rounded(decimal(this.entry), 100n));
          this.replaceEntry = false; this.lastOperation = null;
        } else if (Object.hasOwn(symbols, key)) {
          if (this.operator && !this.replaceEntry) this.entry = calculate(this.accumulator, this.operator, this.entry);
          this.accumulator = this.entry; this.operator = key; this.history = `${this.entry} ${symbols[key]}`;
          this.replaceEntry = true; this.lastOperation = null;
        } else if (key === "=") {
          const operation = this.operator ? { operator: this.operator, right: this.replaceEntry ? this.accumulator : this.entry } : this.lastOperation;
          if (!operation) return;
          const left = this.operator ? this.accumulator : this.entry;
          this.entry = calculate(left, operation.operator, operation.right);
          this.history = `${left} ${symbols[operation.operator]} ${operation.right} =`;
          this.accumulator = null; this.operator = null; this.lastOperation = operation; this.replaceEntry = true;
        }
      } catch (error) {
        this.error = error.message; this.accumulator = null; this.operator = null; this.lastOperation = null;
      }
    }
  }

  let panel, model, access, returnFocus, position, drag, observer;
  function available() { return Boolean(access?.canUse()); }
  function positionPanel(next, reset = false) {
    if (!panel) return;
    const box = panel.getBoundingClientRect();
    const desired = reset || !next ? { x: (innerWidth - box.width) / 2, y: (innerHeight - box.height) / 2 } : next;
    position = { x: Math.max(8, Math.min(desired.x, innerWidth - box.width - 8)), y: Math.max(8, Math.min(desired.y, innerHeight - box.height - 8)) };
    panel.style.left = position.x + "px"; panel.style.top = position.y + "px";
  }
  function sync() {
    if (!panel) return;
    if (!available()) { close(false); return; }
    panel.inert = Boolean(document.querySelector("#modalRoot .modal"));
  }
  function update() {
    if (!panel) return;
    const display = model.error || model.entry, output = panel.querySelector("[data-calculator-result]");
    output.textContent = display; output.style.fontSize = display.length > 20 ? "16px" : display.length > 14 ? "22px" : "32px";
    panel.querySelector("[data-calculator-expression]").textContent = model.history || "\u00a0";
    panel.classList.toggle("has-error", Boolean(model.error));
  }
  function minimise() {
    const body = panel.querySelector("[data-calculator-body]");
    body.hidden = !body.hidden; panel.classList.toggle("is-minimised", body.hidden);
    const button = panel.querySelector("[data-calculator-minimise]");
    button.textContent = body.hidden ? "□" : "−";
    button.setAttribute("aria-label", body.hidden ? "Restore calculator" : "Minimise calculator");
    button.setAttribute("aria-expanded", String(!body.hidden)); positionPanel(position);
  }
  function close(restoreFocus = true) {
    if (!panel) return;
    panel.remove(); panel = null; model = null; drag = null; position = null;
    observer?.disconnect(); observer = null; window.removeEventListener("resize", resize);
    const focus = returnFocus?.isConnected ? returnFocus : document.querySelector("[data-inventory-calculator]");
    if (restoreFocus && available()) focus?.focus({ preventScroll: true });
    access = null; returnFocus = null;
  }
  function resize() { sync(); if (panel) positionPanel(position); }
  function open(options) {
    sync(); if (!options.canUse()) return false; access = options;
    if (panel) {
      if (panel.querySelector("[data-calculator-body]").hidden) minimise();
      positionPanel(null, true);
      panel.querySelector("[data-calculator-drag]").focus({ preventScroll: true }); return true;
    }
    returnFocus = document.activeElement; model = new Calculator();
    panel = document.createElement("section"); panel.className = "inventory-calculator";
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "false");
    panel.setAttribute("aria-labelledby", "inventoryCalculatorTitle");
    const keys = [["clear", "AC", "Clear all"], ["sign", "±", "Change sign"], ["%", "%", "Percent"], ["/", "÷", "Divide"],
      ["7", "7"], ["8", "8"], ["9", "9"], ["*", "×", "Multiply"],
      ["4", "4"], ["5", "5"], ["6", "6"], ["-", "−", "Subtract"],
      ["1", "1"], ["2", "2"], ["3", "3"], ["+", "+", "Add"],
      ["backspace", "⌫", "Backspace"], ["0", "0"], [".", ".", "Decimal point"], ["=", "=", "Equals"]];
    panel.innerHTML = `<header class="inventory-calculator-header"><button type="button" class="inventory-calculator-drag" data-calculator-drag aria-label="Move calculator: drag or use arrow keys"><span id="inventoryCalculatorTitle">Calculator</span><small>Drag to move</small></button>
      <div class="inventory-calculator-controls"><button type="button" data-calculator-reset aria-label="Reset calculator position" title="Reset position">↺</button><button type="button" data-calculator-minimise aria-label="Minimise calculator" aria-controls="inventoryCalculatorBody" aria-expanded="true" title="Minimise or restore">−</button><button type="button" data-calculator-close aria-label="Close calculator" title="Close">×</button></div></header>
      <div class="inventory-calculator-body" id="inventoryCalculatorBody" data-calculator-body><div class="inventory-calculator-screen"><div class="inventory-calculator-expression" data-calculator-expression></div><output aria-label="Calculator result" aria-live="polite" aria-atomic="true" data-calculator-result>0</output></div>
      <div class="inventory-calculator-keys">${keys.map(([key, label, aria]) => `<button type="button" class="inventory-calculator-key ${key === "=" ? "is-equals" : Object.hasOwn(symbols, key) ? "is-operator" : ["clear", "sign", "%", "backspace"].includes(key) ? "is-utility" : ""}" data-calculator-key="${key}" aria-label="${aria || label}">${label}</button>`).join("")}</div><small class="inventory-calculator-hint">Use number keys · Enter = · Esc closes</small></div>`;
    document.body.append(panel); positionPanel(null, true); update();
    panel.addEventListener("click", event => {
      event.stopPropagation(); sync(); if (!panel || panel.inert) return;
      const button = event.target.closest("button"); if (!button) return;
      if (button.hasAttribute("data-calculator-close")) close();
      else if (button.hasAttribute("data-calculator-minimise")) minimise();
      else if (button.hasAttribute("data-calculator-reset")) positionPanel(null, true);
      else if (button.hasAttribute("data-calculator-key")) { model.press(button.dataset.calculatorKey); update(); }
    });
    panel.addEventListener("keydown", event => {
      sync(); if (!panel || panel.inert || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); return; }
      const movement = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (event.target.hasAttribute("data-calculator-drag") && movement) {
        event.preventDefault(); event.stopPropagation(); const step = event.shiftKey ? 40 : 10;
        positionPanel({ x: position.x + movement[0] * step, y: position.y + movement[1] * step }); return;
      }
      if (event.key === "Enter" && event.target.closest(".inventory-calculator-controls")) return;
      const key = event.key === "Enter" ? "=" : event.key === "Backspace" ? "backspace" : ["Delete", "c", "C"].includes(event.key) ? "clear" : event.key;
      if (!/^[0-9.+*/%=\-]$/.test(key) && !["clear", "backspace"].includes(key) || panel.querySelector("[data-calculator-body]").hidden) return;
      event.preventDefault(); event.stopPropagation(); model.press(key); update();
    });
    const handle = panel.querySelector("[data-calculator-drag]");
    handle.addEventListener("pointerdown", event => {
      if (event.button !== 0) return; sync(); if (!panel || panel.inert) return;
      handle.focus({ preventScroll: true }); drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: position.x, top: position.y };
      handle.setPointerCapture(event.pointerId); panel.classList.add("is-dragging"); event.preventDefault();
    });
    handle.addEventListener("pointermove", event => {
      if (drag?.id !== event.pointerId || !panel) return;
      positionPanel({ x: drag.left + event.clientX - drag.x, y: drag.top + event.clientY - drag.y });
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) handle.addEventListener(name, () => { drag = null; panel?.classList.remove("is-dragging"); });
    observer = new MutationObserver(sync);
    for (const id of ["app", "modalRoot"]) { const node = document.getElementById(id); if (node) observer.observe(node, { childList: true, subtree: true }); }
    window.addEventListener("resize", resize); handle.focus({ preventScroll: true }); sync(); return true;
  }
  return { Calculator, open, close, sync };
});
