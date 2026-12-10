"use strict";
// Loaded only by the offline synthetic form-authoring test window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('formAuthoringTest', { request: (action, key, input, actor) => ipcRenderer.invoke('form-authoring-test', action, key, input, actor) });
