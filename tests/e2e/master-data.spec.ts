// M2 end to end: a Fleet manager adds a depot, a vehicle, an odometer reading and a licence disc
// that expires in 10 days, and sees it on the expiring list. They import 5 drivers from a CSV with
// 2 bad rows: both errors show and 3 import. Finance opens a driver and sees no phone number.
import crypto from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { base32Decode, hotp, totpStep } from '../../src/server/auth/totp';

const PASSWORD = 'a decent passphrase';
const id = crypto.randomBytes(4).toString('hex');
const code = (secret: string) => hotp(base32Decode(secret), totpStep(Date.now()));

/** Today plus `days`, as a calendar date in Johannesburg. */
function dateIn(days: number): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg' }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function signUpOwner(page: Page) {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill('Thandi Owner');
  await page.getByLabel('Work email').fill(`owner-${id}@example.test`);
  await page.getByLabel('Company name').fill(`Bluff Container Haulage ${id}`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create workspace' }).click();
  await expect(page).toHaveURL(/\/account\/mfa/);
  await page.getByRole('button', { name: 'Show the code to scan' }).click();
  const secret = (await page.locator('code').first().innerText()).replace(/\s/g, '');
  await page.getByLabel('6-digit code from the app').fill(code(secret));
  await page.getByRole('button', { name: 'Turn on' }).click();
  await page.getByRole('link', { name: /saved them/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: `Bluff Container Haulage ${id}` })).toBeVisible();
}

async function invite(page: Page, email: string, role: string): Promise<string> {
  await page.goto('/settings/members');
  const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Create invitation' }) });
  await form.getByLabel('Email').fill(email);
  await form.getByLabel('Role').selectOption({ label: role });
  await form.getByRole('button', { name: 'Create invitation' }).click();
  return page.locator('code', { hasText: '/invite/' }).innerText();
}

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

async function join(browser: Browser, link: string, name: string): Promise<Page> {
  const p = await (await browser.newContext()).newPage();
  await p.goto(link);
  await p.getByLabel('Your name').fill(name);
  await p.getByLabel('Choose a password').fill(PASSWORD);
  await p.getByRole('button', { name: 'Join' }).click();
  await expect(p.getByRole('heading', { level: 1, name: `Bluff Container Haulage ${id}` })).toBeVisible();
  return p;
}

