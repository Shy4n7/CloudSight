/**
 * db.js – SQLite (better-sqlite3) initialisation and migrations.
 * Handles schema creation, updates, and connection management.
 */

const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs'); // Needed for seeding default user
const logger = require('./logger');

let db;

/**
 * Returns the active database instance.
 * @returns {Database.Database}
 */
function getDB() {
  if (!db) throw new Error('Database not initialised. Call initDB() first.');
  return db;
}

/**
 * Initialises the SQLite database.
 * @param {string} [customPath] - Optional path for testing (e.g. :memory:)
 */
function initDB(customPath) {
  let dbPath;

  if (customPath) {
    dbPath = customPath;
  } else {
    try {
      const { app } = require('electron');
      dbPath = path.join(app.getPath('userData'), 'cloudsight.db');
    } catch (err) {
      // Fallback for non-electron environments if no customPath provided
      dbPath = path.join(process.cwd(), 'cloudsight.db');
      logger.warn('Electron app not available, falling back to CWD for database', { dbPath });
    }
  }

  logger.info(`Opening SQLite database at: ${dbPath}`);

  try {
    db = new Database(dbPath, {
      verbose: (msg) => logger.debug(msg),
      fileMustExist: false
    });

    // Performance and safety pragmas
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');

    // Run migrations
    runMigrations();

    logger.info('Database initialised successfully');
    return db;
  } catch (err) {
    logger.error('Failed to open database', { error: err.message });
    throw err;
  }
}

/**
 * Simple migration runner.
 */
function runMigrations() {
  // 1. Ensure migrations table exists
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const migrations = [
    {
      id: 1,
      name: 'initial_schema',
      up: `
        -- Users table
        CREATE TABLE IF NOT EXISTS users (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          username        TEXT    UNIQUE NOT NULL,
          password_hash   TEXT    NOT NULL,
          role            TEXT    NOT NULL CHECK(role IN ('admin', 'viewer')),
          created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        -- Metrics table
        CREATE TABLE IF NOT EXISTS metrics (
          id          INTEGER PRIMARY KEY AUTOINCREMENT,
          account_id  TEXT    NOT NULL,
          provider    TEXT    NOT NULL,
          instance_id TEXT    NOT NULL,
          metric_name TEXT    NOT NULL,
          value       REAL    NOT NULL,
          unit        TEXT    DEFAULT '',
          timestamp   DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_metrics_timestamp ON metrics(timestamp);
        CREATE INDEX IF NOT EXISTS idx_metrics_instance  ON metrics(instance_id);

        -- Analytics Recommendations table (Anomaly detector, sizing info, etc.)
        CREATE TABLE IF NOT EXISTS analytics (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          metric_id       INTEGER REFERENCES metrics(id) ON DELETE CASCADE,
          type            TEXT    NOT NULL,
          recommendation  TEXT,
          severity        TEXT    NOT NULL CHECK(severity IN ('info', 'warning', 'critical')),
          resolved        INTEGER DEFAULT 0,
          created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_analytics_severity ON analytics(severity);

        -- Settings table
        CREATE TABLE IF NOT EXISTS settings (
          key   TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `
    },
    {
      id: 2,
      name: 'add_cloud_accounts',
      up: `
          CREATE TABLE IF NOT EXISTS cloud_accounts (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            profile_name TEXT    UNIQUE NOT NULL,
            provider    TEXT    NOT NULL CHECK(provider IN ('aws', 'azure', 'gcp')),
            region      TEXT    DEFAULT 'us-east-1',
            active      INTEGER DEFAULT 1,
            created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
          );
        `
    },
    {
      id: 3,
      name: 'recreate_alerts_v2',
      up: `
          DROP TABLE IF EXISTS alerts;
          CREATE TABLE alerts (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            instance_id     TEXT    NOT NULL,
            provider        TEXT    NOT NULL,
            alert_type      TEXT    NOT NULL,
            severity        TEXT    NOT NULL CHECK(severity IN ('info', 'warning', 'critical')),
            message         TEXT    NOT NULL,
            status          TEXT    NOT NULL CHECK(status IN ('Active', 'Resolved')),
            created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
            resolved_at     DATETIME,
            last_notified_at DATETIME
          );
          CREATE INDEX IF NOT EXISTS idx_alerts_instance ON alerts(instance_id);
          CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
        `
    },
    {
      id: 4,
      name: 'add_recovery_streak_to_alerts',
      up: `
            ALTER TABLE alerts ADD COLUMN recovery_streak INTEGER DEFAULT 0;
        `
    },
    {
      id: 5,
      name: 'add_historical_analytics',
      up: `
          CREATE TABLE IF NOT EXISTS analytics_historical (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            instance_id     TEXT    NOT NULL,
            provider        TEXT    NOT NULL,
            daily_avg_cpu   REAL    NOT NULL,
            trend_direction TEXT    NOT NULL CHECK(trend_direction IN ('Increasing', 'Stable', 'Decreasing')),
            calculated_at   DATETIME DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS idx_historical_instance ON analytics_historical(instance_id);
          CREATE INDEX IF NOT EXISTS idx_historical_date ON analytics_historical(calculated_at);
        `
    },
    {
      id: 6,
      name: 'add_demo_flag_to_accounts',
      up: `
          ALTER TABLE cloud_accounts ADD COLUMN demo INTEGER DEFAULT 0;
      `
    }
  ];

  const applied = db.prepare('SELECT name FROM migrations').all().map(m => m.name);

  for (const m of migrations) {
    if (!applied.includes(m.name)) {
      logger.info(`Applying migration: ${m.name}`);
      try {
        db.transaction(() => {
          db.exec(m.up);
          db.prepare('INSERT INTO migrations (id, name) VALUES (?, ?)').run(m.id, m.name);
        })();
      } catch (err) {
        logger.error(`Migration failed: ${m.name}`, { error: err.message });
        throw err;
      }
    }
  }
}

