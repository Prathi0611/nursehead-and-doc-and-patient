import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// Specific routes come first. The Node server handles records, the help assistant and department suggestions.
// Everything else under /api goes to Laravel.
const apiProxy = {
  '/api/assistant': 'http://127.0.0.1:8787',
  '/api/records': 'http://127.0.0.1:8787',
  '/api/department': 'http://127.0.0.1:8787',
  '/api': 'http://127.0.0.1:8000',
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
})