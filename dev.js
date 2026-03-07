/**
 * dev.js – Node.js dev launcher.
 * 1. Starts the Vite renderer dev server.
 * 2. Waits until it is ready on port 5173.
 * 3. Spawns Electron pointing at src/main/index.js.
 * 4. Kills both gracefully on Ctrl+C.
 */

const { spawn } = require('child_process');
const http = require('http');
const path = require('path');

const VITE_PORT = 5173;
const ELECTRON_MAIN = path.join(__dirname, 'src', 'main', 'index.js');
// On Windows, .cmd files need shell:true; on Unix, use the regular binary
const IS_WIN = process.platform === 'win32';
// Always use the actual electron binary (.exe on Windows), not the .cmd wrapper,
// so we can pass --require flags with shell:false.
const ELECTRON_BIN = IS_WIN
    ? path.join(__dirname, 'node_modules', 'electron', 'dist', 'electron.exe')
    : path.join(__dirname, 'node_modules', '.bin', 'electron');

let viteProcess = null;
let electronProcess = null;

// ── Start Vite ────────────────────────────────────────────────────────────────
function startVite() {
    return new Promise((resolve) => {
        viteProcess = spawn(
            'node',
            ['node_modules/vite/bin/vite.js', '--config', 'vite.renderer.config.js'],
            { stdio: 'inherit', shell: false, env: { ...process.env, BROWSER: 'none' } }
        );
        viteProcess.on('error', (err) => console.error('[vite]', err.message));
        waitForPort(VITE_PORT, resolve);
    });
}

function waitForPort(port, cb, attempts = 0) {
    if (attempts > 60) { console.error('Vite never came up'); process.exit(1); }
    const req = http.get(`http://localhost:${port}`, () => { req.destroy(); cb(); });
    req.on('error', () => setTimeout(() => waitForPort(port, cb, attempts + 1), 500));
    req.setTimeout(500, () => { req.destroy(); setTimeout(() => waitForPort(port, cb, attempts + 1), 500); });
}

// ── Start Electron ────────────────────────────────────────────────────────────
function startElectron() {
    const devEnv = { ...process.env, NODE_ENV: 'development' };
    delete devEnv.ELECTRON_RUN_AS_NODE; // Critical fix for system-wide override

    electronProcess = spawn(
        ELECTRON_BIN,
        ['.'],
        {
            stdio: 'inherit',
            shell: false,
            env: devEnv,
        }
    );
    electronProcess.on('error', (err) => console.error('[electron]', err.message));
    electronProcess.on('close', (code) => {
        console.log(`[electron] exited with code ${code}`);
        cleanup();
    });
}

// ── Cleanup ───────────────────────────────────────────────────────────────────
function cleanup() {
    if (viteProcess && !viteProcess.killed) viteProcess.kill();
    if (electronProcess && !electronProcess.killed) electronProcess.kill();
    process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

// ── Main ──────────────────────────────────────────────────────────────────────
(async () => {
    console.log('[dev] Starting Vite renderer dev server…');
    await startVite();
    console.log(`[dev] Vite ready on http://localhost:${VITE_PORT}`);
    console.log('[dev] Launching Electron…');
    startElectron();
})();
