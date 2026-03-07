/**
 * collector/index.js – Aggregates all provider adapters and manages polling.
 */

const logger = require('../logger');
const config = require('../config');
const { getDB } = require('../db');
const aws = require('./aws');
const azure = require('./azure');
const gcp = require('./gcp');
const credentials = require('../credentials');
const alertEngine = require('../alertEngine');
const trendEngine = require('../analytics/trendEngine');

/** Unified adapters map */
const adapters = { aws, azure, gcp };

let pollingInterval = null;
let lastUpdated = null;

/** Returns whether the collector is currently polling. */
function isPollingActive() {
    return pollingInterval !== null;
}

/** Returns the timestamp of the last successful collection cycle. */
function getLastUpdated() {
    return lastUpdated;
}

/** Start the collector polling loop. */
function startPolling() {
    if (pollingInterval) return;

    const intervalMs = config.pollingIntervalMs || 300000;
    logger.info(`Starting collector loop. Interval: ${intervalMs}ms`);

    // Immediate first run
    runCollection();

    pollingInterval = setInterval(runCollection, intervalMs);
}

/** Stop the collector polling loop. */
function stopPolling() {
    if (pollingInterval) {
        clearInterval(pollingInterval);
        pollingInterval = null;
        logger.info('Collector loop stopped');
    }
}

/** Safely restarts the polling process (useful when credentials change). */
function restartPolling() {
    logger.info('Restarting collector loop...');
    stopPolling();
    startPolling();
}

/** Orchestrates a single collection cycle and persists to DB. */
async function runCollection() {
    logger.info('Collection cycle started');

    try {
        const db = getDB();

        // 1. Fetch active cloud accounts
        const accounts = db.prepare('SELECT profile_name, provider, region FROM cloud_accounts WHERE active = 1').all();

        if (accounts.length === 0) {
            logger.info('No active cloud accounts configured. Skipping collection.');
            return;
        }

        const allMetrics = [];

        // 2. Collect from each account independently
        for (const account of accounts) {
            try {
                // Fetch credentials from secure store
                const creds = await credentials.getCredentials(account.provider, account.profile_name);

                if (!creds) {
                    logger.warn(`No credentials found in keytar for account: ${account.profile_name} (${account.provider})`);
                    continue;
                }

                const adapter = adapters[account.provider];
                if (!adapter) {
                    logger.error(`Unknown provider: ${account.provider}`);
                    continue;
                }

                logger.info(`Polling ${account.provider} (${account.profile_name})`);

                // Collect results with associated region
                const metrics = await adapter.collect(
                    { ...creds, region: account.region },
                    [] // Automatic instance discovery not yet fully implemented for all adapters, passed as empty
                );

                const enriched = metrics.map(m => ({
                    ...m,
                    account_id: account.profile_name,
                    provider: account.provider
                }));

                allMetrics.push(...enriched);
            } catch (err) {
                // Failure Isolation: one provider error does not block others.
                logger.error(`Failed to poll account: ${account.profile_name}`, { error: err.message });
            }
        }

        // 3. Persist to DB
        if (allMetrics.length > 0) {
            const insert = db.prepare(`
                INSERT INTO metrics (account_id, provider, instance_id, metric_name, value, unit, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `);

            db.transaction((data) => {
                for (const m of data) {
                    insert.run(m.account_id, m.provider, m.instance_id, m.metric_name, m.value, m.unit, m.timestamp);
                }
            })(allMetrics);

            lastUpdated = new Date().toISOString();
            logger.info(`Stored ${allMetrics.length} metrics in database`);

            // 4. Evaluate alerts
            alertEngine.evaluateMetrics();
        }

        // 5. Historical Trend Calculation (scheduled daily)
        if (!trendEngine.hasRunToday()) {
            await trendEngine.runDailyAnalytics();
        }

    } catch (err) {
        logger.error('Collection cycle failed', { error: err.message });
    }
}

module.exports = {
    startPolling,
    stopPolling,
    restartPolling,
    runCollection,
    isPollingActive,
    getLastUpdated
};
