/**
 * db.test.js – Unit tests for the database module.
 */

const { initDB, getDB, closeDB } = require('../../src/main/db');
const path = require('path');
const fs = require('fs');

describe('Database Module', () => {
    beforeEach(() => {
        // Start with a clean in-memory database for each test
        initDB(':memory:');
    });

    afterEach(() => {
        closeDB();
    });

    test('should initialise and create tables', () => {
        const db = getDB();
        expect(db.open).toBe(true);

        // Check if tables exist by querying sqlite_master
        const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t => t.name);

        expect(tables).toContain('users');
        expect(tables).toContain('metrics');
        expect(tables).toContain('analytics');
        expect(tables).toContain('alerts');
        expect(tables).toContain('settings');
        expect(tables).toContain('migrations');
    });

    test('should apply migrations once', () => {
        const db = getDB();
        const migrationCount = db.prepare('SELECT COUNT(*) as count FROM migrations').get().count;
        expect(migrationCount).toBeGreaterThan(0);

        // Re-initialising should not throw or duplicate migrations
        initDB(':memory:');
        const newCount = getDB().prepare('SELECT COUNT(*) as count FROM migrations').get().count;
        expect(newCount).toBe(migrationCount);
    });

    test('should insert and retrieve data', () => {
        const db = getDB();

        // Test users table
        const stmt = db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)');
        stmt.run('admin', 'hash123', 'admin');

        const user = db.prepare('SELECT * FROM users WHERE username = ?').get('admin');
        expect(user.username).toBe('admin');
        expect(user.role).toBe('admin');
    });

    test('should prevent invalid roles', () => {
        const db = getDB();
        const stmt = db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)');

        expect(() => {
            stmt.run('invalid', 'hash', 'superpower');
        }).toThrow();
    });

    test('should handle foreign key constraints', () => {
        const db = getDB();

        // Insert a metric
        const metricId = db.prepare(`
      INSERT INTO metrics (account_id, provider, instance_id, metric_name, value) 
      VALUES (?, ?, ?, ?, ?)
    `).run('acc1', 'aws', 'i-123', 'CPU', 50.5).lastInsertRowid;

        // Insert an analytic linked to that metric
        db.prepare(`
      INSERT INTO analytics (metric_id, type, severity) 
      VALUES (?, ?, ?)
    `).run(metricId, 'threshold', 'warning');

        // Trying to insert an analytic with non-existent metric_id should fail
        expect(() => {
            db.prepare(`
        INSERT INTO analytics (metric_id, type, severity) 
        VALUES (?, ?, ?)
      `).run(999, 'threshold', 'info');
        }).toThrow();
    });
});
