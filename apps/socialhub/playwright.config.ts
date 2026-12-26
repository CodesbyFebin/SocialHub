import {defineConfig} from '@playwright/test';

/**
 * Projects = browser × viewport. PW_BROWSERS selects the browsers (default chromium);
 * CI sets PW_BROWSERS=chromium,firefox,webkit for the three-browser matrix.
 */
const browsers = (process.env.PW_BROWSERS ?? 'chromium').split(',').map((b) => b.trim()).filter(Boolean) as Array<'chromium' | 'firefox' | 'webkit'>;
const viewports = [
  {name: 'desktop', use: {viewport: {width: 1440, height: 900}}, touch: false},
  {name: 'mobile', use: {viewport: {width: 390, height: 844}}, touch: true},
];
const projects = browsers.flatMap((browser) =>
  viewports.map((v) => ({
    name: `${browser}-${v.name}`,
    // Firefox has no mobile emulation (isMobile is unsupported), so the mobile
    // project is just a 390x844 viewport there; chromium and webkit get touch.
    use: {
      viewport: v.use.viewport,
      ...(v.touch && browser !== 'firefox' ? {isMobile: true, hasTouch: true} : {}),
      browserName: browser,
      ...(browser === 'chromium' && process.env.CHROMIUM_PATH ? {launchOptions: {executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox']}} : {}),
    },
  })),
);

export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  timeout: 30000,
  use: {baseURL: 'http://127.0.0.1:3711'},
  webServer: {
    command: 'npm start',
    url: 'http://127.0.0.1:3711/api/health',
    reuseExistingServer: false,
    env: {PORT: '3711', HOST: '127.0.0.1', DATABASE_PATH: ':memory:', PUBLIC_ORIGIN: 'http://127.0.0.1:3711', NODE_ENV: 'test', REGISTRATION_OPEN: 'true'},
  },
  projects,
});
