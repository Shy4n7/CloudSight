import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
    plugins: [react()],
    root: resolve(__dirname, 'src/renderer'),
    base: './',
    server: {
        port: 3000,
        strictPort: true,
    },
    build: {
        outDir: resolve(__dirname, 'build'),
        emptyOutDir: true,
    },
});
