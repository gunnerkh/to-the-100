import { defineConfig } from 'vitest/config'

// A fixed time zone with daylight saving time, so local-day tests behave the same on every machine and in CI.
// Set before the test workers start, so every Date in the tests uses it.
process.env.TZ = 'Europe/London'

export const config = defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
  },
})

// Vitest loads the config file's default export; named exports are used everywhere else.
export default config
