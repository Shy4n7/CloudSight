/**
 * ipcHandlers.js – Main process IPC handlers.
 * Bridges renderer requests to backend logic.
 */

const { ipcMain, app } = require('electron');
const { getDB } = require('./db');
const collector = require('./collector/index');
const credentials = require('./credentials');
const { exportMetricsToCSV } = require('./export');
const trendEngine = require('./analytics/trendEngine');
const auth = require('./auth'); // Added auth dependency
const logger = require('./logger');

/**
 * Registers all IPC handlers for the application.
 */
function setupIpcHandlers() {
    // 1. Authentication API
    ipcMain.handle('auth:login', async (event, { username, password }) => {
        try {
            return await auth.login(username, password);
        } catch (err) {
            logger.error('Login handler failed', { error: err.message });
            return { success: false, error: 'Internal system error' };
        }
    });

    ipcMain.handle('auth:register', async (event, { username, password, role }) => {
        try {
            return await auth.register(username, password, role);
        } catch (err) {
            logger.error('Registration handler failed', { error: err.message });
            return { success: false, error: 'Internal system error' };
        }
    });

    // 2. Metrics API
    ipcMain.handle('metrics:getRecent', async (event, { instanceId, limit = 50 }) => {
        try {
            const db = getDB();
            let query = `SELECT * FROM metrics`;
            const params = [];

            if (instanceId) {
                query += ` WHERE instance_id = ?`;
                params.push(instanceId);
            }

            query += ` ORDER BY timestamp DESC LIMIT ?`;
            params.push(limit);

            return db.prepare(query).all(...params);
        } catch (err) {
            logger.error('Failed to get recent metrics', { error: err.message });
            throw err;
        }
    });

    ipcMain.handle('metrics:getInstances', async () => {
        try {
            const db = getDB();
            return db.prepare('SELECT DISTINCT instance_id, provider FROM metrics').all();
        } catch (err) {
            logger.error('Failed to get instance list', { error: err.message });
            throw err;
        }
    });

    // 3. Alerts API
    ipcMain.handle('alerts:getRecent', async (event, { limit = 5 } = {}) => {
        try {
            const db = getDB();
            return db.prepare('SELECT * FROM alerts ORDER BY created_at DESC LIMIT ?').all(limit);
        } catch (err) {
            logger.error('Failed to get recent alerts', { error: err.message });
            throw err;
        }
    });

    // 4. System Health API
    ipcMain.handle('system:getStatus', async () => {
        return {
            pollingActive: collector.isPollingActive(),
            lastUpdated: collector.getLastUpdated(),
            systemHealth: 'Healthy'
        };
    });

    ipcMain.handle('system:getVersion', async () => {
        return app.getVersion();
    });

    // 5. Secure Credentials API
    ipcMain.handle('credentials:saveAWS', async (event, { profileName, accessKeyId, secretAccessKey, region }) => {
        try {
            await credentials.saveAWSCredentials(profileName, accessKeyId, secretAccessKey);

            const db = getDB();
            db.prepare(`
                INSERT OR REPLACE INTO cloud_accounts (profile_name, provider, region, active) 
                VALUES (?, 'aws', ?, 1)
            `).run(profileName, region);

            collector.restartPolling();
            return { success: true };
        } catch (err) {
            logger.error('Failed to save AWS credentials', { error: err.message });
            return { success: false, error: err.message };
        }
    });

    ipcMain.handle('credentials:testAWS', async (event, { profileName }) => {
        try {
            const account = getDB()
                .prepare("SELECT region FROM cloud_accounts WHERE profile_name = ? AND provider = 'aws'")
                .get(profileName);
            return await credentials.validateAWSCredentials(profileName, account?.region);
        } catch (err) {
            logger.error('Failed to test AWS credentials', { error: err.message });
            return { success: false, error: err.message };
        }
    });

    // 6. Analytics & Trend API
    ipcMain.handle('analytics:getTrend', async (event, { instanceId }) => {
        try {
            return trendEngine.getTrendInfo(instanceId);
        } catch (err) {
            logger.error('Failed to get trend info', { error: err.message });
            return null;
        }
    });

    ipcMain.handle('analytics:getProviderSummary', async (event, { provider }) => {
        try {
            return trendEngine.getProviderSummary(provider);
        } catch (err) {
            logger.error('Failed to get provider summary', { error: err.message });
            return null;
        }
    });

    // 7. CSV Export API
    ipcMain.handle('export:metricsCSV', async (event, filters) => {
        try {
            return await exportMetricsToCSV(filters);
        } catch (err) {
            logger.error('IPC handler for export failed', { error: err.message });
            throw err;
        }
    });

    logger.info('IPC handlers setup complete');
}

module.exports = { setupIpcHandlers };
