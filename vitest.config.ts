import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    tsconfigPaths: true
  },
  test: {
    environment: 'jsdom',
    passWithNoTests: true,
    include: ['app/**/*.test.{ts,tsx}'],
    maxWorkers: 4,
    setupFiles: ['./test/setup.ts']
  }
})
