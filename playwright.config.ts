import { defineConfig, devices } from '@playwright/test'

// Testes de interface no build de produção (vite preview), com o Chrome instalado na máquina
// (channel: 'chrome'), sem baixar navegadores. Rodar: npm run test:e2e
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4793',
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4793 --strictPort',
    url: 'http://127.0.0.1:4793',
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    { name: 'notebook', use: { viewport: { width: 1366, height: 768 } }, testIgnore: /celular\.spec\.ts/ },
    { name: 'celular', use: { ...devices['Pixel 7'], channel: 'chrome' }, testMatch: /celular\.spec\.ts/ },
  ],
})
