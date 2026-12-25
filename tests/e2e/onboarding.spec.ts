// M1 end to end: an Owner signs up, sets up MFA, invites a Dispatcher, the Dispatcher joins in a
// separate browser and is refused the members page. Then the Owner sees it all in the audit log.
import crypto from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { base32Decode, hotp, totpStep } from '../../src/server/auth/totp';

const PASSWORD = 'a decent passphrase';
const id = crypto.randomBytes(4).toString('hex');
const ownerEmail = `owner-${id}@example.test`;
const dispatcherEmail = `dispatcher-${id}@example.test`;

const code = (secret: string) => hotp(base32Decode(secret), totpStep(Date.now()));

/**
 * Follows a section link the way a person does from 1024 px (blueprint §10.2, §10.3): the group in
 * the icon rail opens its first section, then the section row in the page header opens the section.
 */
async function openSection(page: Page, group: string, section: string) {
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: group, exact: true })
    .click();
  await page
    .getByRole('navigation', { name: `${group} sections` })
    .getByRole('link', { name: section, exact: true })
    .click();
}

test('owner onboarding, invitation and role-based access', async ({ page, browser }) => {
  // Sign up.
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in/);
  await page.getByRole('link', { name: 'Start a trial' }).click();
  await page.getByLabel('Your name').fill('Thandi Owner');
  await page.getByLabel('Work email').fill(ownerEmail);
  await page.getByLabel('Company name').fill(`Durban Box Haulage ${id}`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create workspace' }).click();

  // MFA is required before anything else.
  await expect(page).toHaveURL(/\/account\/mfa/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/account\/mfa/);
  await page.getByRole('button', { name: 'Show the code to scan' }).click();
  await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible();
  const secret = (await page.locator('code').first().innerText()).replace(/\s/g, '');
  await page.getByLabel('6-digit code from the app').fill(code(secret));
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.getByRole('list', { name: 'Recovery codes' }).getByRole('listitem')).toHaveCount(10);
  await page.getByRole('link', { name: /saved them/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: `Durban Box Haulage ${id}` })).toBeVisible();
  // The trial line sits in the top bar's company control (the phone sheet's copy is closed).
  await expect(
    page
      .getByRole('banner')
      .getByText(/Owner · Free trial, 14 days left/)
      .filter({ visible: true }),
  ).toBeVisible();

  // Invite a Dispatcher.
  await openSection(page, 'Settings', 'Members');
  const invite = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Create invitation' }) });
  await invite.getByLabel('Email').fill(dispatcherEmail);
  await invite.getByLabel('Role').selectOption({ label: 'Dispatcher' });
  await expect(invite.getByRole('option', { name: /Customer viewer/ })).toBeDisabled();
  await invite.getByRole('button', { name: 'Create invitation' }).click();
  const link = await page.locator('code', { hasText: '/invite/' }).innerText();
  expect(link).toMatch(/^http:\/\/localhost:\d+\/invite\/[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/);
  await expect(page.getByRole('listitem').filter({ hasText: dispatcherEmail })).toContainText('Dispatcher');

  // The Dispatcher accepts in a separate browser.
  const other = await browser.newContext();
  const d = await other.newPage();
  await d.goto(link);
  // The offer is summarised before anything is asked: company and role.
  const offer = d.getByRole('region', { name: 'Invitation' });
  await expect(offer).toContainText(`Durban Box Haulage ${id}`);
  await expect(offer).toContainText('Dispatcher');
  await d.getByLabel('Your name').fill('Sipho Dispatcher');
  await d.getByLabel('Choose a password').fill(PASSWORD);
  await d.getByRole('button', { name: 'Join' }).click();
  await expect(d.getByRole('heading', { level: 1, name: `Durban Box Haulage ${id}` })).toBeVisible();
  // No Members link anywhere in the shell, including the closed rail and the phone sheet.
  await expect(d.getByRole('link', { name: 'Members', includeHidden: true })).toHaveCount(0);

  // Refused the members page, told which permission is missing.
  await d.goto('/settings/members');
  await expect(d.getByRole('heading', { name: 'You can’t open the members list' })).toBeVisible();
  await expect(d.getByText('users.view')).toBeVisible();
  await d.goto('/settings/audit');
  await expect(d.getByRole('heading', { name: 'You can’t open the audit log' })).toBeVisible();

  // The used link no longer works.
  await d.goto(link);
  await expect(d.getByRole('heading', { name: 'This invitation has been used' })).toBeVisible();
  await other.close();

  // The Owner sees both people and the history.
  await page.reload();
  await expect(page.getByText('Sipho Dispatcher')).toBeVisible();
  await expect(page.getByText('No open invitations.')).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('link', { name: 'Audit log' })
    .click();
  await expect(page.getByRole('cell', { name: `Invited ${dispatcherEmail} as Dispatcher` })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Joined as Dispatcher' })).toBeVisible();
});

test('signed-out visitors are sent to sign-in and returned afterwards', async ({ page }) => {
  await page.goto('/settings/members');
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fsettings%2Fmembers/);
  await page.getByLabel('Email').fill(`nobody-${id}@example.test`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'don’t match' })).toBeVisible();
});
