/**
 * tray.js – System tray icon with status colours.
 * Status levels: 'normal' (green), 'warning' (yellow), 'critical' (red)
 */

const path = require('path');
const logger = require('./logger');

let Tray;
let Menu;
let nativeImage;

let tray = null;

function getIconPath(status = 'normal') {
    // We use webpack/vite's public folder for tray icons.
    // Fall back to a blank nativeImage if icons aren't present yet.
    const iconMap = {
        normal: 'tray-normal.png',
        warning: 'tray-warning.png',
        critical: 'tray-critical.png',
    };

    const iconFile = path.join(__dirname, '../../public/icons', iconMap[status] || iconMap.normal);
    if (!nativeImage) {
        nativeImage = require('electron').nativeImage;
    }
    try {
        return nativeImage.createFromPath(iconFile);
    } catch {
        return nativeImage.createEmpty();
    }
}

function startTray(app, mainWindow) {
    const electron = require('electron');
    Tray = electron.Tray;
    Menu = electron.Menu;
    nativeImage = electron.nativeImage;

    tray = new Tray(getIconPath('normal'));
    tray.setToolTip('CloudSight – Cloud Monitoring');

    const contextMenu = Menu.buildFromTemplate([
        {
            label: 'Open CloudSight',
            click: () => {
                mainWindow.show();
                mainWindow.focus();
            },
        },
        { type: 'separator' },
        {
            label: 'Quit',
            click: () => {
                app.isQuiting = true;
                app.quit();
            },
        },
    ]);

    tray.setContextMenu(contextMenu);

    tray.on('click', () => {
        if (mainWindow.isVisible()) {
            mainWindow.hide();
        } else {
            mainWindow.show();
            mainWindow.focus();
        }
    });

    logger.info('System tray initialised');
}

/** Call this whenever alert status changes to update the tray icon. */
function setTrayStatus(status = 'normal') {
    if (!tray) return;
    tray.setImage(getIconPath(status));
    const tip = {
        normal: 'CloudSight – All Clear',
        warning: 'CloudSight – Warning: Check Dashboard',
        critical: 'CloudSight – Critical Alert!',
    };
    tray.setToolTip(tip[status] || tip.normal);
}

/**
 * Recalculates the tray state by querying active alerts in the database.
 * Ensures the tray color is accurate after an app restart.
 */
function recalculateTrayStateFromDB() {
    try {
        const { getDB } = require('./db');
        const db = getDB();

        const activeAlerts = db.prepare(`
            SELECT severity FROM alerts WHERE status = 'Active'
        `).all();

        if (activeAlerts.some(a => a.severity === 'critical')) {
            setTrayStatus('critical');
        } else if (activeAlerts.some(a => a.severity === 'warning')) {
            setTrayStatus('warning');
        } else {
            setTrayStatus('normal');
        }

        logger.info('Tray state recalculated from database');
    } catch (err) {
        logger.error('Failed to recalculate tray state', { error: err.message });
    }
}

module.exports = { startTray, setTrayStatus, recalculateTrayStateFromDB };
