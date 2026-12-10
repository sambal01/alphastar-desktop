// Real form, event handlers and manual-save flow; isolated storage, blocked network.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 900,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "profile-staged-save-test-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, argument) => win.webContents.executeJavaScript("Promise.resolve().then(() => (" + fn.toString() + ")(" + JSON.stringify(argument) + ")).catch(error => { throw new Error(error.stack); })");
  const output = path.join(__dirname, "../out/account-access-qa"); fs.mkdirSync(output, { recursive: true });
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove();
      activeAccountUid = "synthetic-profile-admin";
      Object.assign(state, { screen: "app", role: "admin", page: "access", filter: "profile", subview: "list", selectedId: null, screenTransition: "", pinConfigured: true, pinVerifying: false,
        firebase: { uid: activeAccountUid, role: "admin", email: "admin@example.invalid", idToken: "synthetic-token", refreshToken: "synthetic-refresh", expiresAt: Date.now() + 3600000, desktopTwoFactor: true } });
      Object.assign(data.adminProfile, { name: "Synthetic Admin", email: "admin@example.invalid", contact: "09123456789", address: "Fictional clinic", accountId: "ADM-TEST" });
      ensureFirebaseSession = async () => true; startRealtimeSync = () => {}; persistFirebaseSession = session => { state.firebase = session; };
      const pending = {}, calls = [], verifications = [];
      AlphaFirebase.verifyStaffPassword = async (_email, current) => {
        verifications.push('password');
        if (current !== 'SyntheticOld123!') throw new Error('Invalid credentials');
        return { verified: true };
      };
      AlphaFirebase.verifyStaffPin = async (_token, current) => {
        verifications.push('pin');
        if (current !== '012345') throw new Error('Incorrect PIN. Please try again.');
        return { verified: true };
      };
      AlphaFirebase.startStaffTwoFactor = async () => { calls.push("status"); return { configured: true }; };
      AlphaFirebase.changeStaffPin = async () => { calls.push("pin"); return new Promise(resolve => { pending.pin = () => resolve({ configured: true }); }); };
      AlphaFirebase.changePassword = async () => { calls.push("password"); return new Promise(resolve => { pending.password = () => resolve({ idToken: "synthetic-new-token", expiresIn: 3600 }); }); };
      applyProfileFormData = async values => { calls.push("details"); return new Promise(resolve => { pending.details = () => { Object.assign(activeProfile(), values); resolve(true); }; }); };
      const check = (value, message) => { if (!value) throw new Error(message); };
      const form = () => document.querySelector("#profileForm");
      const fill = values => { for (const [name, value] of Object.entries(values)) { const input = form().elements.namedItem(name); input.value = value; input.dispatchEvent(new Event("input", { bubbles: true })); } };
      const passwords = { currentPassword: "SyntheticOld123!", newPassword: "SyntheticNew456!", confirmPassword: "SyntheticNew456!" };
      const pins = { currentPin: "012345", pin: "054321", confirmPin: "054321" };
      const confirm = async section => {
        const button = form().querySelector('[data-profile-action="' + section + '"]'); button.click();
        for (let i = 0; i < 100 && button.hasAttribute('aria-busy'); i++) await new Promise(resolve => setTimeout(resolve, 10));
      };
      const iconPositions = () => [...document.querySelectorAll('.nav-list i, #profileForm .eye-btn')].map(node => {
        const box = node.getBoundingClientRect(), parent = node.closest('#profileForm')?.getBoundingClientRect();
        const style = getComputedStyle(node), wrap = node.parentElement.getBoundingClientRect();
        return { node, x: box.x - (parent?.x || 0), y: box.y - (parent?.y || 0), width: box.width, height: box.height, info: [node.outerHTML, style.top, style.bottom, style.transform, wrap.height, node.closest('[data-profile-section]')?.getBoundingClientRect().height] };
      });
      const checkIcons = before => {
        const after = iconPositions(); check(after.length === before.length, 'Icon count stays stable');
        before.forEach((item, index) => {
          check(item.node === after[index].node, 'Icons are not replaced by a refresh');
          for (const key of ['x', 'y', 'width', 'height']) check(Math.abs(item[key] - after[index][key]) < .25, 'Icon ' + index + ' ' + key + ' stays fixed: ' + item[key] + ' to ' + after[index][key] + ' ' + JSON.stringify([item.info, after[index].info]));
        });
      };
      window.__profileQa = { pending, calls, verifications, check, form, fill, passwords, pins, confirm, iconPositions, checkIcons };
      render();
      check(form().dataset.saveMode === "manual" && !form().querySelector('[data-profile-action="details"]'), "Update Profile uses a manual footer, not its previous button");
      check(form().querySelector('.account-security-title').textContent === 'Security Settings', "Security Settings heads the credential fields");
    });
    await evaluate(async () => {
      const q = window.__profileQa;
      const saveDisabled = () => q.form().querySelector('[data-profile-save]').disabled;
      q.check(saveDisabled() && q.form().querySelector('[data-profile-save]').getAttribute('aria-disabled') === 'true', 'Untouched profile cannot be saved');
      q.form().querySelector('[data-toggle-password]').click();
      q.check(saveDisabled(), 'Showing a password is not an account edit');
      q.form().querySelector('[data-toggle-password]').click();
      q.check(await submitProfileChanges(q.form()) === false && q.calls.length === 0, 'Programmatic unchanged submission also does not write');
      for (const name of ['name', 'contact', 'address']) {
        const saved = q.form().elements.namedItem(name).value;
        q.fill({ [name]: saved + ' edited' }); q.check(!saveDisabled() && state.formDirty, name + ' edits enable Save');
        q.fill({ [name]: saved }); q.check(saveDisabled() && !state.formDirty, 'Reverting ' + name + ' disables Save again');
      }
      q.fill({ name: ' Synthetic Admin ' }); q.check(saveDisabled(), 'Whitespace alone is not a profile update');
      q.fill({ name: 'Synthetic Admin' });
      const address = q.form().elements.namedItem('address');
      address.value = 'Changed using autofill'; address.dispatchEvent(new Event('change', { bubbles: true }));
      q.check(!saveDisabled(), 'Change events also refresh Save'); q.fill({ address: 'Fictional clinic' });
      for (const name of [...Object.keys(q.passwords), ...Object.keys(q.pins)]) {
        q.fill({ [name]: ({ ...q.passwords, ...q.pins })[name] }); q.check(!saveDisabled(), name + ' enables Save');
        q.fill({ [name]: '' }); q.check(saveDisabled(), 'Clearing ' + name + ' disables Save');
      }
      q.fill({ address: 'Restored personal draft' }); saveFormDraft(q.form()); render();
      await new Promise(resolve => setTimeout(resolve, 30));
      q.check(q.form().elements.namedItem('address').value === 'Restored personal draft' && !saveDisabled(), 'Restored drafts enable Save on the new form');
      q.form().querySelector('[data-profile-cancel]').click();
      q.check(saveDisabled() && !state.formDirty, 'Cancel resets restored draft and disables Save');
      for (const [value, count] of [["", 0], ["abcdefgh", 1], ["Abcd1234", 3], ["Abcd123!", 4], ["", 0]]) {
        q.fill({ newPassword: value }); q.check(q.form().querySelectorAll('[data-profile-password-rule].met').length === count, 'Typing refreshes all four password rules');
      }
      q.fill({ ...q.passwords, ...q.pins, name: 'Uncommitted Admin' });
      for (const section of ['password', 'pin']) {
        const name = section === 'password' ? 'currentPassword' : 'currentPin';
        q.fill({ [name]: section === 'password' ? 'WrongCurrent123!' : '999999' });
        await q.confirm(section);
        const panel = q.form().querySelector('[data-profile-section="' + section + '"]');
        q.check(panel.dataset.confirmed === 'false' && panel.querySelector('[data-profile-confirm-status]').classList.contains('error'), 'Wrong ' + section + ' is rejected, not Verified');
        q.check(!q.form().querySelector('[data-profile-action="' + section + '"]').disabled, 'Wrong credentials can be corrected');
        q.fill({ [name]: ({ ...q.passwords, ...q.pins })[name] });
      }
      for (const section of ['password', 'pin']) {
        const action = q.form().querySelector('[data-profile-action="' + section + '"]'); await q.confirm(section);
        q.check(action.textContent.trim() === 'Verified' && action.getAttribute('aria-pressed') === 'true' && action.disabled, 'Confirm shows its verified state');
      }
      await new Promise(resolve => setTimeout(resolve, 1200));
      q.check(q.calls.length === 0 && activeProfile().name === 'Synthetic Admin', 'Confirm and old autosave delays never commit staged changes');
      const input = q.form().elements.pin, eye = input.closest('.input-wrap').querySelector('[data-toggle-password]'); eye.click(); q.check(input.type === 'text', 'PIN eye still reveals the entered value');
      q.form().querySelector('[data-profile-cancel]').click();
      q.check(q.calls.length === 0 && !state.formDirty, 'Cancel sends no writes and clears the dirty state');
      q.check(saveDisabled(), 'Cancel disables Save until another edit');
      q.check(q.form().elements.name.value === 'Synthetic Admin', 'Cancel restores saved personal details');
      q.check([...q.form().querySelectorAll('[data-profile-action]')].every(button => !button.disabled && button.textContent.trim() === 'Confirm' && button.querySelector('.fa-check')), 'Cancel resets both checks and restores their icons');
      q.check([...q.form().querySelectorAll('.password-field input')].every(field => field.value === '' && field.type === 'password'), 'Cancel clears and hides password and PIN values');
      await new Promise(resolve => setTimeout(resolve, 1200)); q.check(q.calls.length === 0, 'A canceled draft never autosaves later');
      const key = formDraftKey(q.form()); q.check(!readFormDraftStore()[key], 'Cancel removes the stored personal draft');
      q.fill({ ...q.passwords, ...q.pins, name: 'Edited Synthetic Admin' });
      q.form().querySelector('[data-profile-save]').click(); await new Promise(resolve => setTimeout(resolve, 30));
      q.check(q.calls.length === 0, 'Save rejects unconfirmed credentials');
      await q.confirm('password'); await q.confirm('pin');
      q.fill({ pin: '065432', confirmPin: '065432' });
      q.check(q.form().querySelector('[data-profile-action="pin"]').textContent.trim() === 'Confirm', 'Editing a checked PIN invalidates that check');
      q.check(q.form().querySelector('[data-profile-action="password"]').textContent.trim() === 'Verified', 'PIN edits do not invalidate the password check');
      q.form().querySelector('[data-profile-save]').click(); await new Promise(resolve => setTimeout(resolve, 30)); q.check(q.calls.length === 0, 'Save rejects an invalidated check');
      await q.confirm('pin');
      await document.fonts.ready;
      document.querySelector('#toastRegion').replaceChildren();
      q.form().querySelector('.profile-save-actions').scrollIntoView({ block: 'end', behavior: 'instant' });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      q.beforeSaveIcons = q.iconPositions(); q.savedForm = q.form(); q.savedShell = document.querySelector('.app-shell');
    });
    fs.writeFileSync(path.join(output, "profile-confirmed-ready-1280.png"), (await win.webContents.capturePage()).toPNG());
    await evaluate(async () => {
      const q = window.__profileQa, form = q.form(); form.querySelector('[data-profile-save]').click(); form.querySelector('[data-profile-save]').click();
      for (let i = 0; i < 100 && !q.pending.pin; i++) await new Promise(resolve => setTimeout(resolve, 20));
      q.check(q.pending.pin && q.calls.join(',') === 'status,pin', 'Only Save starts writes, once');
      q.check(form.querySelector('[data-profile-save]').textContent === 'Saving...' && form.querySelector('[data-profile-cancel]').disabled, 'Only the footer save shows loading and Cancel cannot interrupt a write');
      q.check([...form.querySelectorAll('input')].every(input => input.disabled), 'Staged values cannot be changed during Save');
      q.check([...form.querySelectorAll('[data-profile-action]')].every(button => button.textContent.trim() === 'Verified'), 'Confirm buttons keep verified feedback instead of showing other loading states');
      q.checkIcons(q.beforeSaveIcons);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    fs.writeFileSync(path.join(output, "profile-saving-1280.png"), (await win.webContents.capturePage()).toPNG());
    for (const section of ["pin", "password", "details"]) {
      await evaluate(async section => {
        const q = window.__profileQa;
        for (let i = 0; i < 100 && !q.pending[section]; i++) await new Promise(resolve => setTimeout(resolve, 20));
        q.check(Boolean(q.pending[section]), 'Save reached ' + section); q.pending[section](); delete q.pending[section];
      }, section);
    }
    await evaluate(async () => {
      const q = window.__profileQa;
      for (let i = 0; i < 100 && q.form().dataset.profileBusy; i++) await new Promise(resolve => setTimeout(resolve, 20));
      const form = q.form();
      q.check(!form.dataset.profileBusy && !form.hasAttribute('aria-busy') && !state.formDirty, 'Save clears busy and dirty states');
      q.check(form.querySelector('[data-profile-save]').disabled && form.querySelector('[data-profile-save]').getAttribute('aria-disabled') === 'true', 'Successful save disables Save again');
      q.check([...form.querySelectorAll('input')].every(input => !input.disabled) && !form.querySelector('[data-profile-cancel]').disabled, 'Controls are restored after Save');
      q.check(form.querySelector('.profile-inline-identity h3').textContent === 'Edited Synthetic Admin' && form.querySelector('.avatar').textContent === 'EA', 'Saved details update the centered account identity');
      q.check([...form.querySelectorAll('.password-field input')].every(input => input.value === ''), 'Saved credentials are cleared');
      q.check(form.querySelectorAll('[data-profile-password-rule].met').length === 0, 'Saved passwords reset the checklist');
      q.check(!readFormDraftStore()[formDraftKey(form)], 'No canceled or saved draft remains');
      q.checkIcons(q.beforeSaveIcons);
      render();
      q.check(q.form() === q.savedForm && document.querySelector('.app-shell') === q.savedShell, 'Background refresh keeps the profile and shell mounted after Save');
      q.checkIcons(q.beforeSaveIcons);
      // The same staged behavior is used for a staff account, not only administrators.
      state.role = state.firebase.role = 'staff'; state.firebase.uid = activeAccountUid = 'synthetic-profile-staff';
      Object.assign(activeProfile(), { name: 'Synthetic Staff', email: state.firebase.email, contact: '09123456789', address: 'Fictional clinic' });
      state.pendingRemoteData = null; state.page = 'access'; state.filter = 'profile'; state.screen = 'app'; render();
      q.check(Boolean(q.form()), 'Staff profile renders: ' + JSON.stringify({ screen: state.screen, page: state.page, role: state.role, filter: state.filter, content: document.querySelector('#pageContent')?.textContent.slice(0, 120) }));
      q.check(q.form().querySelector('[data-profile-save]').disabled, 'Unchanged staff profile is also disabled');
      q.fill({ ...q.passwords, ...q.pins });
      q.check(!q.form().querySelector('[data-profile-save]').disabled, 'Staff credential edits enable Save');
      await q.confirm('password'); await q.confirm('pin');
      q.check(q.calls.join(',') === 'status,pin,password,details', 'Staff confirmations also send no writes');
      q.form().querySelector('[data-profile-cancel]').click(); q.check(!state.formDirty && q.form().elements.pin.value === '', 'Staff Cancel also discards staged values');
      q.check(q.form().querySelector('[data-profile-save]').disabled, 'Staff Cancel also disables Save');
    });
    assert.deepEqual(await evaluate(() => window.__profileQa.calls), ["status", "pin", "password", "details"]);
    console.log("PASS: Admin/Staff wrong credentials are rejected before Verified. Confirm never saves; Save revalidates, blocks duplicates and preserves drafts. Eye/sidebar icons retain their exact positions during/after saving and profile refresh. External network blocked.");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
