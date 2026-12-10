const { app, BrowserWindow, dialog, ipcMain, safeStorage, utilityProcess } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const http = require("node:http");
const { spawn } = require("node:child_process");
const { registerSmpePdf } = require("./smpe-pdf");
const { registerSystemLogExports } = require("./system-logs-export");
const { registerSmpeHistoryExports } = require("./smpe-history-export");
const { registerAppointmentHistoryExports } = require("./appointment-history-export");
const { registerClinicReportExports } = require("./clinic-reports-export");
const { registerWorkspaceReports } = require("./workspace-reports-output");
const { registerPatientRecordsExports } = require("./patient-records-export");
const { registerPatientVisitHistoryExport } = require("./patient-visit-history-export");
const { registerInventoryStockExports } = require("./inventory-stock-export");
const { registerPatientAccountsExports } = require("./patient-accounts-export");
const { registerQueueHistoryExports } = require("./queue-history-export");
const { registerQueueDetailPdf } = require("./queue-detail-pdf");
const { registerAccountSession } = require("./desktop-account-session");
const { registerTawkDashboard } = require("./desktop-tawk");

if (require("electron-squirrel-startup")) app.quit();

let apiProcess = null;
let apiStartup = null;
let isQuitting = false;

const defaultUserData = path.join(app.getPath("appData"), "Alpha Star");
if (app.isPackaged && app.getPath("userData") === defaultUserData) {
  const previousUserData = path.join(app.getPath("appData"), "Alpha Star Clinic");
  fs.mkdirSync(previousUserData, { recursive: true });
  app.setPath("userData", previousUserData);
  if (app.getPath("sessionData") === defaultUserData) app.setPath("sessionData", previousUserData);
}
if (process.platform === "win32") app.setAppUserModelId("com.squirrel.alphastar_clinic.AlphaStarClinic");

function loadEnvFile() {
  const candidatePaths = [
    path.join(__dirname, ".env"),
    path.join(process.cwd(), ".env"),
    path.join(path.dirname(process.execPath || ""), ".env"),
    app?.getPath ? path.join(app.getPath("userData"), ".env") : "",
  ].filter(Boolean);
  const envPath = candidatePaths.find((candidate) => fs.existsSync(candidate));
  if (!envPath) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) return;
    const [key, ...parts] = trimmed.split("=");
    const value = parts.join("=").trim().replace(/^["']|["']$/g, "");
    if (key && process.env[key] === undefined) process.env[key] = value;
  });
}

loadEnvFile();

const hostedApiBaseUrl = "https://alphastar-staff-api.onrender.com/api";
const localApiBaseUrl = "http://127.0.0.1:4100/api";
const explicitApiBaseUrl = process.env.ALPHASTAR_API_BASE_URL || process.env.API_BASE_URL;
const localStaffConfig = process.env.ALPHASTAR_STAFF_CONFIG_FILE;
const hasLocalStaffBackend = localStaffConfig && fs.existsSync(localStaffConfig);

function getRuntimeConfig() {
  const authApiBaseUrl = explicitApiBaseUrl || (app.isPackaged ? hostedApiBaseUrl : localApiBaseUrl);
  return {
    apiBaseUrl: explicitApiBaseUrl || (hasLocalStaffBackend ? localApiBaseUrl : authApiBaseUrl),
    authApiBaseUrl,
    firebase: {
      apiKey: process.env.FIREBASE_API_KEY || "",
      appId: process.env.FIREBASE_APP_ID || "",
      authDomain: process.env.FIREBASE_AUTH_DOMAIN || "",
      databaseURL: process.env.FIREBASE_DATABASE_URL || "",
      messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "",
      projectId: process.env.FIREBASE_PROJECT_ID || "",
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "",
    },
  };
}

function localApiHealthUrl() {
  try {
    const url = new URL(getRuntimeConfig().apiBaseUrl);
    if (url.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(url.hostname)) return null;
    url.pathname = url.pathname.replace(/\/+$/, "") + "/health";
    url.search = "";
    return url;
  } catch {
    return null;
  }
}

