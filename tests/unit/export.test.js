/**
 * export.test.js – Metrics export unit tests.
 */

const { exportMetricsToCSV } = require('../../src/main/export');
const { getDB } = require('../../src/main/db');
const { dialog } = require('electron');
const fs = require('fs');

// Mock Electron
jest.mock('electron', () => ({
    dialog: {
        showSaveDialog: jest.fn()
    }
}));

// Mock DB
jest.mock('../../src/main/db', () => ({
    getDB: jest.fn()
}));

// Selective mock of fs to prevent breaking winston logger
jest.mock('fs', () => {
    const actualFs = jest.requireActual('fs');
    return {
        ...actualFs,
        writeFileSync: jest.fn()
    };
});

describe('CSV Export Module', () => {
    let mockDB;

    beforeEach(() => {
        jest.clearAllMocks();
        mockDB = {
            prepare: jest.fn().mockReturnThis(),
            all: jest.fn()
        };
        getDB.mockReturnValue(mockDB);
    });

    test('should generate a valid CSV string from database results', async () => {
        const metrics = [
            { timestamp: '2026-03-01 10:00', provider: 'aws', instance_id: 'i-123', metric_name: 'CPU', value: 45.2 },
            { timestamp: '2026-03-01 10:05', provider: 'aws', instance_id: 'i-123', metric_name: 'CPU', value: 48.0 }
        ];

        mockDB.all.mockReturnValueOnce(metrics);
        dialog.showSaveDialog.mockResolvedValueOnce({ canceled: false, filePath: 'test.csv' });

        const result = await exportMetricsToCSV({ instanceId: 'i-123' });

        expect(result.success).toBe(true);
        expect(fs.writeFileSync).toHaveBeenCalledWith(
            'test.csv',
            expect.stringContaining('Timestamp,Provider,Instance ID,Metric Name,Value\n')
        );
        expect(fs.writeFileSync).toHaveBeenCalledWith(
            'test.csv',
            expect.stringContaining('2026-03-01 10:00,aws,"i-123",CPU,45.20\n')
        );
    });

    test('should throw error if no data found', async () => {
        mockDB.all.mockReturnValueOnce([]);
        await expect(exportMetricsToCSV({})).rejects.toThrow('No data found');
    });

    test('should return success:false if user cancels dialog', async () => {
        mockDB.all.mockReturnValueOnce([{ timestamp: '2026-03-01 10:00', provider: 'aws', instance_id: 'i-123', metric_name: 'CPU', value: 45.2 }]);
        dialog.showSaveDialog.mockResolvedValueOnce({ canceled: true });

        const result = await exportMetricsToCSV({});
        expect(result.success).toBe(false);
        expect(fs.writeFileSync).not.toHaveBeenCalled();
    });
});
