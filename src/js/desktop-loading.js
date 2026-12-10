(function (root) {
  "use strict";

  const pending = new WeakSet();
  const workspaceRequests = new Map();
  const workspaceProgress = () => root.document?.querySelector("[data-desktop-workspace-loading]");
  let dialogObserver;
  let dialogProgress;

  function run(control, work, scope = control) {
    if (!scope) return work();
    if (pending.has(scope) || (control && pending.has(control))) return;
    pending.add(scope);
    if (control) pending.add(control);
    const generation = workspaceProgress()?.dataset.desktopWorkspaceLoading;

    const release = () => {
      pending.delete(scope);
      if (control) pending.delete(control);
    };
    let result;
    try {
      result = work();
    } catch (error) {
      release();
      throw error;
    }
    if (!result || typeof result.then !== "function") {
      release();
      return result;
    }

    const previousBusy = control?.getAttribute?.("aria-busy");
    const markBusy = control?.isConnected && previousBusy !== "true";
    if (markBusy) control.setAttribute("aria-busy", "true");
    const finishLoading = generation == null ? null : beginWorkspaceLoad(generation);
    return Promise.resolve(result).finally(() => {
      finishLoading?.();
      release();
      if (markBusy && control.getAttribute("aria-busy") === "true") {
        if (previousBusy === null) control.removeAttribute("aria-busy");
        else control.setAttribute("aria-busy", previousBusy);
      }
    });
  }

  function syncWorkspaceProgress() {
    const status = workspaceProgress();
    const busy = status && isWorkspaceLoading(status.dataset.desktopWorkspaceLoading);
    if (!busy) {
      if (status) status.hidden = true;
      dialogObserver?.disconnect();
      dialogObserver = null;
      dialogProgress?.remove();
      return;
    }

    const modalRoot = root.document.getElementById?.("modalRoot");
    if (modalRoot && !dialogObserver) {
      dialogObserver = new root.MutationObserver(syncWorkspaceProgress);
      dialogObserver.observe(modalRoot, { childList: true, subtree: true });
    }
    const dialogs = modalRoot?.querySelectorAll('[aria-modal="true"]:is([role="dialog"], [role="alertdialog"])');
    const dialog = dialogs?.[dialogs.length - 1];
    status.hidden = Boolean(dialog);
    if (!dialog) {
      dialogProgress?.remove();
      return;
    }

    if (!dialogProgress) {
      dialogProgress = root.document.createElement("div");
      dialogProgress.className = "desktop-workspace-loading desktop-dialog-loading";
      dialogProgress.setAttribute("role", "progressbar");
      dialogProgress.setAttribute("aria-label", "Loading");
    }
    if (dialogProgress.parentElement !== dialog) dialog.prepend(dialogProgress);
  }

  function isWorkspaceLoading(generation) {
    return Boolean(workspaceRequests.get(String(generation))?.size);
  }

  function beginWorkspaceLoad(generation = workspaceProgress()?.dataset.desktopWorkspaceLoading) {
    if (generation == null) return;
    const key = String(generation);
    const request = {};
    const requests = workspaceRequests.get(key) || new Set();
    requests.add(request);
    workspaceRequests.set(key, requests);
    syncWorkspaceProgress();
    return () => {
      requests.delete(request);
      if (!requests.size && workspaceRequests.get(key) === requests) workspaceRequests.delete(key);
      syncWorkspaceProgress();
    };
  }

  root.AlphaDesktopLoading = { run, beginWorkspaceLoad, isWorkspaceLoading, syncWorkspaceProgress };
})(globalThis);