test('fleet manager sets up the fleet; finance sees drivers without personal details', async ({
  page,
  browser,
}) => {
  await signUpOwner(page);
  const fmLink = await invite(page, `fleet-${id}@example.test`, 'Fleet manager');
  const financeLink = await invite(page, `finance-${id}@example.test`, 'Finance');

  const fm = await join(browser, fmLink, 'Lindiwe Fleet');

  // A depot.
  await openSection(fm, 'Directory', 'Locations');
  await expect(fm.getByText('No places yet. Add your depot first.')).toBeVisible();
  await fm.getByRole('link', { name: 'Add place' }).click();
  // A select that shows or hides other fields keeps the choice after a failed save: React resets
  // the form after an action, and the select must still show (and submit) what was chosen.
  await fm.getByLabel('Type of place').selectOption({ label: 'Weighbridge' });
  await fm.getByRole('button', { name: 'Add place' }).click();
  await expect(fm.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true');
  await expect(fm.getByLabel('Type of place')).toHaveValue('weighbridge');
  await fm.getByLabel('Type of place').selectOption({ label: 'Depot' });
  await fm.getByLabel('Name').fill('Bluff depot');
  await fm.getByLabel('Town or city').fill('Durban');
  await fm.getByRole('button', { name: 'Add place' }).click();
  // South African places need a province: the field says so, and what was typed is kept.
  await expect(fm.getByLabel('Province')).toHaveAccessibleDescription(/Choose the province\./);
  await expect(fm.getByLabel('Name')).toHaveValue('Bluff depot');
  await fm.getByLabel('Province').selectOption({ label: 'KwaZulu-Natal' });
  await fm.getByRole('button', { name: 'Add place' }).click();
  await expect(fm.getByRole('heading', { name: 'Bluff depot' })).toBeVisible();
  await expect(fm.getByText('Map position: No data')).toBeVisible();

  // A vehicle at that depot.
  await openSection(fm, 'Fleet', 'Vehicles');
  await expect(fm.getByText('No vehicles yet.')).toBeVisible();
  await fm.getByRole('link', { name: 'Add vehicle' }).click();
  await fm.getByLabel('Registration').fill('nd 123-456');
  await fm.getByLabel('Fleet number').fill('T01');
  await fm.getByLabel('Home depot').selectOption({ label: 'Bluff depot (Durban)' });
  await fm.getByRole('button', { name: 'Add vehicle' }).click();
  await expect(fm.getByRole('heading', { name: 'ND 123-456' })).toBeVisible();
  await expect(fm.locator('main').getByText('Operational', { exact: true }).first()).toBeVisible();

  // An odometer reading, attributed to the person who entered it.
  await fm.getByLabel('Odometer (km)').fill('412 345');
  await fm.getByRole('button', { name: 'Save reading' }).click();
  await expect(fm.getByText(/Latest:\s*412,345 km/)).toBeVisible();
  await expect(fm.getByText(/Office, Lindiwe Fleet/)).toBeVisible();
  // The history lists it, without naming anyone: a fleet manager has no audit access.
  const history = fm.locator('section').filter({ has: fm.getByRole('heading', { name: 'History' }) });
  await expect(history).toContainText('Odometer 412,345 km');
  await expect(history).toContainText('Added to SmartFleet');
  await expect(history).not.toContainText('Lindiwe Fleet');

  // The header's actions open the right form further down, and move the keyboard there.
  await fm.locator('main summary', { hasText: 'More' }).click();
  await fm.getByRole('link', { name: 'Change availability' }).click();
  await expect(fm.getByLabel('Availability')).toBeVisible();
  await expect(fm.locator('#change-availability > summary')).toBeFocused();

  // A licence disc that expires in 10 days.
  await fm.getByText('Add a document').click();
  const add = fm.locator('form').filter({ has: fm.getByRole('button', { name: 'Add document' }) });
  await add.getByLabel('Document').selectOption({ label: 'Licence disc' });
  await add.getByLabel('Number').fill('LD99887766');
  await add.getByLabel('Expires').fill(dateIn(10));
  await add.getByRole('button', { name: 'Add document' }).click();
  await expect(fm.getByRole('cell', { name: 'Expires in 10 days' })).toBeVisible();
  // Production has no file storage until a private bucket is approved: no upload offered.
  await expect(fm.getByText('Attach a scan')).toHaveCount(0);

  // It shows on the expiring list, one click away in the Fleet section row.
  await fm
    .getByRole('navigation', { name: 'Fleet sections' })
    .getByRole('link', { name: 'Expiring documents' })
    .click();
  await expect(fm).toHaveURL(/\/fleet\/documents$/);
  const row = fm.getByRole('row').filter({ hasText: 'ND 123-456' });
  await expect(row).toContainText('Licence disc');
  await expect(row).toContainText('Expires in 10 days');
  await expect(row).toContainText('Will block dispatch');

  // And on the dashboard: next to act on, drawn from its type, with the renewal one click away; the
  // figure opens exactly what it counts.
  await fm.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click();
  const hero = fm.getByRole('region', { name: 'Next to act on' });
  await expect(hero.getByText('Licence disc expires in 10 days')).toBeVisible();
  await expect(hero.getByRole('img', { name: 'Side view drawing: truck-tractor ND 123-456' })).toBeVisible();
  await expect(hero.getByRole('link', { name: 'Record renewal' })).toBeVisible();
  await fm
    .getByRole('list', { name: 'Figures' })
    .getByRole('link', { name: /Documents due/ })
    .click();
  await expect(fm.getByRole('row').filter({ hasText: 'ND 123-456' })).toHaveCount(1);

  // Import 5 drivers; 2 rows are wrong.
  await fm
    .getByRole('navigation', { name: 'Fleet sections' })
    .getByRole('link', { name: 'Import', exact: true })
    .click();
  await fm.getByRole('navigation', { name: 'What to import' }).getByRole('link', { name: 'Drivers' }).click();
  await expect(fm).toHaveURL(/kind=drivers/);
  await expect(fm.getByRole('link', { name: 'Drivers', exact: true }).last()).toHaveAttribute(
    'aria-current',
    'page',
  );
  const csv = [
    'full_name;driver_code;phone;employment',
    'Sipho Dlamini;D001;082 123 4567;employee',
    ';D002;083 000 0000;employee',
    'Ayanda Nkosi;D003;084 555 1212;contractor',
    'Pieter van Wyk;D004;12345;employee',
    'Nomsa Zulu;D005;;employee',
  ].join('\r\n');
  await fm
    .getByLabel(/CSV file/)
    .setInputFiles({ name: 'drivers.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await fm.getByRole('button', { name: 'Check file' }).click();
  await expect(fm.getByText(/5 rows\. 3 ready to import, 2 with errors/)).toBeVisible();
  const rows = fm.getByRole('table', { name: 'Rows in the file and their problems' });
  await expect(rows.getByRole('row').filter({ hasText: /^3/ })).toContainText('full_name');
  await expect(rows.getByRole('row').filter({ hasText: /^5/ })).toContainText('phone');
  await fm.getByRole('button', { name: 'Import 3 rows' }).click();
  await expect(fm.getByText(/Imported 3 rows\. 2 rows with errors were skipped\./)).toBeVisible();
  await openSection(fm, 'Directory', 'Drivers');
  await expect(fm.getByRole('link', { name: 'Sipho Dlamini' })).toBeVisible();
  await expect(fm.getByRole('cell', { name: '082 123 4567' })).toBeVisible();
  await expect(fm.getByRole('link', { name: 'Pieter van Wyk' })).toHaveCount(0);

  // Finance: sees drivers, not their phone numbers.
  const fin = await join(browser, financeLink, 'Zanele Finance');
  // Their dashboard counts vehicles, but shows no documents and no link into a vehicle's record.
  await expect(fin.getByRole('region', { name: 'Next to act on' })).toContainText('ND 123-456');
  await expect(fin.getByRole('list', { name: 'Figures' })).toContainText('Vehicles');
  await expect(fin.getByText('Documents due')).toHaveCount(0);
  await expect(fin.getByText(/Licence disc/)).toHaveCount(0);
  await expect(fin.locator('a[href^="/fleet/vehicles/"]')).toHaveCount(0);
  await openSection(fin, 'Directory', 'Drivers');
  await expect(fin.getByRole('columnheader', { name: 'Mobile' })).toHaveCount(0);
  await fin.getByRole('link', { name: 'Sipho Dlamini' }).click();
  await expect(fin.getByRole('heading', { name: 'Sipho Dlamini' })).toBeVisible();
  await expect(fin.getByText(/Contact details and credentials are hidden/)).toBeVisible();
  await expect(fin.getByText('082 123 4567')).toHaveCount(0);
  await expect(fin.getByText('Documents and expiry dates')).toHaveCount(0);
  await expect(fin.getByText(/Credentials due|Next expiry|licence|PrDP/i)).toHaveCount(0);
  await expect(fin.getByRole('link', { name: 'Edit details' })).toHaveCount(0);
  // And can't add one.
  await fin.goto('/drivers/new');
  await expect(fin.getByText('fleet.manage')).toBeVisible();
  // Finance may count vehicles for costs, but not open their records.
  await fin.goto('/fleet/vehicles');
  await expect(fin.getByRole('cell', { name: 'ND 123-456' })).toBeVisible();
  await expect(fin.getByRole('link', { name: 'ND 123-456' })).toHaveCount(0);

  // An ID that isn't one of this company's records is simply not found.
  await fm.goto(`/fleet/vehicles/${crypto.randomUUID()}`);
  await expect(fm.getByRole('heading', { name: 'Not found' })).toBeVisible();
});
