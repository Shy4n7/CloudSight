/**
 * analytics.js – Threshold, spike, and underutilisation detection.
 * Reads metrics from SQLite and writes results to the analytics table.
 */

const { getDB } = require('./db');
const config = require('./config');
const logger = require('./logger');

const { cpuPercent, memoryPercent, diskPercent, underutilisedCpuPercent, spikeWindowSize, spikeMultiplier } =
    config.thresholds;

/** Run a full analytics pass. Called after each poll cycle. */
function runAnalytics() {
    const db = getDB();
    const recentMetrics = db.prepare(
        `SELECT * FROM metrics ORDER BY timestamp DESC LIMIT 500`
    ).all();

    const insertAnalytic = db.prepare(
        `INSERT INTO analytics (metric_id, type, recommendation, severity)
     VALUES (?, ?, ?, ?)`
    );

    let inserted = 0;

    for (const metric of recentMetrics) {
        const results = [];

        // --- Threshold detection ---
        if (metric.metric_name === 'cpu_utilization' && metric.value > cpuPercent) {
            results.push({ type: 'threshold', recommendation: `High CPU on ${metric.instance_id}: ${metric.value}%`, severity: 'critical' });
        }
        if (metric.metric_name === 'memory_usage' && metric.value > memoryPercent) {
            results.push({ type: 'threshold', recommendation: `High Memory on ${metric.instance_id}: ${metric.value}%`, severity: 'warning' });
        }
        if (metric.metric_name === 'disk_usage' && metric.value > diskPercent) {
            results.push({ type: 'threshold', recommendation: `Disk usage critical on ${metric.instance_id}: ${metric.value}%`, severity: 'critical' });
        }

        // --- Underutilisation detection ---
        if (metric.metric_name === 'cpu_utilization' && metric.value < underutilisedCpuPercent) {
            results.push({ type: 'underutil', recommendation: `Consider downsizing ${metric.instance_id} – CPU avg only ${metric.value}%`, severity: 'info' });
        }

        for (const r of results) {
            insertAnalytic.run(metric.id, r.type, r.recommendation, r.severity);
            inserted++;
        }
    }

    logger.info(`Analytics pass complete – ${inserted} recommendations generated`);
    return inserted;
}

module.exports = { runAnalytics };
