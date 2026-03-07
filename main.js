/**
 * main.js – Windows-only Production Main Process
 * Integrated with production splash screen and electron-builder.
 */

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { initDB, seedDemoData } = require('./src/main/db');
const logger = require('./src/main/logger');
const { setupIpcHandlers } = require('./src/main/ipcHandlers');
const { startTray, recalculateTrayStateFromDB } = require('./src/main/tray');
const collector = require('./src/main/collector/index');

const isDev = !app.isPackaged;
let mainWindow;
let splashWindow;

// Production Splash HTML
const splashContent = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { margin: 0; background: #0f172a; color: #f8fafc; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; border: 1px solid #1e293b; overflow: hidden; }
        .logo { background: #3b82f6; width: 64px; height: 64px; border-radius: 16px; margin-bottom: 20px; box-shadow: 0 0 30px rgba(59, 130, 246, 0.4); }
        h1 { font-size: 24px; margin: 0; font-weight: 800; letter-spacing: -0.025em; }
        p { font-size: 12px; color: #64748b; margin: 8px 0 0 0; text-transform: uppercase; font-weight: 600; letter-spacing: 0.05em; }
        .loader { width: 120px; height: 2px; background: #1e293b; margin-top: 24px; position: relative; overflow: hidden; }
        .bar { position: absolute; left: -100%; height: 100%; width: 100%; background: #3b82f6; animation: L 2s infinite; }
        @keyframes L { 0% { left: -100%; } 50% { left: 0; } 100% { left: 100%; } }
    </style>
</head>
<body>
    <div class="logo"></div>
    <h1>CloudSight</h1>
    <p>Multi-Cloud Resource Monitoring System</p>
    <div class="loader"><div class="bar"></div></div>
</body>
</html>
`;

function createSplashScreen() {
    splashWindow = new BrowserWindow({
        width: 480,
        height: 340,
        frame: false,
        transparent: true,
        alwaysOnTop: true,
        show: false,
        backgroundColor: '#0f172a',
        webPreferences: { nodeIntegration: false, contextIsolation: true }
    });

    splashWindow.loadURL(`data:text/html;base64,${Buffer.from(splashContent).toString('base64')}`);
    splashWindow.once('ready-to-show', () => splashWindow.show());
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 1024,
        minHeight: 640,
        title: 'CloudSight – Infrastructure Monitor',
        backgroundColor: '#0f172a',
        show: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
        },
    });

    if (isDev) {
        mainWindow.loadURL('http://localhost:3000');
    } else {
        mainWindow.loadFile(path.join(__dirname, 'build/index.html'));
    }

    mainWindow.setMenuBarVisibility(false);
    mainWindow.autoHideMenuBar = true;

    mainWindow.show();

    setTimeout(() => {
        if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
        logger.info('CloudSight Main UI forced show successfully');
    }, 2800);


    mainWindow.on('close', (e) => {
        if (!app.isQuiting) {
            e.preventDefault();
            mainWindow.hide();
        }
    });
}

app.whenReady().then(async () => {
    logger.updateLogDir(app);
    createSplashScreen();

    try {
        // SQLite path uses getPath('userData') internally via initDB()
        await initDB();
        await seedDemoData();

        createWindow();
        setupIpcHandlers(ipcMain);
        startTray(app, mainWindow);

        recalculateTrayStateFromDB();
        collector.startPolling();

        logger.info('CloudSight core engine initialised');
    } catch (err) {
        const { dialog } = require('electron');
        dialog.showErrorBox('Startup failure', err.stack || err.message);
        logger.error('Startup failure', { error: err.stack || err.message });
        app.quit();
    }

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
    app.isQuiting = true;
});
