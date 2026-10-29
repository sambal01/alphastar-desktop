// Actual sign-in form/handlers, synthetic tokens and blocked network only.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1024, height: 900,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "staff-pin-ui-test" } });
  win.webContents.session.webRequest.onBeforeRequest((details, cb) => cb({ cancel: !/^(file|data):/.test(details.url) }));
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    const result = await win.webContents.executeJavaScript("(" + (async function () {
      const check = (value, message) => { if (!value) throw new Error(message); };
      const pause = () => new Promise(resolve => setTimeout(resolve, 30));
      document.querySelector("#introSplash")?.remove();
      activeAccountUid = "synthetic-admin";
      Object.assign(state, { screen: "otp", role: "admin", pinConfigured: true,
        firebase: { uid: "synthetic-admin", email: "admin@example.invalid", idToken: "synthetic-token", refreshToken: "synthetic-refresh", expiresAt: Date.now() + 3600000 } });
      const calls = []; let unlocked = 0;
      AlphaFirebase.verifyStaffTwoFactor = async (_, __, pin) => {
        calls.push("verify"); if (pin !== "012346") throw new Error("Incorrect PIN. Please try again.");
        return { deviceId: "synthetic-device", sessionId: "synthetic-session" };
      };
      AlphaFirebase.createStaffPin = async (_, pin, confirmPin) => {
        check(pin === confirmPin, "Confirmed PIN is sent"); calls.push("create"); return { configured: true };
      };
      refreshCanonicalOwnProfile = async () => {}; loadFirebaseData = async () => true;
      startSession = () => { unlocked++; state.screen = "app"; };
      const loginStyles = getComputedStyle(document.querySelector(".auth-card"));
      const loginLayout = { width: loginStyles.width, padding: loginStyles.padding, borderRadius: loginStyles.borderRadius, background: loginStyles.backgroundColor, shadow: loginStyles.boxShadow };
      renderOtp();
      const pinStyles = getComputedStyle(document.querySelector(".pin-card"));
      const pinLayout = { width: pinStyles.width, padding: pinStyles.padding, borderRadius: pinStyles.borderRadius, background: pinStyles.backgroundColor, shadow: pinStyles.boxShadow };
      check(JSON.stringify(loginLayout) === JSON.stringify(pinLayout), "PIN card shares the actual login card size and surface");
      check(document.querySelector(".pin-card .pin-footer"), "Account switch stays inside the compact PIN card");
      check(!document.querySelector("#resendOtp") && !document.querySelector("#countdown") && !document.querySelector("#otpSendStatus"), "No email/resend/countdown");
      check(document.querySelector("#staffLoginPin").type === "password", "PIN is masked");
      const input = document.querySelector("#staffLoginPin");
      check(document.querySelectorAll(".pin-slot").length === 6 && document.querySelectorAll(".pin-slot.current").length === 1, "Six boxes show one focused entry position: " + JSON.stringify({ slots: document.querySelectorAll(".pin-slot").length, current: document.querySelectorAll(".pin-slot.current").length, focus: document.activeElement?.id, inert: input.form.inert, disabled: input.disabled }));
      check(document.querySelector(".pin-slot.current").dataset.pinSlot === "0", "An empty entry starts in the first box");
      input.value = "a01z2"; input.dispatchEvent(new Event("input", { bubbles: true }));
      check(input.value === "012" && document.querySelectorAll(".pin-slot.filled").length === 3, "Typing or pasting keeps only numeric PIN characters");
      check(document.querySelector(".pin-slot.current").dataset.pinSlot === "3", "The next empty box is active after typing");
      check([...document.querySelectorAll(".pin-slot")].every(slot => !/[0-9]/.test(slot.textContent)), "PIN box content never reveals typed digits");
      const secondBox = document.querySelector('[data-pin-slot="1"]'), secondRect = secondBox.getBoundingClientRect();
      secondBox.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, clientX: secondRect.left + secondRect.width / 2, clientY: secondRect.top + secondRect.height / 2 }));
      check(document.activeElement === input && input.selectionStart === 1 && input.selectionEnd === 2 && document.querySelector(".pin-slot.current").dataset.pinSlot === "1", "Clicking a filled box selects its masked digit for replacement");
      input.setSelectionRange(1, 1); input.dispatchEvent(new Event("select"));
      check(document.querySelector(".pin-slot.current").dataset.pinSlot === "1", "The active box follows caret navigation");
      input.setSelectionRange(2, 2); input.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
      check(document.querySelector(".pin-slot.current").dataset.pinSlot === "2", "Keyboard movement keeps the visual caret in sync");
      document.querySelector("[data-pin-logout]").focus();
      // An offscreen BrowserWindow updates activeElement without native window focus events.
      input.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: document.activeElement }));
      check(document.querySelectorAll(".pin-slot.current").length === 0, "Inactive PIN entry has no false focused box");
      input.focus(); input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true }));
      input.value = "012345"; document.querySelector("#otpForm").requestSubmit(); await pause();
      check(unlocked === 0 && document.querySelector("#otpError").textContent.includes("Incorrect PIN"), "Wrong PIN cannot enter workspace");
      check(document.activeElement === input && input.value === "", "Wrong PIN immediately clears and refocuses input");
      check(document.querySelectorAll(".pin-slot.filled").length === 0 && document.querySelector(".pin-slot.current")?.dataset.pinSlot === "0", "A rejected PIN resets all boxes and is ready to retype");
      input.value = "012346"; document.querySelector("#otpForm").requestSubmit(); await pause();
      check(unlocked === 1 && state.firebase.desktopTwoFactor === true, "Correct PIN unlocks");
      const stored = JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } });
      check(!stored.includes("012345") && !stored.includes("012346"), "PINs are never saved in browser storage");
      state.screen = "otp"; state.pinConfigured = false; renderOtp();
      document.querySelector("#staffLoginPin").value = "012346";
      document.querySelector("#staffLoginConfirmPin").value = "654321";
      document.querySelector("#otpForm").requestSubmit(); await pause();
      check(!calls.includes("create") && document.querySelector("#otpError").textContent.includes("match"), "Confirmation mismatch prevents setup");
      document.querySelector("#staffLoginConfirmPin").value = "012346";
      document.querySelector("#otpForm").requestSubmit(); await pause();
      check(calls.filter(call => call === "create").length === 1 && unlocked === 2, "Setup creates PIN once then verifies");
      const drafts = safeFormDraftValues({ elements: [
        { name: "name", type: "text", value: "Synthetic" }, { name: "pin", type: "text", value: "012346" },
        { name: "confirmPin", type: "password", value: "012346" }, { name: "currentPin", type: "text", value: "012345" }] });
      check(Object.keys(drafts).join() === "name", "PIN is excluded even if password visibility/type changes");
      state.screen = "otp"; state.pinConfigured = true; renderOtp();
      return { unlocked, checks: calls.filter(call => call === "verify").length };
    }).toString() + ")()");
    assert.equal(result.unlocked, 2); assert.equal(result.checks, 3);
    const output = path.join(__dirname, "../out/staff-pin-qa"); fs.mkdirSync(output, { recursive: true });
    await win.webContents.executeJavaScript("renderOtp(); document.querySelector('#otpError').textContent=''; new Promise(resolve=>setTimeout(resolve,100))");
    const logo = await win.webContents.executeJavaScript("({src:document.images[0]?.getAttribute('src'), width:document.images[0]?.naturalWidth, complete:document.images[0]?.complete})");
    assert.ok(logo.width > 0, "PIN logo must load: " + JSON.stringify(logo));
    const boxes = await win.webContents.executeJavaScript("(() => { const input=document.querySelector('#staffLoginPin'); input.focus(); input.value='012'; updateDesktopPinEntry(input); const result={slots:document.querySelectorAll('.pin-slot').length,filled:document.querySelectorAll('.pin-slot.filled').length,current:document.querySelector('.pin-slot.current')?.dataset.pinSlot,count:document.querySelector('#pinCount').textContent,active:document.activeElement.id}; input.value=''; updateDesktopPinEntry(input); return result; })()");
    assert.deepEqual(boxes, { slots: 6, filled: 3, current: "3", count: "3 of 6 digits entered", active: "staffLoginPin" });
    for (const size of [[1024, 900], [860, 620], [390, 844], [320, 640]]) {
      win.setContentSize(...size);
      await win.webContents.executeJavaScript("new Promise(resolve=>setTimeout(resolve,100))");
      const layout = await win.webContents.executeJavaScript("(() => { const slots=[...document.querySelectorAll('.pin-slot')], rects=slots.map(slot=>slot.getBoundingClientRect()), styles=slots.map(slot=>getComputedStyle(slot)); return {six:slots.length===6,square:rects.every(rect=>Math.abs(rect.width-rect.height)<1),sized:rects.every(rect=>rect.width>=24&&rect.width<=50),roundedBoxes:styles.every(style=>parseFloat(style.borderTopLeftRadius)<=8&&parseFloat(style.borderTopLeftRadius)>0),outlined:styles.every(style=>style.borderTopStyle==='solid'&&parseFloat(style.borderTopWidth)>=1),white:styles.every(style=>style.backgroundColor==='rgb(255, 255, 255)'),aligned:rects.every(rect=>Math.abs(rect.top-rects[0].top)<1),equalGaps:rects.slice(2).every((rect,index)=>Math.abs((rect.left-rects[index+1].right)-(rects[1].left-rects[0].right))<1),fits:rects[0].left>=0&&rects[5].right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth,current:slots.filter(slot=>slot.classList.contains('current')).length===1,onlyCurrentHighlighted:styles.slice(1).every(style=>style.borderTopColor===styles[1].borderTopColor)&&styles[0].borderTopColor!==styles[1].borderTopColor}; })()");
      assert.deepEqual(layout, { six: true, square: true, sized: true, roundedBoxes: true, outlined: true, white: true, aligned: true, equalGaps: true, fits: true, current: true, onlyCurrentHighlighted: true }, "Square PIN boxes fit viewport " + size.join("x"));
      fs.writeFileSync(path.join(output, "pin-boxes-" + size[0] + ".png"), (await win.webContents.capturePage()).toPNG());
    }
    win.setContentSize(1024, 900);
    fs.writeFileSync(path.join(output, "saved-pin-sign-in.png"), (await win.webContents.capturePage()).toPNG());
    console.log("PASS: Six responsive square PIN boxes, focused caret tracking, masked numeric input, real saved-PIN submit, wrong-PIN focus, setup confirmation, successful unlock and no PIN storage. No email/live network.");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
