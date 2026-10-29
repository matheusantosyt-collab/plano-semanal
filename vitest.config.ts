import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@renderer': resolve('src/renderer/src') } },
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'core+main',
          env: { TZ: 'America/Sao_Paulo' },
          environment: 'node',
          include: ['src/core/**/*.test.ts', 'src/main/**/*.test.ts']
        }
      },
      {
        extends: true,
        test: {
          name: 'renderer',
          env: { TZ: 'America/Sao_Paulo' },
          environment: 'jsdom',
          include: ['src/renderer/**/*.test.{ts,tsx}'],
          setupFiles: ['./vitest.setup.ts']
        }
      }
    ]
  }
})
