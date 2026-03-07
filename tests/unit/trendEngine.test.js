/**
 * trendEngine.test.js – Historical analytics & trend insights tests.
 */

const trendEngine = require('../../src/main/analytics/trendEngine');
const { getDB } = require('../../src/main/db');

// Mock DB
jest.mock('../../src/main/db', () => ({
    getDB: jest.fn()
}));

describe('Trend Engine', () => {
    let mockDB;

    beforeEach(() => {
        jest.clearAllMocks();
        mockDB = {
            prepare: jest.fn().mockReturnThis(),
            all: jest.fn(),
            get: jest.fn(),
            run: jest.fn(),
            transaction: jest.fn(cb => cb)
        };
        getDB.mockReturnValue(mockDB);
    });

    test('should correctly identify an increasing trend', async () => {
        const provider = 'aws';
        const instanceId = 'i-123';

        // 1. Instances in last 24h
        mockDB.all.mockReturnValueOnce([{ provider, instance_id: instanceId }]);
        // 2. Average CPU for last 24h (current)
        mockDB.get.mockReturnValueOnce({ avg_cpu: 85.0 });
        // 3. Previous trend history: last=70, prev=60 (showing 1.1x growth)
        mockDB.all.mockReturnValueOnce([{ daily_avg_cpu: 70.0 }, { daily_avg_cpu: 60.0 }]);

        await trendEngine.runDailyAnalytics();

        // 4. Verify insertion with "Increasing" trend
        expect(mockDB.run).toHaveBeenCalledWith(
            instanceId,
            provider,
            85.0,
            'Increasing'
        );
    });

    test('should identify as stable if changes are within 10%', async () => {
        const provider = 'aws';
        const instanceId = 'i-123';

        mockDB.all.mockReturnValueOnce([{ provider, instance_id: instanceId }]);
        mockDB.get.mockReturnValueOnce({ avg_cpu: 52.0 });
        mockDB.all.mockReturnValueOnce([{ daily_avg_cpu: 51.0 }, { daily_avg_cpu: 50.0 }]);

        await trendEngine.runDailyAnalytics();

        expect(mockDB.run).toHaveBeenCalledWith(
            instanceId,
            provider,
            52.0,
            'Stable'
        );
    });

    test('should identify decreasing trend', async () => {
        const provider = 'aws';
        const instanceId = 'i-123';

        mockDB.all.mockReturnValueOnce([{ provider, instance_id: instanceId }]);
        mockDB.get.mockReturnValueOnce({ avg_cpu: 30.0 });
        mockDB.all.mockReturnValueOnce([{ daily_avg_cpu: 40.0 }, { daily_avg_cpu: 50.0 }]);

        await trendEngine.runDailyAnalytics();

        expect(mockDB.run).toHaveBeenCalledWith(
            instanceId,
            provider,
            30.0,
            'Decreasing'
        );
    });
});
