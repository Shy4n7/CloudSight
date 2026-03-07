/**
 * alertEngine.js
 * Evaluates metrics to detect threshold breaches and manages alert lifecycle.
 */

const { Notification } = require('electron');
const { getDB } = require('./db');
const config = require('./config');
const logger = require('./logger');
const { setTrayStatus } = require('./tray');

/**
 * Main entry point for evaluation pass.
 * Detects breaches and updates tray/notifications.
 * Wrapped in a try/catch to ensure failure isolation.
 */
function evaluateMetrics() {
    try {
        const db = getDB();
        const threshold = config.thresholds.cpuPercent;
        const cooldownMs = config.alerting.cooldownMs;

        // 1. Get latest metrics for all monitored instances
        const latestMetrics = db.prepare(`
            SELECT m.* FROM metrics m
            INNER JOIN (
                SELECT provider, instance_id, MAX(timestamp) as latest_ts
                FROM metrics
                GROUP BY provider, instance_id
            ) sub ON m.provider = sub.provider 
               AND m.instance_id = sub.instance_id 
               AND m.timestamp = sub.latest_ts
            WHERE m.metric_name = 'CPUUtilization'
        `).all();

        for (const metric of latestMetrics) {
            const isBreaching = metric.value > threshold;
            const activeAlert = db.prepare(`
                SELECT * FROM alerts 
                WHERE instance_id = ? AND provider = ? AND alert_type = 'CPU' AND status = 'Active'
            `).get(metric.instance_id, metric.provider);

            if (isBreaching) {
                if (!activeAlert) {
                    // Start new alert
                    const now = new Date().toISOString();
                    db.prepare(`
                        INSERT INTO alerts (instance_id, provider, alert_type, severity, message, status, created_at, last_notified_at, recovery_streak)
                        VALUES (?, ?, 'CPU', 'critical', ?, 'Active', ?, ?, 0)
                    `).run(
                        metric.instance_id,
                        metric.provider,
                        `High CPU Utilization: ${metric.value.toFixed(1)}%`,
                        now,
                        now
                    );

                    sendNotification('CloudSight Alert: High CPU', `Instance ${metric.instance_id} is at ${metric.value.toFixed(1)}% CPU.`);
                    logger.warn(`New alert created for ${metric.instance_id}: ${metric.value}%`);
                } else {
                    // Reset recovery streak if previously counting down
                    if (activeAlert.recovery_streak > 0) {
                        db.prepare(`UPDATE alerts SET recovery_streak = 0 WHERE id = ?`).run(activeAlert.id);
                        logger.info(`Recovery streak reset for ${metric.instance_id} due to new breach`);
                    }

                    // DB-backed cooldown enforcement (restart-safe)
                    const lastNotified = new Date(activeAlert.last_notified_at).getTime();
                    if (Date.now() - lastNotified > cooldownMs) {
                        sendNotification('CloudSight Alert: Still High CPU', `Instance ${metric.instance_id} remains at ${metric.value.toFixed(1)}% CPU.`);
                        db.prepare(`UPDATE alerts SET last_notified_at = ? WHERE id = ?`)
                            .run(new Date().toISOString(), activeAlert.id);
                        logger.info(`Cooldown expired. Notification resent for ${metric.instance_id}`);
                    }
                }
            }
        }

        // 2. Resolve recovered alerts with sustained logic
        resolveRecoveredAlerts(latestMetrics, threshold);

        // 3. Status Update - updates tray based on current active alerts
        updateTrayStatusFromDB();

    } catch (err) {
        // Failure Isolation: Log error but do not crash the process or the polling cycle
        logger.error('Critical failure in Alert Engine evaluation cycle', { error: err.stack || err.message });
    }
}

/**
 * Checks for alerts that are no longer breaching and resolves them only after sustained recovery.
 * @param {object[]} latestMetrics 
 * @param {number} threshold 
 */
function resolveRecoveredAlerts(latestMetrics, threshold) {
    const db = getDB();
    const RECOVERY_STREAK_REQUIRED = 2; // Resolve only after 2 consecutive polling cycles below threshold

    for (const metric of latestMetrics) {
        if (metric.value <= threshold) {
            const activeAlert = db.prepare(`
                SELECT * FROM alerts 
                WHERE instance_id = ? AND provider = ? AND alert_type = 'CPU' AND status = 'Active'
            `).get(metric.instance_id, metric.provider);

            if (activeAlert) {
                const newStreak = (activeAlert.recovery_streak || 0) + 1;

                if (newStreak >= RECOVERY_STREAK_REQUIRED) {
                    // Sustained recovery achieved
                    const now = new Date().toISOString();
                    db.prepare(`
                        UPDATE alerts 
                        SET status = 'Resolved', resolved_at = ?, recovery_streak = ? 
                        WHERE id = ?
                    `).run(now, newStreak, activeAlert.id);

                    sendNotification('CloudSight: Alert Resolved', `Instance ${metric.instance_id} CPU recovered (${metric.value.toFixed(1)}%).`);
                    logger.info(`Alert resolved for ${metric.instance_id} after sustained recovery (${newStreak} cycles)`);
                } else {
                    // Increment streak but stay in active status
                    db.prepare(`UPDATE alerts SET recovery_streak = ? WHERE id = ?`).run(newStreak, activeAlert.id);
                    logger.info(`Recovery in progress for ${metric.instance_id}: streak ${newStreak}/${RECOVERY_STREAK_REQUIRED}`);
                }
            }
        }
    }
}

/**
 * Updates the tray status based on current active alerts in the DB.
 */
function updateTrayStatusFromDB() {
    const db = getDB();
    const activeAlerts = db.prepare(`SELECT severity FROM alerts WHERE status = 'Active'`).all();

    if (activeAlerts.some(a => a.severity === 'critical')) {
        setTrayStatus('critical');
    } else if (activeAlerts.some(a => a.severity === 'warning')) {
        setTrayStatus('warning');
    } else {
        setTrayStatus('normal');
    }
}

/**
 * Triggers a native OS notification.
 */
function sendNotification(title, body) {
    try {
        if (!Notification.isSupported()) return;
        const notification = new Notification({ title, body, silent: false });
        notification.show();
    } catch (err) {
        logger.error('Failed to send OS notification', { error: err.message });
    }
}

module.exports = { evaluateMetrics, resolveRecoveredAlerts };
