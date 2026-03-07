/**
 * auth.js – Local application authentication.
 * Uses bcryptjs for hashing and jsonwebtoken for session tokens.
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDB } = require('./db');
const config = require('./config');
const logger = require('./logger');

/** 
 * Register a new user. 
 * @param {string} username
 * @param {string} password
 * @param {string} role - 'admin' | 'viewer'
 */
async function register(username, password, role = 'viewer') {
    const db = getDB();

    try {
        // Check if user already exists
        const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
        if (existing) {
            return { success: false, error: 'Username already exists' };
        }

        const saltRounds = config.auth.bcryptSaltRounds || 10;
        const hash = await bcrypt.hash(password, saltRounds);

        const stmt = db.prepare(
            `INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)`
        );
        const result = stmt.run(username, hash, role);

        logger.info('User registered', { username, role });
        return { success: true, id: result.lastInsertRowid };
    } catch (err) {
        logger.error('Failed to register user', { error: err.message });
        return { success: false, error: err.message };
    }
}

/** Validate credentials and return a signed JWT. */
async function login(username, password) {
    const db = getDB();

    try {
        const user = db.prepare(`SELECT * FROM users WHERE username = ?`).get(username);

        if (!user) {
            logger.warn('Login failed – user not found', { username });
            return { success: false, error: 'Invalid credentials' };
        }

        const valid = await bcrypt.compare(password, user.password_hash);
        if (!valid) {
            logger.warn('Login failed – wrong password', { username });
            return { success: false, error: 'Invalid credentials' };
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, role: user.role },
            config.auth.jwtSecret,
            { expiresIn: config.auth.jwtExpiresIn }
        );

        logger.info('User logged in', { username, role: user.role });
        return {
            success: true,
            token,
            user: {
                id: user.id,
                username: user.username,
                role: user.role
            }
        };
    } catch (err) {
        logger.error('Login error', { error: err.message });
        return { success: false, error: err.message };
    }
}

/** Verify a JWT and return its payload. */
function verifyToken(token) {
    try {
        return jwt.verify(token, config.auth.jwtSecret);
    } catch (err) {
        logger.warn('Token verification failed', { error: err.message });
        return null;
    }
}

module.exports = { register, login, verifyToken };
