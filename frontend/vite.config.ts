import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  appType: 'mpa',
  build: {
    rolldownOptions: {
      input: {
        reservations: fileURLToPath(new URL('./index.html', import.meta.url)),
        story: fileURLToPath(new URL('./our-story/index.html', import.meta.url)),
        menu: fileURLToPath(new URL('./the-menu/index.html', import.meta.url)),
        experience: fileURLToPath(new URL('./the-experience/index.html', import.meta.url)),
        chat: fileURLToPath(new URL('./chat.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin.html', import.meta.url)),
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: true,
    // A Windows bind mount does not deliver inotify events into the container,
    // so without polling a save never reaches the browser.
    watch: { usePolling: true },
    // One origin, so there is no CORS configuration and no credentials mode to
    // get wrong. `api` is the compose service name.
    proxy: {
      '/api': {
        target: 'http://api:8000',
        changeOrigin: true,
      },
    },
  },
})
