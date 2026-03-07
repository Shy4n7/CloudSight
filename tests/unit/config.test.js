/**
 * config.test.js – Basic unit test for config defaults.
 */

const config = require('../../src/main/config');

describe('config', () => {
    test('pollingIntervalMs defaults to 5 minutes', () => {
        expect(config.pollingIntervalMs).toBe(5 * 60 * 1000);
    });

    test('retentionDays defaults to 30', () => {
        expect(config.retentionDays).toBe(30);
    });

    test('alerting cooldown defaults to 15 minutes', () => {
        expect(config.alerting.cooldownMs).toBe(15 * 60 * 1000);
    });

    test('CPU threshold defaults to 80%', () => {
        expect(config.thresholds.cpuPercent).toBe(80);
    });

    test('auth jwtExpiresIn defaults to 8h', () => {
        expect(config.auth.jwtExpiresIn).toBe('8h');
    });
});
