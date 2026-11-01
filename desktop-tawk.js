"use strict";

function registerTawkDashboard({ ipcMain, shell }, mainWindow) {
  ipcMain.removeHandler("desktop:tawk-dashboard");
  ipcMain.handle("desktop:tawk-dashboard", async event => {
    if (event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame) throw Error("Untrusted chat launcher.");
    await shell.openExternal("https://dashboard.tawk.to/");
    return { ok: true };
  });
}
module.exports = { registerTawkDashboard };
