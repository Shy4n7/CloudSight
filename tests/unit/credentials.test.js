/**
 * credentials.test.js
 * Unit tests for the credentials module.
 */

const credentials = require('../../src/main/credentials');
const keytar = require('keytar');
const { CloudWatchClient } = require('@aws-sdk/client-cloudwatch');

// Mock keytar
jest.mock('keytar', () => {
    const store = {};
    return {
        setPassword: jest.fn(async (service, account, password) => {
            store[`${service}:${account}`] = password;
        }),
        getPassword: jest.fn(async (service, account) => {
            return store[`${service}:${account}`] || null;
        }),
        deletePassword: jest.fn(async (service, account) => {
            const key = `${service}:${account}`;
            if (store[key]) {
                delete store[key];
                return true;
            }
            return false;
        })
    };
});

// Mock AWS SDK
jest.mock('@aws-sdk/client-cloudwatch', () => {
    return {
        CloudWatchClient: jest.fn(() => ({
            send: jest.fn(),
            destroy: jest.fn()
        })),
        ListMetricsCommand: jest.fn()
    };
});

describe('Credentials Module', () => {
    const profile = 'test-profile';
    const accessKey = 'AKIA123';
    const secretKey = 'SECRET456';

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('should save and retrieve AWS credentials', async () => {
        await credentials.saveAWSCredentials(profile, accessKey, secretKey);

        expect(keytar.setPassword).toHaveBeenCalledWith(
            'CloudSight',
            `aws:${profile}`,
            JSON.stringify({ accessKeyId: accessKey, secretAccessKey: secretKey })
        );

        const fetched = await credentials.getAWSCredentials(profile);
        expect(fetched).toEqual({ accessKeyId: accessKey, secretAccessKey: secretKey });
    });

    test('should delete AWS credentials', async () => {
        await credentials.saveAWSCredentials(profile, accessKey, secretKey);
        const deleted = await credentials.deleteAWSCredentials(profile);

        expect(deleted).toBe(true);
        expect(keytar.deletePassword).toHaveBeenCalledWith('CloudSight', `aws:${profile}`);

        const fetched = await credentials.getAWSCredentials(profile);
        expect(fetched).toBeNull();
    });

    test('should validate credentials successfully', async () => {
        await credentials.saveAWSCredentials(profile, accessKey, secretKey);

        const result = await credentials.validateAWSCredentials(profile);

        expect(result.success).toBe(true);
        expect(CloudWatchClient).toHaveBeenCalled();
    });

    test('should return error if credentials not found during validation', async () => {
        await credentials.deleteAWSCredentials(profile);
        const result = await credentials.validateAWSCredentials(profile);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Credentials not found');
    });

    test('should handle AWS validation failure (permanent failure)', async () => {
        await credentials.saveAWSCredentials(profile, accessKey, secretKey);

        // Setup mock to throw every time (max retries exceeded)
        const mockSend = jest.fn().mockRejectedValue(new Error('Persistent Invalid token'));
        CloudWatchClient.mockImplementationOnce(() => ({
            send: mockSend,
            destroy: jest.fn()
        }));

        const result = await credentials.validateAWSCredentials(profile);

        expect(result.success).toBe(false);
        expect(result.error).toContain('Persistent Invalid token');

        // withRetry with 3 maxRetries does: try 1 (attempt 0), fail, retry 1 (attempt 1), fail, retry 2 (attempt 2), fail, retry 3 (attempt 3), fail -> throw. Total 4 calls.
        expect(mockSend).toHaveBeenCalledTimes(4);
    }, 15000); // Increase timeout for retries
});
