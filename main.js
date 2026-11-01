const { app, BrowserWindow, dialog, ipcMain, safeStorage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const http = require("node:http");
const { spawn } = require("node:child_process");
const { registerSmpePdf } = require("./smpe-pdf");
const { registerSystemLogExports } = require("./system-logs-export");
const { registerSmpeHistoryExports } = require("./smpe-history-export");
const { registerAppointmentHistoryExports } = require("./appointment-history-export");
const { registerClinicReportExports } = require("./clinic-reports-export");
const { registerPatientRecordsExports } = require("./patient-records-export");
const { registerPatientAccountsExports } = require("./patient-accounts-export");
const { registerQueueHistoryExports } = require("./queue-history-export");
const { registerQueueDetailPdf } = require("./queue-detail-pdf");
const { registerAccountSession } = require("./desktop-account-session");
const { registerTawkDashboard } = require("./desktop-tawk");

if (require("electron-squirrel-startup")) app.quit();

let apiProcess = null;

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

function getRuntimeConfig() {
  return {
    apiBaseUrl:
      process.env.ALPHASTAR_API_BASE_URL ||
      process.env.API_BASE_URL ||
      "http://127.0.0.1:4100/api",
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
  const apiBaseUrl =
    process.env.ALPHASTAR_API_BASE_URL ||
    process.env.API_BASE_URL ||
    "http://127.0.0.1:4100/api";

  try {
    const url = new URL(apiBaseUrl);
    if (!["127.0.0.1", "localhost"].includes(url.hostname)) return "";
    url.pathname = `${url.pathname.replace(/\/+$/, "")}/health`;
    url.search = "";
    return url.toString();
  } catch {
    return "";
  }
}

function requestOk(url, timeoutMs = 1600) {
  return new Promise((resolve) => {
    if (!url) {
      resolve(false);
      return;
    }

    const request = http.get(url, (response) => {
      response.resume();
      resolve(response.statusCode >= 200 && response.statusCode < 300);
    });

    request.setTimeout(timeoutMs, () => {
      request.destroy();
      resolve(false);
    });
    request.on("error", () => resolve(false));
  });
}

function findApiServerScript() {
  const candidates = [
    path.join(__dirname, "backend", "src", "server.js"),
    path.join(process.resourcesPath || "", "backend", "src", "server.js"),
    path.join(__dirname, "..", "alphastar-mobile", "backend", "src", "server.js"),
    path.join(
      __dirname,
      "..",
      "alphastar-mobile",
      "alphastar-mobile",
      "backend",
      "src",
      "server.js",
    ),
    path.join(process.cwd(), "..", "alphastar-mobile", "backend", "src", "server.js"),
  ];

  return candidates.find((candidate) => candidate && fs.existsSync(candidate));
}

async function ensureLocalApiRunning() {
  const healthUrl = localApiHealthUrl();
  if (!healthUrl || (await requestOk(healthUrl))) return;

  const serverScript = findApiServerScript();
  if (!serverScript) return;

  const backendDir = path.dirname(path.dirname(serverScript));
  const nodeCommand = process.env.npm_node_execpath || process.env.NODE || "node";

  apiProcess = spawn(nodeCommand, [serverScript], {
    cwd: backendDir,
    detached: false,
    env: {
      ...process.env,
      PORT: new URL(healthUrl).port || "80",
    },
    stdio: "ignore",
    windowsHide: true,
  });
  let startupFailed = false;
  apiProcess.once("error", () => { startupFailed = true; });
  apiProcess.once("exit", () => { startupFailed = true; });
  apiProcess.unref();

  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await requestOk(healthUrl, 800)) return;
    if (startupFailed) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

const createWindow = () => {
  let allowClose = false;
  const mainWindow = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 860,
    minHeight: 620,
    backgroundColor: "#eefaf7",
    title: "Alpha Star Clinic",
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

  registerAccountSession({ app, ipcMain, safeStorage }, mainWindow);
  registerTawkDashboard({ ipcMain, shell: require("electron").shell }, mainWindow);
  mainWindow.loadFile(path.join(__dirname, "src", "index.html"));
  registerSmpePdf({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerSystemLogExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerSmpeHistoryExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerAppointmentHistoryExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerClinicReportExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
  registerPatientRecordsExports({ ipcMain, BrowserWindow, dialog }, mainWindow);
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
      title: "Exit Alpha Star Clinic",
      message: "Exit Alpha Star Clinic?",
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
  if (apiProcess && !apiProcess.killed) {
    apiProcess.kill();
  }
});

app.on("window-all-closed", () => process.platform !== "darwin" && app.quit());
