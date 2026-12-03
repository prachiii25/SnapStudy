import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function localGeminiApiPlugin() {
  return {
    name: 'local-gemini-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) {
        process.env.GEMINI_API_KEY = env.GEMINI_API_KEY
      }
      if (env.VITE_GEMINI_API_KEY && !process.env.VITE_GEMINI_API_KEY) {
        process.env.VITE_GEMINI_API_KEY = env.VITE_GEMINI_API_KEY
      }

      server.middlewares.use('/api/gemini', async (req, res) => {
        const { default: handler } = await import('./api/gemini.js')
        await handler(req, res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localGeminiApiPlugin()],
})
