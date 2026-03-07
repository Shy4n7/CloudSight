/**
 * alertEngine.test.js
 * Unit tests for the alert engine.
 */

const alertEngine = require('../../src/main/alertEngine');
const { getDB } = require('../../src/main/db');
const { setTrayStatus } = require('../../src/main/tray');
const { Notification } = require('electron');

// Mock Electron Notification
jest.mock('electron', () => ({
    Notification: jest.fn().mockImplementation(() => ({
        show: jest.fn()
    }))
}));
Notification.isSupported = jest.fn(() => true);

// Mock tray
jest.mock('../../src/main/tray', () => ({
    setTrayStatus: jest.fn(),
    recalculateTrayStateFromDB: jest.fn()
}));

// Mock DB
jest.mock('../../src/main/db', () => ({
    getDB: jest.fn()
}));

describe('Alert Engine', () => {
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

    test('should create a new alert when CPU exceeds threshold', () => {
        const threshold = 80;
        const metricValue = 92.5;
        const instanceId = 'i-123';

        mockDB.all.mockReturnValueOnce([
            { instance_id: instanceId, provider: 'aws', metric_name: 'CPUUtilization', value: metricValue, timestamp: new Date().toISOString() }
        ]);
        mockDB.get.mockReturnValueOnce(null);
        mockDB.all.mockReturnValueOnce([{ severity: 'critical' }]);

        alertEngine.evaluateMetrics();

        expect(mockDB.run).toHaveBeenCalledWith(
            instanceId,
            'aws',
            expect.stringContaining('High CPU'),
            expect.any(String),
            expect.any(String)
        );

        expect(Notification).toHaveBeenCalledWith(expect.objectContaining({
            title: expect.stringContaining('High CPU')
        }));
        expect(setTrayStatus).toHaveBeenCalledWith('critical');
    });

    test('should NOT resolve alert after only 1 healthy cycle (sustained recovery logic)', () => {
        const metricValue = 45.0;
        const instanceId = 'i-123';

        mockDB.all.mockReturnValueOnce([
            { instance_id: instanceId, provider: 'aws', metric_name: 'CPUUtilization', value: metricValue, timestamp: new Date().toISOString() }
        ]);
        mockDB.get.mockReturnValueOnce({ id: 1, instance_id: instanceId, status: 'Active', recovery_streak: 0 });
        mockDB.get.mockReturnValueOnce({ id: 1, instance_id: instanceId, status: 'Active', recovery_streak: 0 });
        mockDB.all.mockReturnValueOnce([{ severity: 'critical' }]);

        alertEngine.evaluateMetrics();

        expect(mockDB.run).toHaveBeenCalledWith(1, 1);
        expect(Notification).not.toHaveBeenCalledWith(expect.objectContaining({
            title: expect.stringContaining('Resolved')
        }));
    });

    test('should resolve alert after 2 consecutive healthy cycles', () => {
        const metricValue = 45.0;
        const instanceId = 'i-123';

        mockDB.all.mockReturnValueOnce([
            { instance_id: instanceId, provider: 'aws', metric_name: 'CPUUtilization', value: metricValue, timestamp: new Date().toISOString() }
        ]);
        mockDB.get.mockReturnValueOnce({ id: 1, instance_id: instanceId, status: 'Active', recovery_streak: 1 });
        mockDB.get.mockReturnValueOnce({ id: 1, instance_id: instanceId, status: 'Active', recovery_streak: 1 });
        mockDB.all.mockReturnValueOnce([]);

        alertEngine.evaluateMetrics();

        expect(mockDB.run).toHaveBeenCalledWith(expect.any(String), 2, 1);
        expect(Notification).toHaveBeenCalledWith(expect.objectContaining({
            title: expect.stringContaining('Resolved')
        }));
        expect(setTrayStatus).toHaveBeenCalledWith('normal');
    });

    test('should respect cooldown even after app restart (uses DB timestamp)', () => {
        const metricValue = 95.0;
        const instanceId = 'i-123';

        mockDB.all.mockReturnValueOnce([
            { instance_id: instanceId, provider: 'aws', metric_name: 'CPUUtilization', value: metricValue, timestamp: new Date().toISOString() }
        ]);
        const recentTime = new Date(Date.now() - 5 * 60 * 1000).toISOString();
        mockDB.get.mockReturnValueOnce({
            id: 1,
            instance_id: instanceId,
            status: 'Active',
            last_notified_at: recentTime
        });
        mockDB.all.mockReturnValueOnce([{ severity: 'critical' }]);

        alertEngine.evaluateMetrics();

        expect(Notification).not.toHaveBeenCalled();
    });

    test('should isolate DB errors and not crash process', () => {
        mockDB.all.mockImplementationOnce(() => {
            throw new Error('SQLite Connection Error');
        });

        expect(() => alertEngine.evaluateMetrics()).not.toThrow();
    });
});
