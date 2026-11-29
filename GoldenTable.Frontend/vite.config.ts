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
  },
})
