// Gemeinsamer Browser-Start für Tests. GPU=1 nutzt die echte Grafikkarte.
import { createRequire } from 'node:module';
import { globSync } from 'node:fs';
import { homedir } from 'node:os';
const dir = globSync(homedir() + '/.npm/_npx/*/node_modules/playwright')[0];
export const { chromium } = createRequire(import.meta.url)(dir);
export async function open(opts = {}) {
  const exe = globSync(homedir() + '/.cache/ms-playwright/chromium-1223/chrome-linux*/chrome')[0];
  return chromium.launch({ executablePath: exe, headless: true, args: ['--headless=new', '--enable-gpu', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'], ...opts });
}
