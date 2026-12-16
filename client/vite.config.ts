import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const certificate = readFileSync(new URL('../certs/localhost-cert.pem', import.meta.url));
const key = readFileSync(new URL('../certs/localhost-key.pem', import.meta.url));

export default defineConfig({
  plugins: [react()],
  server: {
    https: { cert: certificate, key },
    proxy: {
      '/api': {
        target: 'https://127.0.0.1:4173',
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: 'wss://127.0.0.1:4173',
        secure: false,
        ws: true,
      },
    },
  },
});
