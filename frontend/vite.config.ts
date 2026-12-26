import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Βγάζει από το index.html ό,τι φορτώνει από το ίντερνετ. */
const withoutWebOnly: Plugin = {
  name: 'without-web-only',
  transformIndexHtml: { order: 'pre', handler: html => html.replace(/<!-- web-only -->[\s\S]*?<!-- \/web-only -->/g, '') },
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), mode === 'desktop' && withoutWebOnly],
  server: {
    proxy: {
      '/api': { target: 'http://localhost:8000', changeOrigin: true }
    }
  },
  build: { outDir: 'dist' },
}))
