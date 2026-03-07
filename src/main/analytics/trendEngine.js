/**
 * trendEngine.js – Historical analytics & trend insights.
 * Aggregates metric data into daily averages and determines usage trends.
 */

const { getDB } = require('../db');
const logger = require('../logger');

/**
 * Executes a daily analytics pass for all active instances.
 * Scheduled to run once per day (or on app start if skipped).
 */
async function runDailyAnalytics() {
    try {
        const db = getDB();

        // 1. Get unique (provider, instance_id) pairs seen in the last 24h
        const instances = db.prepare(`
            SELECT DISTINCT provider, instance_id 
            FROM metrics 
            WHERE timestamp > datetime('now', '-1 day')
        `).all();

        for (const inst of instances) {
            // 2. Calculate daily average for CPU
            const stats = db.prepare(`
                SELECT AVG(value) as avg_cpu
                FROM metrics
                WHERE provider = ? AND instance_id = ? 
                  AND metric_name = 'CPUUtilization'
                  AND timestamp > datetime('now', '-1 day')
            `).get(inst.provider, inst.instance_id);

            if (stats && stats.avg_cpu !== null) {
                // 3. Determine trend direction by comparing with previous 2 days
                const history = db.prepare(`
                    SELECT daily_avg_cpu FROM analytics_historical
                    WHERE provider = ? AND instance_id = ?
                    ORDER BY calculated_at DESC LIMIT 2
                `).all();

                let trend = 'Stable';
                if (history.length >= 2) {
                    const lastAvg = history[0].daily_avg_cpu;
                    const prevAvg = history[1].daily_avg_cpu;

                    if (stats.avg_cpu > lastAvg * 1.1 && lastAvg > prevAvg * 1.1) {
                        trend = 'Increasing';
                    } else if (stats.avg_cpu < lastAvg * 0.9 && lastAvg < prevAvg * 0.9) {
                        trend = 'Decreasing';
                    }
                }

                // 4. Store result
                db.prepare(`
                    INSERT INTO analytics_historical (instance_id, provider, daily_avg_cpu, trend_direction)
                    VALUES (?, ?, ?, ?)
                `).run(inst.instance_id, inst.provider, stats.avg_cpu, trend);
            }
        }

        logger.info(`Trend analysis complete for ${instances.length} instances`);
    } catch (err) {
        logger.error('Historical analysis pass failed', { error: err.message });
    }
}

/**
 * Returns latest trend info for a specific instance.
 */
function getTrendInfo(instanceId) {
    const db = getDB();
    return db.prepare(`
        SELECT * FROM analytics_historical 
        WHERE instance_id = ? 
        ORDER BY calculated_at DESC LIMIT 1
    `).get(instanceId);
}

/**
 * Returns latest average usage for a specific provider.
 */
function getProviderSummary(provider) {
    const db = getDB();
    return db.prepare(`
        SELECT AVG(daily_avg_cpu) as avg_usage, COUNT(DISTINCT instance_id) as node_count
        FROM analytics_historical
        WHERE provider = ? AND calculated_at > datetime('now', '-1 day')
    `).get(provider);
}

/**
 * Checks if a calculation has already been run today.
 */
function hasRunToday() {
    const db = getDB();
    const last = db.prepare(`SELECT MAX(calculated_at) as last_run FROM analytics_historical`).get();
    if (!last || !last.last_run) return false;

    const lastDay = new Date(last.last_run).toDateString();
    const today = new Date().toDateString();
    return lastDay === today;
}

module.exports = {
    runDailyAnalytics,
    getTrendInfo,
    getProviderSummary,
    hasRunToday
};
