import { defineConfig } from '@playwright/test';

// Usa o Edge do Windows: nenhum navegador precisa ser baixado.
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 2,
  use: { channel: 'msedge', baseURL: 'http://localhost:5860', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1920, height: 1080 } } },
    { name: 'notebook', use: { viewport: { width: 1366, height: 768 } } },
    { name: 'celular', use: { viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:5860',
    reuseExistingServer: false,
  },
});
