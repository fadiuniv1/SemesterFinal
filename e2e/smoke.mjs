// Smoke E2E: serve this repo; verify render + console + links + overflow on desktop + mobile.
// Requires Playwright + Chromium:
//   npm install
//   npx playwright install chromium
// Run:  npm run e2e

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = process.env.SMOKE_ROOT
  ? path.resolve(process.env.SMOKE_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' };

function serve() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = url === '/' ? 'index.html' : url.replace(/^\//, '');
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const failures = [];

async function check(viewport, label) {
  const page = await browser.newPage({ viewport });
  const consoleErrors = [];
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  const failedRequests = [];
  page.on('requestfailed', (req) => failedRequests.push(`${req.url()} ${req.failure()?.errorText}`));
  page.on('response', (resp) => { if (resp.status() >= 400 && resp.url().startsWith(base)) failedRequests.push(`${resp.status()} ${resp.url()}`); });

  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForTimeout(800);

  if (!(await page.title())) failures.push(`${label}: page did not render`);
  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (horizontalOverflow) failures.push(`${label}: horizontal overflow`);
  if (consoleErrors.length) failures.push(`${label} console errors: ${consoleErrors.slice(0, 5).join(' | ')}`);
  if (failedRequests.length) failures.push(`${label} failed requests: ${failedRequests.slice(0, 5).join(' | ')}`);

  // Navigate every local HTML link from the home page.
  const links = await page.locator('a[href]').evaluateAll((els) =>
    els.map((a) => a.getAttribute('href')).filter((href) =>
      href && !href.startsWith('http') && !href.startsWith('#') && !href.startsWith('mailto:') && !href.startsWith('javascript:') && !href.endsWith('.pdf')),
  );
  for (const href of [...new Set(links)]) {
    const resp = await page.request.get(new URL(href, base + '/').href).catch(() => null);
    if (!resp || resp.status() >= 400) failures.push(`${label}: broken local link ${href}`);
  }
  await page.close();
}

try {
  await check({ width: 1440, height: 900 }, 'desktop');
  await check({ width: 390, height: 844 }, 'mobile');
} catch (err) {
  failures.push(`exception: ${err.message}`);
} finally {
  await browser.close();
  server.close();
}

if (failures.length) {
  console.error('FAIL\n' + failures.map((f) => `- ${f}`).join('\n'));
  process.exit(1);
}
console.log('PASS: render desktop+mobile, no console/request errors, local links resolve');
