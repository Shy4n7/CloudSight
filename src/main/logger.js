/**
 * logger.js – Winston logger instance.
 * All services import this to avoid scattered console.logs.
 *
 * IMPORTANT: Do NOT call require('electron') at module load time here.
 * Doing so caches the npm 'electron' package path in Node's require cache,
 * which prevents src/main/index.js from getting the real Electron API.
 * Instead, log to the current directory initially and update the log path
 * after the app is ready via updateLogDir().
 */

const { createLogger, format, transports } = require('winston');
const path = require('path');

// Log to CWD initially; call updateLogDir(app) once Electron app is ready.
let logDir = '.';

const fileTransport = new transports.File({
    filename: path.join(logDir, 'cloudsight.log'),
    maxsize: 5 * 1024 * 1024, // 5 MB
    maxFiles: 3,
    tailable: true,
});

const errorTransport = new transports.File({
    filename: path.join(logDir, 'cloudsight-error.log'),
    level: 'error',
});

const logger = createLogger({
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    format: format.combine(
        format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        format.errors({ stack: true }),
        format.splat(),
        format.json()
    ),
    transports: [fileTransport, errorTransport],
});

// In dev, also print to console with colours
if (process.env.NODE_ENV !== 'production') {
    logger.add(
        new transports.Console({
            format: format.combine(format.colorize(), format.simple()),
        })
    );
}

/**
 * Call this once `app` is ready to redirect log files to the correct userData directory.
 * @param {Electron.App} app
 */
function updateLogDir(app) {
    try {
        const userDataPath = app.getPath('userData');
        fileTransport.filename = path.join(userDataPath, 'cloudsight.log');
        errorTransport.filename = path.join(userDataPath, 'cloudsight-error.log');
        logger.info(`Log directory updated to: ${userDataPath}`);
    } catch (err) {
        logger.warn('Could not update log directory', { error: err.message });
    }
}

module.exports = logger;
module.exports.updateLogDir = updateLogDir;