function checkDesktopApi(url) {
  return new Promise((resolve) => {
    const request = http.get(url, (response) => {
      response.on("error", () => resolve(false));
      if (response.statusCode !== 200) {
        response.resume();
        resolve(false);
        return;
      }

      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        body += chunk;
        if (body.length > 4096) request.destroy();
      });
      response.on("end", () => {
        try {
          const health = JSON.parse(body);
          resolve(health?.ok === true && health.service === "alphastar-desktop-backend");
        } catch {
          resolve(false);
        }
      });
    });
    const timer = setTimeout(() => {
      request.destroy();
      resolve(false);
    }, 1000);
    request.on("error", () => resolve(false));
    request.on("close", () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

async function startLocalApi(healthUrl) {
  if (await checkDesktopApi(healthUrl)) return true;
  if (isQuitting) return false;

  if (!apiProcess) {
    const backendDir = path.join(app.isPackaged ? process.resourcesPath : __dirname, "backend");
    const serverScript = path.join(backendDir, "src", "server.js");
    if (!fs.existsSync(serverScript)) return false;

    const options = {
      cwd: backendDir,
      env: {
        ...process.env,
        PORT: healthUrl.port || "80",
        ...(app.isPackaged ? { ALPHASTAR_BACKEND_HOST: "127.0.0.1" } : {}),
      },
      stdio: "ignore",
    };
    const child = app.isPackaged
      ? utilityProcess.fork(serverScript, [], options)
      : spawn(process.env.npm_node_execpath || process.env.NODE || "node", [serverScript], {
        ...options,
        windowsHide: true,
      });
    apiProcess = child;
    const clearChild = () => {
      if (apiProcess === child) apiProcess = null;
    };
    child.once("exit", clearChild);
    if (!app.isPackaged) child.once("error", clearChild);
  }

  const deadline = Date.now() + 12000;
  while (apiProcess && !isQuitting && Date.now() < deadline) {
    if (await checkDesktopApi(healthUrl)) return true;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return !isQuitting && await checkDesktopApi(healthUrl);
}

function ensureLocalApiRunning() {
  const healthUrl = localApiHealthUrl();
  if (!healthUrl) return Promise.resolve(true);
  apiStartup ||= startLocalApi(healthUrl).catch(() => false).finally(() => { apiStartup = null; });
  return apiStartup;
}

const createWindow = () => {
  let allowClose = false;
  const mainWindow = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 860,
    minHeight: 620,
    backgroundColor: "#eefaf7",
    title: "Alpha Star",
    fullscreen: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      // Keep the inactivity deadline running while minimized. Resume also
      // checks wall-clock time in case the computer itself was asleep.
      backgroundThrottling: false,
    },
  });

  mainWindow.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown" || input.key !== "F11") return;
    event.preventDefault();
    if (!input.isAutoRepeat) mainWindow.setFullScreen(!mainWindow.isFullScreen());
  });
  registerAccountSession({ app, ipcMain, safeStorage }, mainWindow);
  registerTawkDashboard({ ipcMain, shell: require("electron").shell }, mainWindow);
  mainWindow.loadFile(path.join(__dirname, "src", "index.html"));
  registerSmpePdf({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerSystemLogExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerSmpeHistoryExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerAppointmentHistoryExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerClinicReportExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerWorkspaceReports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerPatientRecordsExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerPatientVisitHistoryExport({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerInventoryStockExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerPatientAccountsExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerQueueHistoryExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerQueueDetailPdf({ ipcMain, BrowserWindow, dialog }, mainWindow);

  mainWindow.on("close", async (event) => {
    if (allowClose) return;
    event.preventDefault();
    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      buttons: ["Exit", "Cancel"],
      defaultId: 1,
      cancelId: 1,
      title: "Exit Alpha Star",
      message: "Exit Alpha Star?",
      detail:
        "Any saved clinic data will remain available the next time you open the application.",
      noLink: true,
    });
    if (result.response === 0) {
      allowClose = true;
      mainWindow.close();
    }
  });

  ipcMain.removeHandler("desktop:exit");
  ipcMain.handle("desktop:exit", () => {
    allowClose = true;
    mainWindow.close();
  });

  ipcMain.removeHandler("desktop:ensure-local-api");
  ipcMain.handle("desktop:ensure-local-api", (event) => {
    if (event.sender !== mainWindow.webContents || event.senderFrame !== event.sender.mainFrame) return false;
    return ensureLocalApiRunning();
  });
};

ipcMain.on("desktop:runtime-config", (event) => {
  event.returnValue = getRuntimeConfig();
});

app.whenReady().then(async () => {
  await ensureLocalApiRunning();
  createWindow();
  app.on(
    "activate",
    () => BrowserWindow.getAllWindows().length === 0 && createWindow(),
  );
});

app.on("before-quit", () => {
  isQuitting = true;
  apiProcess?.kill();
});

app.on("window-all-closed", () => process.platform !== "darwin" && app.quit());
