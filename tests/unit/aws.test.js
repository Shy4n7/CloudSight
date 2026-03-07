/**
 * aws.test.js – Unit tests for the AWS Collector Adapter.
 */

const { collect } = require('../../src/main/collector/aws');
const { CloudWatchClient, GetMetricDataCommand } = require('@aws-sdk/client-cloudwatch');

// Mock the AWS SDK
jest.mock('@aws-sdk/client-cloudwatch');

describe('AWS Collector', () => {
    jest.setTimeout(15000);
    const mockCredentials = {
        accessKeyId: 'AKIA123',
        secretAccessKey: 'secretabc',
        region: 'us-east-1'
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('should collect CPU metrics successfully', async () => {
        const mockSend = jest.fn().mockResolvedValue({
            MetricDataResults: [{
                Id: 'cpu',
                Values: [45.5],
                Timestamps: [new Date()]
            }]
        });

        CloudWatchClient.prototype.send = mockSend;

        const results = await collect(mockCredentials, ['i-00123']);

        expect(results).toHaveLength(1);
        expect(results[0].metric_name).toBe('CPUUtilization');
        expect(results[0].value).toBe(45.5);
        expect(results[0].instance_id).toBe('i-00123');
        expect(mockSend).toHaveBeenCalledTimes(1);
    });

    test('should retry on API failure', async () => {
        const mockSend = jest.fn()
            .mockRejectedValueOnce(new Error('ThrottlingException'))
            .mockResolvedValueOnce({
                MetricDataResults: [{
                    Id: 'cpu',
                    Values: [10.2],
                    Timestamps: [new Date()]
                }]
            });

        CloudWatchClient.prototype.send = mockSend;

        // Note: withRetry is imported in aws.js, so this should trigger it
        const results = await collect(mockCredentials, ['i-00123']);

        expect(results).toHaveLength(1);
        expect(results[0].value).toBe(10.2);
        expect(mockSend).toHaveBeenCalledTimes(2);
    });

    test('should handle permanent failure for a single instance', async () => {
        const mockSend = jest.fn().mockRejectedValue(new Error('AccessDenied'));
        CloudWatchClient.prototype.send = mockSend;

        const results = await collect(mockCredentials, ['i-00123']);

        expect(results).toHaveLength(0);
        // Should have retried 4 times (1 + 3 retries) and then given up for that instance
        expect(mockSend).toHaveBeenCalledTimes(4);
    });

    test('should fail if credentials missing', async () => {
        await expect(collect({})).rejects.toThrow('AWS credentials missing');
    });
});
