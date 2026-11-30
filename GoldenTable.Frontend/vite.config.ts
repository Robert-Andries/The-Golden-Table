/// <reference types="vitest/config" />
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // Tests never reach a real server: every request goes to the mock in src/test/mockApi.ts
    env: {
      VITE_API_BASE_URL: 'http://api.test',
      VITE_KEYCLOAK_API_CLIENT_ID: 'goldentable-confidential-client',
    },
    css: { modules: { classNameStrategy: 'non-scoped' } },
    // lcov is the format SonarQube Cloud reads; only used by `npm run test:coverage`
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcovonly'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
    },
  },
})
