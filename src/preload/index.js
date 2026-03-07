const { contextBridge, ipcRenderer } = require('electron');

/**
 * Safely expose only the APIs the renderer needs.
 * Never expose the whole ipcRenderer object.
 */
contextBridge.exposeInMainWorld('api', {
    // Auth
    login: (credentials) => ipcRenderer.invoke('auth:login', credentials),
    logout: () => ipcRenderer.invoke('auth:logout'),
    getSession: () => ipcRenderer.invoke('auth:getSession'),

    // Cloud credentials (via Keytar)
    saveCredential: (service, account, password) =>
        ipcRenderer.invoke('keytar:save', { service, account, password }),
    getCredential: (service, account) =>
        ipcRenderer.invoke('keytar:get', { service, account }),
    deleteCredential: (service, account) =>
        ipcRenderer.invoke('keytar:delete', { service, account }),

    // Metrics / storage
    getMetrics: (filters) => ipcRenderer.invoke('metrics:get', filters),
    getAnalytics: () => ipcRenderer.invoke('analytics:get'),
    getAlerts: () => ipcRenderer.invoke('alerts:get'),

    // Settings
    getConfig: () => ipcRenderer.invoke('config:get'),
    saveConfig: (config) => ipcRenderer.invoke('config:save', config),

    // Polling control
    startPolling: () => ipcRenderer.invoke('polling:start'),
    stopPolling: () => ipcRenderer.invoke('polling:stop'),

    // Event listeners (main → renderer)
    onNewMetrics: (cb) => ipcRenderer.on('metrics:new', (_evt, data) => cb(data)),
    onAlertTriggered: (cb) => ipcRenderer.on('alert:triggered', (_evt, data) => cb(data)),
    onConnectivityChange: (cb) =>
        ipcRenderer.on('connectivity:change', (_evt, status) => cb(status)),

    // Remove listeners
    removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel),
});
