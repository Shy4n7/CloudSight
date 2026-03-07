/**
 * config.js – Central configuration with dev/prod defaults.
 * All magic numbers live here.
 */

const config = {
    // Polling
    pollingIntervalMs: parseInt(process.env.POLLING_INTERVAL_MS) || 5 * 60 * 1000, // 5 minutes

    // Data retention
    retentionDays: parseInt(process.env.RETENTION_DAYS) || 30,

    // Analytics thresholds
    thresholds: {
        cpuPercent: parseFloat(process.env.THRESHOLD_CPU) || 80,
        memoryPercent: parseFloat(process.env.THRESHOLD_MEMORY) || 85,
        diskPercent: parseFloat(process.env.THRESHOLD_DISK) || 90,
        underutilisedCpuPercent: parseFloat(process.env.UNDERUTIL_CPU) || 10,
        spikeWindowSize: parseInt(process.env.SPIKE_WINDOW) || 5, // rolling average window
        spikeMultiplier: parseFloat(process.env.SPIKE_MULT) || 2.0, // 2× average = spike
    },

    // Alerting
    alerting: {
        cooldownMs: parseInt(process.env.ALERT_COOLDOWN_MS) || 15 * 60 * 1000, // 15 minutes
        smtp: {
            host: process.env.SMTP_HOST || '',
            port: parseInt(process.env.SMTP_PORT) || 587,
            user: process.env.SMTP_USER || '',
            pass: process.env.SMTP_PASS || '',
            from: process.env.SMTP_FROM || '',
            to: process.env.SMTP_TO || '',
        },
    },

    // Authentication
    auth: {
        jwtSecret: process.env.JWT_SECRET || 'cloudsight-dev-secret-CHANGE-IN-PROD',
        jwtExpiresIn: process.env.JWT_EXPIRES || '8h',
        bcryptSaltRounds: parseInt(process.env.BCRYPT_ROUNDS) || 10,
    },

    // Environment
    isDev: process.env.NODE_ENV !== 'production',
};

module.exports = config;
