import { defineConfig, devices } from '@playwright/test';

const API_PORT = 8001;
const WEB_PORT = 4300;
const WEB_URL = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: './tests',
  // Os testes compartilham um único banco (ex.: estatísticas x cadastro),
  // então rodam em sequência para não haver interferência.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',

  use: {
    // Tudo passa pelo front (inclusive as chamadas de API), testando também o proxy
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],

  webServer: [
    {
      name: 'api',
      command: 'node scripts/start-api.mjs',
      url: `http://localhost:${API_PORT}/api/`,
      env: { E2E_API_PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      name: 'web',
      command: `pnpm --dir ../web exec ng serve --port ${WEB_PORT}`,
      url: WEB_URL,
      env: { API_URL: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
