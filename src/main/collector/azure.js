/**
 * azure.js – Azure Monitor Collector Adapter.
 */

const { MonitorQueryClient } = require('@azure/monitor-query');
const { ClientSecretCredential } = require('@azure/identity');
const { withRetry } = require('./utils');
const logger = require('../logger');

/**
 * Collect metrics from Azure Monitor.
 * @param {object} credentials - { clientId, clientSecret, tenantId, subscriptionId }
 * @param {string[]} resourceIds - Format: /subscriptions/.../resourceGroups/.../providers/Microsoft.Compute/virtualMachines/... 
 * @returns {Promise<object[]>} - Array of metric objects.
 */
async function collect(credentials, resourceIds = []) {
    if (!credentials || !credentials.clientId || !credentials.clientSecret || !credentials.tenantId) {
        throw new Error('Azure credentials missing');
    }

    const { clientId, clientSecret, tenantId } = credentials;
    const cred = new ClientSecretCredential(tenantId, clientId, clientSecret);
    const client = new MonitorQueryClient(cred);

    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 15 * 60 * 1000); // last 15 mins

    const results = [];

    for (const resourceId of resourceIds) {
        try {
            const metrics = await withRetry(async () => {
                return await client.queryResources(
                    [resourceId],
                    ['Percentage CPU'],
                    {
                        timespan: { startTime, endTime },
                        interval: 'PT5M',
                        aggregation: 'Average'
                    }
                );
            });

            if (metrics.metricsResponse && metrics.metricsResponse[0] && metrics.metricsResponse[0].metrics) {
                const metric = metrics.metricsResponse[0].metrics[0];
                if (metric && metric.timeseries && metric.timeseries[0] && metric.timeseries[0].data) {
                    const dataPoints = metric.timeseries[0].data;
                    const latest = dataPoints[dataPoints.length - 1];

                    if (latest && latest.average !== undefined) {
                        results.push({
                            provider: 'azure',
                            instance_id: resourceId, // Store full resource ID
                            metric_name: 'CPUUtilization',
                            value: latest.average,
                            unit: 'Percent',
                            timestamp: latest.timeStamp.toISOString()
                        });
                    }
                }
            }
        } catch (err) {
            logger.error(`Failed to collect Azure metrics for ${resourceId}`, { error: err.message });
        }
    }

    return results;
}

module.exports = { collect };
