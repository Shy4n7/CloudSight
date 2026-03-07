/**
 * aws.js – AWS CloudWatch Collector Adapter.
 */

const { CloudWatchClient, GetMetricDataCommand } = require('@aws-sdk/client-cloudwatch');
const { withRetry } = require('./utils');
const logger = require('../logger');

/**
 * Collect metrics from AWS CloudWatch.
 * @param {object} credentials - { accessKeyId, secretAccessKey, region }
 * @param {string[]} instanceIds - Optional: List of instance IDs to monitor.
 * @returns {Promise<object[]>} - Array of metric objects.
 */
async function collect(credentials, instanceIds = []) {
    if (!credentials || !credentials.accessKeyId || !credentials.secretAccessKey) {
        throw new Error('AWS credentials missing');
    }

    const region = credentials.region || 'us-east-1';
    const client = new CloudWatchClient({
        region,
        credentials: {
            accessKeyId: credentials.accessKeyId,
            secretAccessKey: credentials.secretAccessKey,
        }
    });

    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 15 * 60 * 1000); // Last 15 mins

    const results = [];

    // If no instanceIds provided, we might want to discover them or use a wildcard?
    // For this implementation, we'll assume instanceIds are provided or we'd add discovery.
    if (instanceIds.length === 0) {
        logger.warn('No AWS Instance IDs provided for collection');
        return [];
    }

    for (const instanceId of instanceIds) {
        try {
            // Execute the CloudWatch command with retry logic
            const metricData = await withRetry(async () => {
                const command = new GetMetricDataCommand({
                    MetricDataQueries: [
                        {
                            Id: 'cpu',
                            MetricStat: {
                                Metric: {
                                    Namespace: 'AWS/EC2',
                                    MetricName: 'CPUUtilization',
                                    Dimensions: [{ Name: 'InstanceId', Value: instanceId }]
                                },
                                Period: 300,
                                Stat: 'Average'
                            },
                            ReturnData: true
                        }
                    ],
                    StartTime: startTime,
                    EndTime: endTime
                });
                return await client.send(command);
            });

            if (metricData.MetricDataResults && metricData.MetricDataResults[0]) {
                const values = metricData.MetricDataResults[0].Values;
                const timestamps = metricData.MetricDataResults[0].Timestamps;

                if (values.length > 0) {
                    results.push({
                        account_id: credentials.accessKeyId.slice(-4), // Masked for privacy
                        provider: 'aws',
                        instance_id: instanceId,
                        metric_name: 'CPUUtilization',
                        value: values[0],
                        unit: 'Percent',
                        timestamp: timestamps[0] ? timestamps[0].toISOString() : new Date().toISOString()
                    });
                }
            }
        } catch (err) {
            logger.error(`Failed to collect AWS metrics for ${instanceId}`, { error: err.message });
            // We continue to next instance even if one fails
        }
    }

    return results;
}

module.exports = { collect };
