/**
 * auth.test.js – Unit tests for the authentication module.
 */

const { initDB, closeDB } = require('../../src/main/db');
const { register, login, verifyToken } = require('../../src/main/auth');

describe('Authentication Module', () => {
    beforeAll(() => {
        initDB(':memory:');
    });

    afterAll(() => {
        closeDB();
    });

    test('should register a new user', async () => {
        const res = await register('testuser', 'password123', 'admin');
        expect(res.success).toBe(true);
        expect(res.id).toBeDefined();
    });

    test('should NOT register a duplicate user', async () => {
        const res = await register('testuser', 'newpassword', 'viewer');
        expect(res.success).toBe(false);
        expect(res.error).toBe('Username already exists');
    });

    test('should login successfully with correct credentials', async () => {
        const res = await login('testuser', 'password123');
        expect(res.success).toBe(true);
        expect(res.token).toBeDefined();
        expect(res.user.username).toBe('testuser');
        expect(res.user.role).toBe('admin');
    });

    test('should NOT login with wrong password', async () => {
        const res = await login('testuser', 'wrongpassword');
        expect(res.success).toBe(false);
        expect(res.error).toBe('Invalid credentials');
    });

    test('should NOT login with non-existent user', async () => {
        const res = await login('nobody', 'password');
        expect(res.success).toBe(false);
        expect(res.error).toBe('Invalid credentials');
    });

    test('should verify a valid token', async () => {
        const { token } = await login('testuser', 'password123');
        const payload = verifyToken(token);
        expect(payload).not.toBeNull();
        expect(payload.username).toBe('testuser');
        expect(payload.role).toBe('admin');
    });

    test('should return null for invalid token', () => {
        const payload = verifyToken('not-a-valid-token');
        expect(payload).toBeNull();
    });
});
