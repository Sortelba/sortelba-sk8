import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { seo } from './seo'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), seo()],
  define: { __BUILD_YEAR__: new Date().getFullYear() },
})
