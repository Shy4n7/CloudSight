/**
 * preload.js – Electron Preload script.
 * Exposes safe, limited APIs to the renderer process.
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    // 1. Authentication
    loginUser: (username, password) => ipcRenderer.invoke('auth:login', { username, password }),
    registerUser: (username, password) => ipcRenderer.invoke('auth:register', { username, password }),

    // 2. Metrics & Instances
    getRecentMetrics: ({ instanceId, limit }) => ipcRenderer.invoke('metrics:getRecent', { instanceId, limit }),
    getInstances: () => ipcRenderer.invoke('metrics:getInstances'),

    // 3. Alerts
    getRecentAlerts: ({ limit }) => ipcRenderer.invoke('alerts:getRecent', { limit }),

    // 4. System Status
    getSystemStatus: () => ipcRenderer.invoke('system:getStatus'),
    getAppVersion: () => ipcRenderer.invoke('system:getVersion'),

    // 5. AWS Credentials Management
    saveAWSCredentials: (creds) => ipcRenderer.invoke('credentials:saveAWS', creds),
    testAWSCredentials: (creds) => ipcRenderer.invoke('credentials:testAWS', creds),
    deleteAWSCredentials: (profileName) => ipcRenderer.invoke('credentials:deleteAWS', { profileName }),

    // 6. Analytics & Trend API
    getTrendInfo: (instanceId) => ipcRenderer.invoke('analytics:getTrend', { instanceId }),
    getProviderSummary: (provider) => ipcRenderer.invoke('analytics:getProviderSummary', { provider }),

    // 7. CSV Export API
    exportMetricsCSV: (filters) => ipcRenderer.invoke('export:metricsCSV', filters)
});
