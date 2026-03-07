/**
 * gcp.test.js – GCP adapter mapping tests.
 */

const gcp = require('../../src/main/collector/gcp');
const { MetricServiceClient } = require('@google-cloud/monitoring');

// Mock GCP SDK
jest.mock('@google-cloud/monitoring');

describe('GCP Adapter', () => {
    let mockClient;

    beforeEach(() => {
        jest.clearAllMocks();
        mockClient = {
            projectPath: jest.fn().mockReturnValue('projects/p1'),
            listTimeSeries: jest.fn()
        };
        MetricServiceClient.mockImplementation(() => mockClient);
    });

    test('should normalize GCP metrics to unified format', async () => {
        const credentials = { client_email: 'e1', private_key: 'pk1', project_id: 'p1' };
        const instanceId = 'i-123';

        // Mock GCP SDK response: value 0.15 (15%)
        mockClient.listTimeSeries.mockResolvedValueOnce([
            [{
                points: [{
                    interval: { endTime: { seconds: 1740825600 } },
                    value: { doubleValue: 0.15 }
                }]
            }]
        ]);

        const results = await gcp.collect(credentials, [instanceId]);

        expect(results).toHaveLength(1);
        expect(results[0]).toEqual({
            provider: 'gcp',
            instance_id: instanceId,
            metric_name: 'CPUUtilization',
            value: 15.0, // 0.15 * 100
            unit: 'Percent',
            timestamp: new Date(1740825600 * 1000).toISOString()
        });
    });

    test('should throw if GCP credentials are missing', async () => {
        await expect(gcp.collect({}, ['i-123'])).rejects.toThrow('GCP credentials missing');
    });
});
