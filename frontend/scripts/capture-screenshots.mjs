import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const outDir = path.resolve(process.cwd(), '..', 'docs', 'screenshots');
fs.mkdirSync(outDir, { recursive: true });

const BASE = 'http://localhost:3000';

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const runtimeErrors = [];
  page.on('pageerror', (err) => runtimeErrors.push(`pageerror: ${err.message}`));
  page.on('response', (res) => {
    if (res.status() >= 500) {
      runtimeErrors.push(`HTTP ${res.status()} on ${res.url()}`);
    }
  });

  // 1. Home (Light Mode)
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(outDir, '01-home-light.png'), fullPage: false });

  // 2. Home (Dark Mode)
  await page.getByRole('button', { name: /Switch to dark theme/i }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, '02-home-dark.png'), fullPage: false });
  // Switch back to crisp light for operational views
  await page.getByRole('button', { name: /Switch to light theme/i }).click();
  await page.waitForTimeout(300);

  // 3. Explore Events Grid
  await page.goto(`${BASE}/events`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(outDir, '03-explore-events.png'), fullPage: false });

  // 4. 8-Role RBAC Login Page
  await page.goto(`${BASE}/auth/login`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, '04-rbac-login.png'), fullPage: false });

  // 5. Member Ticket Wallet (QR Boarding Pass)
  await page.getByRole('button', { name: /Member \/ Attendee/i }).click();
  await page.waitForURL(/\/events/);
  await page.goto(`${BASE}/tickets`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(outDir, '05-ticket-wallet-qr.png'), fullPage: false });

  // 6. Organizer Multi-Tenant Workspaces & Split Event Builder
  await page.goto(`${BASE}/auth/login`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Workspace Organizer/i }).click();
  await page.waitForURL(/\/workspaces/);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(outDir, '06-saas-workspaces.png'), fullPage: false });

  // 7. Venue Check-In Console (CHECKIN_STAFF)
  await page.goto(`${BASE}/auth/login`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Check-In Staff/i }).click();
  await page.waitForURL(/\/checkin/);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(outDir, '07-checkin-console.png'), fullPage: false });

  // 8. Admin Command Center + Live Email Inspector
  await page.goto(`${BASE}/auth/login`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Platform Admin/i }).click();
  await page.waitForURL(/\/admin/);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(outDir, '08-admin-command-center.png'), fullPage: false });

  await page.getByRole('button', { name: 'Email Inspector' }).click();
  await page.waitForTimeout(600);
  // Click first email to render live HTML preview
  const firstEmailBtn = page.locator('button:has-text("To:")').first();
  if (await firstEmailBtn.isVisible()) {
    await firstEmailBtn.click();
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: path.join(outDir, '09-email-inspector.png'), fullPage: false });

  await browser.close();

  if (runtimeErrors.length > 0) {
    console.error('Runtime errors detected during screenshot capture:', runtimeErrors);
    process.exit(1);
  }

  console.log(`Captured 9 verified screenshots cleanly to ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
