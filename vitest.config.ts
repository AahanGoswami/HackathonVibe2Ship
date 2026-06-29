import { defineConfig } from 'vitest/config'

// Test runner config kept separate from vite.config.ts so the app build
// (tsc -b) stays decoupled from Vitest's type surface.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
