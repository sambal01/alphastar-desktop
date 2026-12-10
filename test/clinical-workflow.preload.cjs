"use strict";
const { contextBridge, ipcRenderer } = require("electron");
// Loaded only by the isolated offline test, never by production windows.
contextBridge.exposeInMainWorld("clinicalWorkflowTest", input => ipcRenderer.invoke("clinical-workflow-test", input));