/**
 * Seeds the database with initial demo data.
 */
async function seedDemoData() {
  const currentDB = getDB();

  // Guard: Demo data only seeded if cloud_accounts table empty
  const accountCount = currentDB.prepare('SELECT COUNT(*) as count FROM cloud_accounts').get().count;
  if (accountCount > 0) return;

  logger.info('Seeding initial demo data...');

  // 1. Default User: admin
  const existingUser = currentDB.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!existingUser) {
    logger.info('Seeding default administrator (admin)...');
    const hash = await bcrypt.hash('admin123', 10);
    currentDB.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)')
      .run('admin', hash, 'admin');
  }

  // 2. Demo Cloud Accounts
  const insertAccount = currentDB.prepare('INSERT INTO cloud_accounts (profile_name, provider, region, demo) VALUES (?, ?, ?, 1)');
  insertAccount.run('AWS Production Demo', 'aws', 'us-east-1');
  insertAccount.run('Azure Enterprise Demo', 'azure', 'East US');
  insertAccount.run('GCP Cloud Demo', 'gcp', 'us-central1');

  // 3. Demo Instances & Trends Configuration
  const demoConfigs = [
    { id: 'i-aws-01', provider: 'aws', trend: 'Increasing' },
    { id: 'i-aws-02', provider: 'aws', trend: 'Stable' },
    { id: 'vm-azure-01', provider: 'azure', trend: 'Stable' },
    { id: 'gcp-instance-01', provider: 'gcp', trend: 'Decreasing' }
  ];

  const now = new Date();
  const insertMetric = currentDB.prepare(`
    INSERT INTO metrics (account_id, provider, instance_id, metric_name, value, unit, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  currentDB.transaction(() => {
    // 4. Seed 7 days of historical metrics
    for (const config of demoConfigs) {
      // Historical Analytics - simplified entry for trend logic
      currentDB.prepare(`
        INSERT INTO analytics_historical (instance_id, provider, daily_avg_cpu, trend_direction)
        VALUES (?, ?, ?, ?)
      `).run(config.id, config.provider, 45.0, config.trend);

      for (let day = 7; day >= 0; day--) {
        // Average CPU for the day based on trend
        let dailyBase = 45;
        if (config.trend === 'Increasing') dailyBase = 25 + (7 - day) * 5.7; // Approx 25% to 65%
        if (config.trend === 'Decreasing') dailyBase = 65 - (7 - day) * 5.7; // Approx 65% to 25%

        // Seed 4 points per day (every 6 hours)
        for (let hour = 0; hour < 24; hour += 6) {
          const timestamp = new Date(now.getTime() - (day * 24 * 60 * 60 * 1000) - (hour * 60 * 60 * 1000));

          let value = dailyBase + (Math.random() * 20 - 10); // +/- 10% jitter

          // One spike event (92%) for alert demo on i-aws-01, roughly 6 hours ago
          if (config.id === 'i-aws-01' && day === 0 && hour === 6) {
            value = 92.5;
          }

          insertMetric.run(
            config.provider + '-demo',
            config.provider,
            config.id,
            'CPUUtilization',
            Math.min(100, Math.max(0, value)),
            'Percent',
            timestamp.toISOString()
          );
        }
      }
    }

    // 5. Seed Alerts
    const insertAlert = currentDB.prepare(`
      INSERT INTO alerts (instance_id, provider, alert_type, severity, message, status, created_at, resolved_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // 1 Active Critical alert (corresponds to our 92.5% spike)
    insertAlert.run(
      'i-aws-01',
      'aws',
      'CPUUtilization',
      'critical',
      'Critical: CPU Utilization spiked to 92.5% on i-aws-01',
      'Active',
      new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString(),
      null
    );

    // 1 Resolved alert
    insertAlert.run(
      'vm-azure-01',
      'azure',
      'CPUUtilization',
      'warning',
      'Resolved: High memory pressure detected and mitigated on vm-azure-01',
      'Resolved',
      new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString()
    );
  })();

  logger.info('Demo data seeding complete.');
}

/**
 * Closes the database connection.
 */
function closeDB() {
  if (db && db.open) {
    db.close();
    db = null;
    logger.info('Database connection closed');
  }
}

module.exports = { initDB, getDB, closeDB, seedDemoData };
