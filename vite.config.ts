import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    base: '/tile/',
    plugins: [react()],
    // Keep the CRA output layout that server.cjs and the Dockerfile expect.
    build: { outDir: 'build', assetsDir: 'static' },
    server: { port: 3000 },
    test: { environment: 'jsdom' },
});
