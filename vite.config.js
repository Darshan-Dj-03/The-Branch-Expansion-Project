import { defineConfig } from 'vite';
export default defineConfig({
  resolve: {
    // Auth must register against the same Firebase App module instance.
    dedupe: ['firebase', '@firebase/app', '@firebase/auth'],
  },
  optimizeDeps: {
    include: ['firebase/app', 'firebase/auth'],
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:3001',
      '/socket.io': { target: 'http://localhost:3001', ws: true },
    },
  },
});
