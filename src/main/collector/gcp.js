/**
 * gcp.js – Google Cloud Monitoring Collector Adapter.
 */

const { MetricServiceClient } = require('@google-cloud/monitoring');
const { withRetry } = require('./utils');
const logger = require('../logger');

/**
 * Collect metrics from GCP Monitoring.
 * @param {object} credentials - { client_email, private_key, project_id }
 * @param {string[]} instanceIds - Optional: List of instance IDs to monitor.
 * @returns {Promise<object[]>} - Array of metric objects.
 */
async function collect(credentials, instanceIds = []) {
    if (!credentials || !credentials.client_email || !credentials.private_key || !credentials.project_id) {
        throw new Error('GCP credentials missing');
    }

    const client = new MetricServiceClient({
        credentials: {
            client_email: credentials.client_email,
            private_key: credentials.private_key
        },
        projectId: credentials.project_id
    });

    const results = [];
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 15 * 60 * 1000); // Last 15 mins

    for (const instanceId of instanceIds) {
        try {
            const timeSeries = await withRetry(async () => {
                const request = {
                    name: client.projectPath(credentials.project_id),
                    filter: `metric.type="compute.googleapis.com/instance/cpu/utilization" AND resource.labels.instance_id="${instanceId}"`,
                    interval: {
                        startTime: { seconds: Math.floor(startTime.getTime() / 1000) },
                        endTime: { seconds: Math.floor(endTime.getTime() / 1000) }
                    },
                    view: 'FULL'
                };
                return await client.listTimeSeries(request);
            });

            if (timeSeries && timeSeries[0] && timeSeries[0][0]) {
                const latest = timeSeries[0][0].points[0];
                if (latest && latest.value && latest.value.doubleValue !== undefined) {
                    results.push({
                        provider: 'gcp',
                        instance_id: instanceId,
                        metric_name: 'CPUUtilization',
                        value: latest.value.doubleValue * 100, // Normalized to 0-100%
                        unit: 'Percent',
                        timestamp: new Date(latest.interval.endTime.seconds * 1000).toISOString()
                    });
                }
            }
        } catch (err) {
            logger.error(`Failed to collect GCP metrics for ${instanceId}`, { error: err.message });
        }
    }

    return results;
}

module.exports = { collect };
