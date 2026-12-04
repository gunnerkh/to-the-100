import { defineConfig } from 'vitest/config'

export const config = defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
  },
})

// Vitest loads the config file's default export; named exports are used everywhere else.
export default config
