const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { initDB, seedDemoData } = require('./db');
const logger = require('./logger');
const { setupIpcHandlers } = require('./ipcHandlers');
const { startTray } = require('./tray');

const isDev = process.env.NODE_ENV !== 'production';
let mainWindow;
let splashWindow;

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
        title: 'CloudSight',
        backgroundColor: '#0f172a',
        show: false,
        webPreferences: {
            preload: path.join(__dirname, '../preload/index.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
        },
    });

    if (isDev) {
        mainWindow.loadURL('http://localhost:5173');
    } else {
        mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
    }

    mainWindow.once('ready-to-show', () => {
        setTimeout(() => {
            if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
            mainWindow.show();
            if (isDev) mainWindow.webContents.openDevTools();
        }, 2800);
    });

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
        initDB();
        await seedDemoData();
        logger.info('Database initialised successfully');
    } catch (err) {
        logger.error('Database initialisation failed', { error: err.message });
    }

    createWindow();
    setupIpcHandlers(ipcMain);
    startTray(app, mainWindow);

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
