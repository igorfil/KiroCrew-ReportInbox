import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  resolve: {
    alias: {
      '@kirocrew/app-sdk': path.resolve(__dirname, 'mock-sdk.ts'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5180,
  },
})