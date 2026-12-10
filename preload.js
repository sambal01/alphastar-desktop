const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopBridge", {
  getRuntimeInfo: () => ({
    platform: process.platform,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  }),
  getRuntimeConfig: () => ipcRenderer.sendSync("desktop:runtime-config"),
  ensureLocalApi: () => ipcRenderer.invoke("desktop:ensure-local-api"),
  exitApp: () => ipcRenderer.invoke("desktop:exit"),
  openTawkDashboard: () => ipcRenderer.invoke("desktop:tawk-dashboard"),
  downloadSmpePdf: (payload) => ipcRenderer.invoke("desktop:smpe-pdf", payload),
  downloadSystemLogs: (payload) => ipcRenderer.invoke("desktop:system-logs-export", payload),
  downloadSmpeHistory: (payload) => ipcRenderer.invoke("desktop:smpe-history-export", payload),
  exportAppointmentHistory: (payload) => ipcRenderer.invoke("desktop:appointment-history-export", payload),
  exportClinicReport: (payload) => ipcRenderer.invoke("desktop:clinic-report-export", payload),
  outputWorkspaceReport: (payload) => ipcRenderer.invoke("desktop:workspace-report-output", payload),
  exportPatientRecords: (payload) => ipcRenderer.invoke("desktop:patient-records-export", payload),
  exportPatientVisitHistory: (payload) => ipcRenderer.invoke("desktop:patient-visit-history-export", payload),
  exportInventoryStock: (payload) => ipcRenderer.invoke("desktop:inventory-stock-export", payload),
  exportPatientAccounts: (payload) => ipcRenderer.invoke("desktop:patient-accounts-export", payload),
  exportQueueHistory: (payload) => ipcRenderer.invoke("desktop:queue-history-export", payload),
  exportQueueDetailPdf: (payload) => ipcRenderer.invoke("desktop:queue-detail-pdf", payload),
  readPinAccount: () => ipcRenderer.sendSync("desktop:pin-account:read"),
  savePinAccount: (account) => ipcRenderer.sendSync("desktop:pin-account:save", account),
  clearPinAccount: () => ipcRenderer.sendSync("desktop:pin-account:clear"),
});
