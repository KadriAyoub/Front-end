import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = `http://127.0.0.1:${process.env.TEACHER_PORT || env.TEACHER_PORT || 3001}`
  return {
    plugins: [react()],
    server: { proxy: { '/api': target } },
    preview: { proxy: { '/api': target } },
  }
})
