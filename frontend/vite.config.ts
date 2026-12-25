import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: {
        // Libraries change rarely. In their own files, browsers keep them between releases.
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three/ },
            { name: 'charts', test: /node_modules[\\/](recharts|d3-|victory)/ },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    // While developing, the Python backend answers API requests.
    proxy: { '/api': 'http://localhost:3000' },
  },
});
