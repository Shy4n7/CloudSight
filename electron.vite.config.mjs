import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
    main: {
        // Externalize native addons and Electron itself; local files will be bundled.
        build: {
            rollupOptions: {
                external: ['electron', 'better-sqlite3', 'keytar', 'winston', 'bcryptjs', 'jsonwebtoken', 'nodemailer'],
                input: {
                    index: resolve(__dirname, 'src/main/index.js'),
                },
            },
        },
    },
    preload: {
        build: {
            rollupOptions: {
                external: ['electron'],
                input: {
                    index: resolve(__dirname, 'src/preload/index.js'),
                },
            },
        },
    },
    renderer: {
        root: resolve(__dirname, 'src/renderer'),
        build: {
            rollupOptions: {
                input: {
                    index: resolve(__dirname, 'src/renderer/index.html'),
                },
            },
        },
        plugins: [react()],
    },
});
