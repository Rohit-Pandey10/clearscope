import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, /api and /auth/callback are proxied to the Express backend so no CORS setup is needed.
export default defineConfig({
  plugins: [react()],
  test: { include: ['src/**/*.test.jsx'] },
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
      '/auth/callback': 'http://localhost:8080',
    },
  },
});
