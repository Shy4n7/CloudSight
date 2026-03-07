/**
 * export.js – Data export functionality.
 * Exports metrics data to CSV format using Electron's native dialog.
 */

const { dialog } = require('electron');
const fs = require('fs');
const { getDB } = require('./db');
const logger = require('./logger');

/**
 * Prompt user to save a CSV file of metric history.
 * @param {object} filters - { instanceId, fromDate, toDate }
 * @returns {Promise<{ success: boolean; filePath?: string }>}
 */
async function exportMetricsToCSV({ instanceId, fromDate, toDate }) {
    try {
        const db = getDB();

        // 1. Fetch metrics from DB
        let query = `SELECT timestamp, provider, instance_id, metric_name, value FROM metrics WHERE 1=1`;
        const params = [];

        if (instanceId) {
            query += ` AND instance_id = ?`;
            params.push(instanceId);
        }
        if (fromDate) {
            query += ` AND timestamp >= ?`;
            params.push(fromDate);
        }
        if (toDate) {
            query += ` AND timestamp <= ?`;
            params.push(toDate);
        }

        query += ` ORDER BY timestamp DESC`;

        const data = db.prepare(query).all(...params);
        if (data.length === 0) {
            throw new Error('No data found for the specified range');
        }

        // 2. Format to CSV
        const headers = ["Timestamp", "Provider", "Instance ID", "Metric Name", "Value"];
        let csvContent = headers.join(',') + '\n';

        for (const row of data) {
            const line = [
                row.timestamp,
                row.provider,
                `"${row.instance_id}"`, // Handle potential commas in instance names
                row.metric_name,
                row.value.toFixed(2)
            ];
            csvContent += line.join(',') + '\n';
        }

        // 3. Native Save Dialog
        const { canceled, filePath } = await dialog.showSaveDialog({
            title: 'Export Metrics Data',
            defaultPath: `CloudSight_Export_${new Date().getTime()}.csv`,
            filters: [{ name: 'CSV Files', extensions: ['csv'] }]
        });

        if (canceled || !filePath) {
            return { success: false };
        }

        // 4. Persistence
        fs.writeFileSync(filePath, csvContent);
        logger.info(`Metrics exported successfully to: ${filePath}`);

        return { success: true, filePath };
    } catch (err) {
        logger.error('Export metrics failed', { error: err.message });
        throw err; // Propagate to IPC
    }
}

module.exports = { exportMetricsToCSV };
