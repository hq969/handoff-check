import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { handleAnalyzeRequest } from './api/analyze';

function localApiPlugin(): Plugin {
  return {
    name: 'handoff-check-local-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      server.middlewares.use('/api/analyze', (req, res) => {
        void handleAnalyzeRequest(req, res, {
          GEMINI_API_KEY: env.GEMINI_API_KEY ?? process.env.GEMINI_API_KEY,
          GEMINI_MODEL: env.GEMINI_MODEL ?? process.env.GEMINI_MODEL,
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localApiPlugin()],
  server: {
    port: 5173,
    open: false,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
} as import('vite').UserConfig & { test: { environment: string; include: string[] } });
