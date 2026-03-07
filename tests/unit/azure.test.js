/**
 * azure.test.js – Azure adapter mapping tests.
 */

const { MonitorQueryClient } = require('@azure/monitor-query');
const { ClientSecretCredential } = require('@azure/identity');
const azure = require('../../src/main/collector/azure');

// Mock Azure Monitor SDK
jest.mock('@azure/monitor-query', () => ({
    MonitorQueryClient: jest.fn()
}));
jest.mock('@azure/identity', () => ({
    ClientSecretCredential: jest.fn()
}));

describe('Azure Adapter', () => {
    let mockClient;

    beforeEach(() => {
        jest.clearAllMocks();
        mockClient = {
            queryResources: jest.fn()
        };
        MonitorQueryClient.mockImplementation(() => mockClient);
        ClientSecretCredential.mockImplementation(() => ({}));
    });

    test('should normalize Azure metrics to unified format', async () => {
        const credentials = { clientId: 'c1', clientSecret: 's1', tenantId: 't1', subscriptionId: 'sub1' };
        const resourceId = '/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1';

        // Mock Azure SDK response
        mockClient.queryResources.mockResolvedValueOnce({
            metricsResponse: [{
                metrics: [{
                    name: { value: 'Percentage CPU' },
                    timeseries: [{
                        data: [{
                            timeStamp: new Date('2026-03-01T10:00:00Z'),
                            average: 15.5
                        }]
                    }]
                }]
            }]
        });

        const results = await azure.collect(credentials, [resourceId]);

        expect(results).toHaveLength(1);
        expect(results[0]).toEqual({
            provider: 'azure',
            instance_id: resourceId,
            metric_name: 'CPUUtilization',
            value: 15.5,
            unit: 'Percent',
            timestamp: '2026-03-01T10:00:00.000Z'
        });
    });

    test('should throw if azure credentials are missing', async () => {
        await expect(azure.collect({}, ['vmid'])).rejects.toThrow('Azure credentials missing');
    });
});
