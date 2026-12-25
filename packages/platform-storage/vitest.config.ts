import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // An upgrade of a real file can take a few seconds when other tests run beside it.
    testTimeout: 30_000,
    globalSetup: ['./testing/sqlcipher/globalSetup.ts'],
  },
})
