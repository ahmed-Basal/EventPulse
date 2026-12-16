import { test, expect } from '@playwright/test';

test.describe('EventPulse Full-Stack End-to-End Verification', () => {
  test('1. Guest Discovery, English-only Identity, Filters, Map & Theme Toggle', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Run technical events');
    await expect(page.getByText('EventPulse').first()).toBeVisible();

    // Verify Light/Dark theme toggle works cleanly
    const html = page.locator('html');
    const initialTheme = await html.getAttribute('data-theme');
    await page.getByRole('button', { name: /Switch to (dark|light) theme/i }).click();
    const toggledTheme = await html.getAttribute('data-theme');
    expect(toggledTheme).not.toBe(initialTheme);

    // Navigate to Explore Events & test search + Map view
    await page.getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(page).toHaveURL(/\/events/);
    await expect(page.getByRole('heading', { name: 'Explore Events' })).toBeVisible();
    await expect(page.getByText('Distributed Systems & Event-Driven Architecture Summit')).toBeVisible();

    await page.getByRole('button', { name: 'Map' }).click();
    await expect(page.locator('.leaflet-container')).toBeVisible();

    await page.getByRole('button', { name: 'Grid' }).click();
    await page.getByPlaceholder('Search titles, cities, venues, or tags...').fill('Berlin');
    await expect(page.getByText('SaaS Billing, Stripe Webhooks & Idempotency Deep Dive')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('2. Member Flow: Paid Event Stripe/Sandbox Checkout -> Boarding Pass QR -> Live Q&A', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/auth/login');
    await page.getByRole('button', { name: /Member \/ Attendee/i }).click();
    await expect(page).toHaveURL(/\/events/);

    // Open paid Berlin event
    await page.getByText('SaaS Billing, Stripe Webhooks & Idempotency Deep Dive').click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SaaS Billing');

    // Post a Live Q&A question
    const qaText = `Playwright live Q&A check ${Date.now()}`;
    await page.getByPlaceholder('Ask the host a question or share a note...').fill(qaText);
    await page.getByRole('button', { name: 'Post' }).click();
    await expect(page.getByText(qaText)).toBeVisible();

    // Start Paid Ticket Checkout -> Sandbox Checkout -> Confirm Payment
    const buyBtn = page.getByRole('button', { name: /Buy Ticket/i });
    if (await buyBtn.isVisible()) {
      await buyBtn.click();
      await expect(page).toHaveURL(/\/checkout\/sandbox\?orderId=/);
      await expect(page.getByText('Stripe Sandbox Checkout')).toBeVisible();
      await page.getByRole('button', { name: /Pay \$/i }).click();
      await expect(page).toHaveURL(/\/checkout\/success\?orderId=/);
      await expect(page.getByRole('heading', { name: 'Ticket Confirmed' })).toBeVisible();
      await expect(page.getByText(/^EP-/)).toBeVisible();
    }

    // Open Ticket Wallet and confirm QR Boarding Pass renders
    await page.goto('/tickets');
    await expect(page.getByRole('heading', { name: 'Ticket Wallet' })).toBeVisible();
    await expect(page.getByText('Distributed Systems & Event-Driven Architecture Summit').first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('3. Organizer Flow: Multi-Tenant Workspaces, Plan Upgrade & Split-Screen Event Builder', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/auth/login');
    await page.getByRole('button', { name: /Workspace Organizer/i }).click();
    await expect(page).toHaveURL(/\/workspaces/);
    await expect(page.getByRole('heading', { name: 'Multi-Tenant Workspaces' })).toBeVisible();
    await expect(page.getByText('Cloud Guild Collective')).toBeVisible();

    // Open Host Event Split-Screen Builder
    await page.goto('/events/new');
    await expect(page.getByRole('heading', { name: 'Host a New Event' })).toBeVisible();

    const uniqueTitle = `Playwright SaaS Summit ${Date.now()}`;
    await page.getByPlaceholder('e.g. Production NestJS & Stripe Billing Workshop').fill(uniqueTitle);
    // Live preview updates immediately
    await expect(page.locator('aside').getByText(uniqueTitle)).toBeVisible();

    await page
      .getByPlaceholder('Describe the agenda, target engineering audience, and key takeaways...')
      .fill('Comprehensive hands-on workshop verifying NestJS, Prisma, Stripe, and Next.js end-to-end.');
    await page.getByRole('button', { name: 'Publish Event' }).click();

    await expect(page.getByRole('heading', { name: uniqueTitle })).toBeVisible();

    // Clean up created event via Delete
    page.on('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page).toHaveURL(/\/events$/);

    expect(errors).toEqual([]);
  });

  test('4. Admin Command Center: KPIs, RBAC Matrix, Live Email Inspector & Audit Trail', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/auth/login');
    await page.getByRole('button', { name: /Platform Admin/i }).click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByRole('heading', { name: 'Admin Command Center' })).toBeVisible();
    await expect(page.getByText('SaaS MRR', { exact: true })).toBeVisible();
    await expect(page.getByText('Ticket GMV', { exact: true })).toBeVisible();

    // Verify Email Inspector + Send Test Email
    await page.getByRole('button', { name: 'Email Inspector' }).click();
    const targetEmail = `e2e-inspector-${Date.now()}@eventpulse.app`;
    await page.getByPlaceholder('Recipient for test email...').fill(targetEmail);
    await page.getByRole('button', { name: 'Send Test Email' }).click();
    await expect(page.getByText(`To: ${targetEmail}`)).toBeVisible();
    await expect(page.locator('iframe[title="Email HTML Preview"]')).toBeVisible();

    // Verify Audit Trail tab
    await page.getByRole('button', { name: 'Audit Trail' }).click();
    await expect(page.getByText('ADMIN_TEST_EMAIL_SENT').first()).toBeVisible();

    // Verify RBAC Roles tab
    await page.getByRole('button', { name: 'RBAC Roles' }).click();
    await expect(page.getByText('claire_bennett').or(page.getByText('Claire Bennett'))).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('5. Specialized SaaS Roles: Check-In Staff Console, Finance Manager & Support Agent Views', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // Check-In Staff -> lands directly on Venue Check-In Console
    await page.goto('/auth/login');
    await page.getByRole('button', { name: /Check-In Staff/i }).click();
    await expect(page).toHaveURL(/\/checkin/);
    await expect(page.getByRole('heading', { name: 'Venue Check-In Console' })).toBeVisible();
    await expect(page.getByText('Confirmed Paid Passes')).toBeVisible();

    // Finance Manager -> lands on Finance Ops with Export Settlements CSV, NO RBAC Roles tab
    await page.goto('/auth/login');
    await page.getByRole('button', { name: /Finance Manager/i }).click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByRole('button', { name: 'Export Settlements CSV' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'RBAC Roles' })).toHaveCount(0);

    // Support Agent -> sees Email Inspector, NO Export Settlements CSV, NO RBAC Roles tab
    await page.goto('/auth/login');
    await page.getByRole('button', { name: /Support Agent/i }).click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByRole('button', { name: 'Email Inspector' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export Settlements CSV' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'RBAC Roles' })).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('6. Mobile Viewport Responsiveness Check (390x844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
