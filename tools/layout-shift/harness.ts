// Layout-shift harness: loads every page of the production build on a throttled, cache-less
// connection at 390 px (phone) and 1440 px (desktop), records every layout shift with the elements
// that moved, records a video of each load, then drives the main flows and records the shifts after
// input. Writes out/layout-shift/<label>/report.md, shifts.json and the videos.
//
//   npm run build
//   npx tsx tools/layout-shift/harness.ts before     (or: after)
//   npx tsx tools/layout-shift/harness.ts after dashboard,location     (only these pages and flows)
//
// It reuses the e2e global setup: a throwaway Postgres and `next start` on port 3100. Test accounts
// are created here with throwaway passwords and authenticator secrets generated in code; no real
// credentials are involved. Nothing is written outside out/ (git-ignored).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import globalSetup from '../../tests/e2e/global-setup';
import { base32Decode, hotp, totpStep } from '../../src/server/auth/totp';

const LABEL = process.argv[2] ?? 'before';
const ONLY = process.argv[3]?.split(',');
const BASE = 'http://localhost:3100';
const OUT = path.resolve('out/layout-shift');
const RUN = path.join(OUT, LABEL);
const STATE = path.join(OUT, 'state');
const PASSWORD = 'a decent passphrase';
const CONCURRENCY = 3;
const id = crypto.randomBytes(3).toString('hex');

// One code per 30-second step and the server rejects a replay, so wait for a fresh step if needed.
let lastStep = 0;
async function code(secret: string): Promise<string> {
  let step = totpStep(Date.now());
  while (step === lastStep) {
    await new Promise((r) => setTimeout(r, 1000));
    step = totpStep(Date.now());
  }
  lastStep = step;
  return hotp(base32Decode(secret), step);
}

function dateIn(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------------------------
// The observer, installed before any page script runs.
// ---------------------------------------------------------------------------------------------
const OBSERVER = () => {
  const w = window as unknown as {
    __shifts: unknown[];
    __phase: string;
    __lastInput: number;
  };
  w.__shifts = [];
  w.__phase = 'load';
  w.__lastInput = -1e9;
  for (const type of ['pointerdown', 'keydown'])
    addEventListener(type, () => (w.__lastInput = performance.now()), { capture: true });

  const describe = (el: Element | null): string => {
    if (!el) return '';
    let s = el.tagName.toLowerCase();
    if (el.id) s += `#${el.id}`;
    const cls = typeof el.className === 'string' ? el.className.split(/\s+/).filter(Boolean).slice(0, 3) : [];
    for (const c of cls) s += `.${c.replace(/[^\w-]/g, (m) => `\\${m}`)}`;
    const tid = el.getAttribute('data-testid');
    if (tid) s += `[data-testid="${tid}"]`;
    return s;
  };
  const selectorPath = (node: Node | null): string => {
    let el = node && node.nodeType === 1 ? (node as Element) : (node?.parentElement ?? null);
    const parts: string[] = [];
    for (let i = 0; el && i < 3; i++, el = el.parentElement) parts.unshift(describe(el));
    return parts.join(' > ');
  };
  const INTERACTIVE = 'a, button, input, select, textarea, summary, [role=button], [role=tab]';
  const isInteractive = (node: Node | null): boolean => {
    const el = node && node.nodeType === 1 ? (node as Element) : (node?.parentElement ?? null);
    return !!el && (!!el.closest(INTERACTIVE) || !!el.querySelector(INTERACTIVE));
  };
  const rect = (r: DOMRectReadOnly) => ({
    x: Math.round(r.x),
    y: Math.round(r.y),
    w: Math.round(r.width),
    h: Math.round(r.height),
  });
  const flash = (r: DOMRectReadOnly) => {
    const box = document.createElement('div');
    box.style.cssText =
      `position:fixed;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;` +
      'outline:3px solid red;outline-offset:-3px;pointer-events:none;z-index:2147483647;' +
      'transition:opacity .3s linear;';
    (document.body ?? document.documentElement).appendChild(box);
    setTimeout(() => (box.style.opacity = '0'), 900);
    setTimeout(() => box.remove(), 1300);
  };

  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as unknown as Array<{
      startTime: number;
      value: number;
      hadRecentInput: boolean;
      sources: Array<{ node: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }>;
    }>) {
      w.__shifts.push({
        t: Math.round(e.startTime),
        value: e.value,
        afterInput: e.hadRecentInput || e.startTime - w.__lastInput < 500,
        hadRecentInput: e.hadRecentInput,
        phase: w.__phase,
        sources: e.sources.map((s) => ({
          node: selectorPath(s.node),
          interactive: isInteractive(s.node),
          from: rect(s.previousRect),
          to: rect(s.currentRect),
        })),
      });
      e.sources.forEach((s) => flash(s.currentRect));
    }
  }).observe({ type: 'layout-shift', buffered: true });
};

// ---------------------------------------------------------------------------------------------
// Contexts: two widths, throttled, cache off, video on.
// ---------------------------------------------------------------------------------------------
type Width = 'mobile' | 'desktop';
const WIDTHS: Width[] = ['mobile', 'desktop'];
const VIEWPORT = {
  mobile: { width: 390, height: 844 },
  desktop: { width: 1440, height: 900 },
};

async function throttledPage(browser: Browser, width: Width, state: string | undefined) {
  const viewport = VIEWPORT[width];
  const context = await browser.newContext({
    viewport,
    isMobile: width === 'mobile',
    hasTouch: width === 'mobile',
    deviceScaleFactor: 1,
    recordVideo: { dir: path.join(RUN, 'raw'), size: viewport },
    storageState: state ? path.join(STATE, `${state}.json`) : undefined,
  });
  // tsx compiles with esbuild, which wraps named functions in __name(); the page has no such helper.
  await context.addInitScript({ content: 'globalThis.__name ??= (f) => f;' });
  await context.addInitScript(OBSERVER);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 562.5,
    downloadThroughput: ((1.6 * 1000 * 1000) / 8) * 0.9,
    uploadThroughput: ((750 * 1000) / 8) * 0.9,
  });
  if (width === 'mobile') await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  return { context, page };
}

async function settle(page: Page) {
  await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(3000);
}

interface Source {
  node: string;
  interactive: boolean;
  from: { x: number; y: number; w: number; h: number };
  to: { x: number; y: number; w: number; h: number };
}
interface Shift {
  t: number;
  value: number;
  afterInput: boolean;
  hadRecentInput: boolean;
  phase: string;
  sources: Source[];
}
interface Result {
  name: string;
  kind: 'page' | 'flow';
  width: Width;
  url: string;
  finalUrl: string;
  shifts: Shift[];
  error?: string;
  video: string;
}

async function finish(
  name: string,
  kind: Result['kind'],
  width: Width,
  url: string,
  context: BrowserContext,
  page: Page,
  error?: string,
): Promise<Result> {
  const shifts = ((await page
    .evaluate(() => (window as unknown as { __shifts: Shift[] }).__shifts)
    .catch(() => [])) ?? []) as Shift[];
  const finalUrl = page.url().replace(BASE, '');
  const video = page.video();
  await context.close();
  const file = `${name}-${width}.webm`;
  if (video) await video.saveAs(path.join(RUN, file)).catch(() => {});
  return { name, kind, width, url, finalUrl, shifts, error, video: file };
}

// ---------------------------------------------------------------------------------------------
// Seed: test companies, records and sessions. Unthrottled, no video.
// ---------------------------------------------------------------------------------------------
interface Seed {
  ownerEmail: string;
  ownerSecret: string;
  ids: Record<string, string>;
  inviteLink: string;
}

async function signUp(page: Page, name: string, email: string, company: string, enrol: boolean) {
  await page.goto(`${BASE}/sign-up`);
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Work email').fill(email);
  await page.getByLabel('Company name').fill(company);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create workspace' }).click();
  await page.waitForURL(/\/account\/mfa/);
  if (!enrol) return '';
  await page.getByRole('button', { name: 'Show the code to scan' }).click();
  const secret = (await page.locator('code').first().innerText()).replace(/\s/g, '');
  await page.getByLabel('6-digit code from the app').fill(await code(secret));
  await page.getByRole('button', { name: 'Turn on' }).click();
  await page.getByRole('link', { name: /saved them/ }).click();
  await page.waitForURL(/\/dashboard/);
  await page.getByRole('heading', { level: 1, name: company }).waitFor();
  return secret;
}

async function idFrom(page: Page, re: RegExp): Promise<string> {
  await page.waitForURL(re);
  return re.exec(page.url())![1]!;
}

async function invite(page: Page, email: string, role: string): Promise<string> {
  await page.goto(`${BASE}/settings/members`);
  const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Create invitation' }) });
  await form.getByLabel('Email').fill(email);
  await form.getByLabel('Role').selectOption({ label: role });
  await form.getByRole('button', { name: 'Create invitation' }).click();
  return page.locator('code', { hasText: '/invite/' }).last().innerText();
}

async function seed(browser: Browser): Promise<Seed> {
  fs.mkdirSync(STATE, { recursive: true });
  const ids: Record<string, string> = {};
  const ownerEmail = `owner-${id}@example.test`;
  const ctxA = await browser.newContext({ viewport: VIEWPORT.desktop });
  const a = await ctxA.newPage();
  const ownerSecret = await signUp(a, 'Thandi Mokoena', ownerEmail, `Bluff Container Haulage ${id}`, true);

  // Places: a depot, then the SA terminals if offered.
  await a.goto(`${BASE}/locations/new`);
  await a.getByLabel('Type of place').selectOption({ label: 'Depot' });
  await a.getByLabel('Name').fill('Bluff depot');
  await a.getByLabel('Town or city').fill('Durban');
  await a.getByLabel('Province').selectOption({ label: 'KwaZulu-Natal' });
  await a.getByRole('button', { name: 'Add place' }).click();
  ids.location = await idFrom(a, /\/locations\/([0-9a-f-]{36})/);
  await a.goto(`${BASE}/locations`);
  const terminals = a.getByRole('button', { name: 'Add the South African container terminals' });
  if (await terminals.count()) {
    await terminals.click();
    await a.waitForLoadState('networkidle');
  }

  // A vehicle with an odometer reading and a document that is due.
  await a.goto(`${BASE}/fleet/vehicles/new`);
  await a.getByLabel('Registration').fill('nd 123-456');
  await a.getByLabel('Fleet number').fill('T01');
  await a.getByLabel('Home depot').selectOption({ label: 'Bluff depot (Durban)' });
  await a.getByRole('button', { name: 'Add vehicle' }).click();
  ids.vehicle = await idFrom(a, /\/fleet\/vehicles\/([0-9a-f-]{36})/);
  await a.getByLabel('Odometer (km)').fill('412345');
  await a.getByRole('button', { name: 'Save reading' }).click();
  await a.getByText(/Latest:\s*412,345 km/).waitFor();
  await a.getByText('Add a document').click();
  const add = a.locator('form').filter({ has: a.getByRole('button', { name: 'Add document' }) });
  await add.getByLabel('Document').selectOption({ label: 'Licence disc' });
  await add.getByLabel('Number').fill('LD99887766');
  await add.getByLabel('Expires').fill(dateIn(10));
  await add.getByRole('button', { name: 'Add document' }).click();
  await a.getByRole('cell', { name: 'Expires in 10 days' }).waitFor();
  for (const [reg, fleet] of [
    ['ND 223-118', 'T02'],
    ['ND 341-907', 'T03'],
  ] as const) {
    await a.goto(`${BASE}/fleet/vehicles/new`);
    await a.getByLabel('Registration').fill(reg);
    await a.getByLabel('Fleet number').fill(fleet);
    await a.getByRole('button', { name: 'Add vehicle' }).click();
    await a.waitForURL(/\/fleet\/vehicles\/[0-9a-f-]{36}/);
  }

  // A trailer.
  await a.goto(`${BASE}/fleet/trailers/new`);
  await a.getByLabel('Registration').fill('nd 778-201');
  await a.getByLabel('Fleet number').fill('TR01');
  const trailerType = a.getByLabel('Trailer type');
  const options = await trailerType
    .locator('option')
    .evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
  if (options[0]) await trailerType.selectOption(options[0]);
  await a.getByRole('button', { name: 'Add trailer' }).click();
  ids.trailer = await idFrom(a, /\/fleet\/trailers\/([0-9a-f-]{36})/);

  // Drivers, by import.
  await a.goto(`${BASE}/fleet/import?kind=drivers`);
  const csv = [
    'full_name;driver_code;phone;employment',
    'Sipho Dlamini;D001;082 123 4567;employee',
    'Ayanda Nkosi;D003;084 555 1212;contractor',
    'Nomsa Zulu;D005;;employee',
    'Johannes van der Merwe;D006;071 222 3333;employee',
  ].join('\r\n');
  await a
    .getByLabel(/CSV file/)
    .setInputFiles({ name: 'drivers.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await a.getByRole('button', { name: 'Check file' }).click();
  await a.getByRole('button', { name: /Import \d+ rows/ }).click();
  await a.getByText(/Imported \d+ rows/).waitFor();
  await a.goto(`${BASE}/drivers`);
  await a.getByRole('link', { name: 'Sipho Dlamini' }).click();
  ids.driver = await idFrom(a, /\/drivers\/([0-9a-f-]{36})/);

  // A customer and a subcontractor.
  await a.goto(`${BASE}/customers/new`);
  await a.getByLabel('Name').first().fill('Umgeni Fresh Exports');
  await a.getByRole('button', { name: 'Add customer' }).click();
  ids.customer = await idFrom(a, /\/customers\/([0-9a-f-]{36})/);
  await a.goto(`${BASE}/subcontractors/new`);
  await a.getByLabel('Company name').fill('Pinetown Haul Partners');
  await a.getByRole('button', { name: 'Add subcontractor' }).click();
  ids.subcontractor = await idFrom(a, /\/subcontractors\/([0-9a-f-]{36})/);

  // An open invitation (for the invitation page) and one accepted member.
  const inviteLink = await invite(a, `dispatch-${id}@example.test`, 'Dispatcher');

  // A second company that invites the owner, so the owner can choose between two companies.
  const ctxB = await browser.newContext({ viewport: VIEWPORT.desktop });
  const b = await ctxB.newPage();
  await signUp(b, 'Pieter Botha', `owner-b-${id}@example.test`, `Richards Bay Freight ${id}`, true);
  const toA = await invite(b, ownerEmail, 'Dispatcher');
  await ctxB.close();
  await a.goto(toA);
  await a.getByRole('button', { name: 'Join company' }).click();
  await a.waitForURL((u) => !u.pathname.startsWith('/invite'));
  await ctxA.close();

  // Fresh sessions for the owner, who is now in two companies: one still owing its authenticator
  // code, and one working in the haulage company. (/select-organisation only shows for an account
  // whose access to every company has ended, so it isn't measured.)
  const signIn = async (stage: 'verify' | 'owner') => {
    const ctx = await browser.newContext({ viewport: VIEWPORT.desktop });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/sign-in`);
    await p.getByLabel('Email').fill(ownerEmail);
    await p.getByLabel('Password').fill(PASSWORD);
    await p.getByRole('button', { name: 'Sign in' }).click();
    await p.waitForURL(/\/sign-in\/verify/);
    if (stage === 'owner') {
      await p.getByLabel('Code', { exact: true }).fill(await code(ownerSecret));
      await p.getByRole('button', { name: 'Continue' }).click();
      await p.waitForURL(/\/dashboard/);
      // Sign-in opens the first company; switch to the haulage company if it isn't that one.
      const switched = await p.evaluate((name) => {
        const form = [...document.querySelectorAll('form')].find(
          (f) => f.querySelector('input[name="orgId"]') && f.textContent?.includes(name),
        );
        form?.requestSubmit();
        return !!form;
      }, `Bluff Container Haulage ${id}`);
      if (switched) await p.waitForLoadState('networkidle');
      // The haulage company's vehicle opens only when that company is the active one.
      await p.goto(`${BASE}/fleet/vehicles/${ids.vehicle}`);
      await p.getByRole('heading', { name: 'ND 123-456' }).waitFor();
    }
    await ctx.storageState({ path: path.join(STATE, `${stage}.json`) });
    await ctx.close();
  };
  await signIn('verify');
  await signIn('owner');

  // A session that still has to set up its authenticator.
  const ctxM = await browser.newContext({ viewport: VIEWPORT.desktop });
  const m = await ctxM.newPage();
  await signUp(m, 'Lerato Khumalo', `owner-c-${id}@example.test`, `Kokstad Bulk ${id}`, false);
  await ctxM.storageState({ path: path.join(STATE, 'mfa.json') });
  await ctxM.close();

  return { ownerEmail, ownerSecret, ids, inviteLink };
}

// ---------------------------------------------------------------------------------------------
// Pages and flows.
// ---------------------------------------------------------------------------------------------
interface PageJob {
  name: string;
  url: string;
  state?: string;
}

function pages(s: Seed): PageJob[] {
  const o = 'owner';
  const invitePath = s.inviteLink.replace(/^https?:\/\/[^/]+/, '');
  return [
    { name: 'sign-in', url: '/sign-in' },
    { name: 'sign-up', url: '/sign-up' },
    { name: 'invite', url: invitePath },
    { name: 'sign-in-verify', url: '/sign-in/verify', state: 'verify' },
    { name: 'account-mfa', url: '/account/mfa', state: 'mfa' },
    { name: 'dashboard', url: '/dashboard', state: o },
    { name: 'account', url: '/account', state: o },
    { name: 'customers', url: '/customers', state: o },
    { name: 'customer', url: `/customers/${s.ids.customer}`, state: o },
    { name: 'customer-new', url: '/customers/new', state: o },
    { name: 'drivers', url: '/drivers', state: o },
    { name: 'driver', url: `/drivers/${s.ids.driver}`, state: o },
    { name: 'driver-new', url: '/drivers/new', state: o },
    { name: 'fleet', url: '/fleet', state: o },
    { name: 'fleet-documents', url: '/fleet/documents', state: o },
    { name: 'fleet-document-types', url: '/fleet/document-types', state: o },
    { name: 'fleet-import', url: '/fleet/import', state: o },
    { name: 'vehicles', url: '/fleet/vehicles', state: o },
    { name: 'vehicle', url: `/fleet/vehicles/${s.ids.vehicle}`, state: o },
    { name: 'vehicle-new', url: '/fleet/vehicles/new', state: o },
    { name: 'trailers', url: '/fleet/trailers', state: o },
    { name: 'trailer', url: `/fleet/trailers/${s.ids.trailer}`, state: o },
    { name: 'trailer-new', url: '/fleet/trailers/new', state: o },
    { name: 'locations', url: '/locations', state: o },
    { name: 'location', url: `/locations/${s.ids.location}`, state: o },
    { name: 'location-new', url: '/locations/new', state: o },
    { name: 'subcontractors', url: '/subcontractors', state: o },
    { name: 'subcontractor', url: `/subcontractors/${s.ids.subcontractor}`, state: o },
    { name: 'subcontractor-new', url: '/subcontractors/new', state: o },
    { name: 'settings-organisation', url: '/settings/organisation', state: o },
    { name: 'settings-members', url: '/settings/members', state: o },
    { name: 'settings-document-types', url: '/settings/document-types', state: o },
    { name: 'settings-audit', url: '/settings/audit', state: o },
    { name: 'not-found', url: '/fleet/vehicles/00000000-0000-4000-8000-000000000000', state: o },
  ];
}

interface FlowJob {
  name: string;
  url: string;
  state?: string;
  steps: (page: Page, width: Width) => Promise<void>;
}

const flowMark = (page: Page) =>
  page.evaluate(() => ((window as unknown as { __phase: string }).__phase = 'flow'));

/** Open a section from the shell: the rail then the section row on desktop, the Menu sheet on a phone. */
async function openSection(page: Page, width: Width, group: string, section: string) {
  if (width === 'mobile') {
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('dialog').getByRole('link', { name: section, exact: true }).click();
  } else {
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: group, exact: true })
      .click();
    await page
      .getByRole('navigation', { name: `${group} sections` })
      .getByRole('link', { name: section, exact: true })
      .click();
  }
}

function flows(s: Seed): FlowJob[] {
  return [
    {
      // Wrong password, then the right one and the authenticator code.
      name: 'flow-sign-in',
      url: '/sign-in',
      steps: async (page) => {
        await page.getByLabel('Email').fill(s.ownerEmail);
        await page.getByLabel('Password').fill('not the password');
        await page.getByRole('button', { name: 'Sign in' }).click();
        await page.getByRole('alert').first().waitFor({ timeout: 60_000 });
        await page.waitForTimeout(2000);
        await page.getByLabel('Password').fill(PASSWORD);
        await page.getByRole('button', { name: 'Sign in' }).click();
        await page.waitForURL(/\/sign-in\/verify/, { timeout: 60_000 });
        await settle(page);
        await page.getByLabel('Code', { exact: true }).fill('000000');
        await page.getByRole('button', { name: 'Continue' }).click();
        await page.getByRole('alert').first().waitFor({ timeout: 60_000 });
        await page.waitForTimeout(2000);
        await page.getByLabel('Code', { exact: true }).fill(await code(s.ownerSecret));
        await page.getByRole('button', { name: 'Continue' }).click();
        await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 60_000 });
      },
    },
    {
      // Submit an empty form: the error summary and field errors appear above the button.
      name: 'flow-place-errors',
      url: '/locations/new',
      state: 'owner',
      steps: async (page) => {
        await page.getByRole('button', { name: 'Add place' }).click();
        await page.locator('[aria-invalid="true"]').first().waitFor({ timeout: 60_000 });
      },
    },
    {
      // A save whose button label changes while it works, then the latest reading updates.
      name: 'flow-odometer',
      url: `/fleet/vehicles/${s.ids.vehicle}`,
      state: 'owner',
      steps: async (page, width) => {
        await page.getByText('Record a reading').click();
        await page.getByLabel('Odometer (km)').fill(width === 'mobile' ? '412900' : '412700');
        await page.getByRole('button', { name: 'Save reading' }).click();
        await page.getByText(/Latest:\s*412,[79]00 km/).waitFor({ timeout: 60_000 });
      },
    },
    {
      // Moving between sections: the shell, the loading skeleton, then the page.
      name: 'flow-navigate',
      url: '/dashboard',
      state: 'owner',
      steps: async (page, width) => {
        await openSection(page, width, 'Fleet', 'Vehicles');
        await page.waitForURL(/\/fleet\/vehicles$/, { timeout: 60_000 });
        await settle(page);
        await openSection(page, width, 'Directory', 'Drivers');
        await page.waitForURL(/\/drivers$/, { timeout: 60_000 });
      },
    },
    {
      // Filtering a list.
      name: 'flow-filter',
      url: '/fleet/vehicles',
      state: 'owner',
      steps: async (page) => {
        const search = page.locator('main form input[type="search"], main form input[type="text"]').first();
        await search.fill('T01');
        await search.press('Enter');
        await page.waitForURL(/\?/, { timeout: 60_000 });
      },
    },
    {
      // An invitation, whose link appears in the page.
      name: 'flow-invite',
      url: '/settings/members',
      state: 'owner',
      steps: async (page) => {
        const form = page
          .locator('form')
          .filter({ has: page.getByRole('button', { name: 'Create invitation' }) });
        await form.getByLabel('Email').fill(`finance-${crypto.randomBytes(3).toString('hex')}@example.test`);
        await form.getByLabel('Role').selectOption({ label: 'Finance' });
        await form.getByRole('button', { name: 'Create invitation' }).click();
        await page.locator('code', { hasText: '/invite/' }).last().waitFor({ timeout: 60_000 });
      },
    },
    {
      // Checking an import file with errors.
      name: 'flow-import-check',
      url: '/fleet/import?kind=drivers',
      state: 'owner',
      steps: async (page) => {
        const csv = ['full_name;driver_code;phone;employment', ';D009;083 000 0000;employee'].join('\r\n');
        await page
          .getByLabel(/CSV file/)
          .setInputFiles({ name: 'drivers.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
        await page.getByRole('button', { name: 'Check file' }).click();
        await page
          .getByText(/rows?\.|row\./)
          .first()
          .waitFor({ timeout: 60_000 });
      },
    },
  ];
}

// ---------------------------------------------------------------------------------------------
// Runner and report.
// ---------------------------------------------------------------------------------------------
async function runPage(browser: Browser, job: PageJob, width: Width): Promise<Result> {
  const { context, page } = await throttledPage(browser, width, job.state);
  let error: string | undefined;
  try {
    await page.goto(BASE + job.url, { waitUntil: 'load', timeout: 120_000 });
    await settle(page);
  } catch (e) {
    error = String(e).split('\n')[0];
  }
  return finish(job.name, 'page', width, job.url, context, page, error);
}

async function runFlow(browser: Browser, job: FlowJob, width: Width): Promise<Result> {
  const { context, page } = await throttledPage(browser, width, job.state);
  let error: string | undefined;
  try {
    await page.goto(BASE + job.url, { waitUntil: 'load', timeout: 120_000 });
    await settle(page);
    await flowMark(page);
    await job.steps(page, width);
    await settle(page);
  } catch (e) {
    error = String(e).split('\n')[0];
  }
  return finish(job.name, 'flow', width, job.url, context, page, error);
}

async function pool<T>(tasks: (() => Promise<T>)[], n: number): Promise<T[]> {
  const out: T[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < tasks.length) {
        const i = next++;
        out[i] = await tasks[i]!();
        process.stdout.write('.');
      }
    }),
  );
  return out;
}

/** Chrome's CLS: the largest session window of shifts without recent input (gap < 1 s, span ≤ 5 s). */
function cls(shifts: Shift[]): number {
  let best = 0;
  let sum = 0;
  let first = -Infinity;
  let last = -Infinity;
  for (const s of shifts.filter((x) => !x.hadRecentInput).sort((a, b) => a.t - b.t)) {
    if (s.t - last < 1000 && s.t - first < 5000) sum += s.value;
    else {
      sum = s.value;
      first = s.t;
    }
    last = s.t;
    best = Math.max(best, sum);
  }
  return best;
}

const fmt = (r: Source['from']) => `${r.x},${r.y} ${r.w}×${r.h}`;

function report(results: Result[]): string {
  const lines: string[] = [
    `# Layout shifts: ${LABEL}`,
    '',
    `Production build, Slow 4G (562.5 ms, 1.44 Mb/s down), cache off, CPU ×4 on mobile. ` +
      `Run ${new Date().toISOString()}.`,
    '',
    '| Page | Kind | Width | CLS (load) | Shifts | Moved interactive | After input | Final URL | Error |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ];
  for (const r of results) {
    const load = r.shifts.filter((s) => s.phase === 'load');
    lines.push(
      `| ${r.name} | ${r.kind} | ${r.width} | ${cls(load).toFixed(4)} | ${r.shifts.length} | ` +
        `${r.shifts.filter((s) => s.sources.some((x) => x.interactive)).length} | ` +
        `${r.shifts.filter((s) => s.afterInput).length} | \`${r.finalUrl}\` | ${r.error ? 'yes' : ''} |`,
    );
  }
  lines.push('', '## Every shift', '');
  for (const r of results) {
    if (!r.shifts.length && !r.error) continue;
    lines.push(`### ${r.name} · ${r.width} (\`${r.video}\`)`, '');
    if (r.error) lines.push(`Error: ${r.error}`, '');
    for (const s of r.shifts) {
      lines.push(`- ${s.t} ms · ${s.value.toFixed(4)} · ${s.phase}${s.afterInput ? ' · after input' : ''}`);
      for (const x of s.sources)
        lines.push(
          `  - \`${x.node}\`${x.interactive ? ' (interactive)' : ''}: ${fmt(x.from)} → ${fmt(x.to)}`,
        );
    }
    lines.push('');
  }
  return lines.join('\n');
}

/**
 * `serve`: seed the test companies, screenshot the key screens at the four review widths into
 * out/design/screens/, then keep the app running (http://localhost:3100) with the saved sessions
 * in out/layout-shift/state/ until out/layout-shift/stop exists. For design reviews of real pages.
 */
async function serve() {
  const SHOTS = path.resolve('out/design/screens');
  const STOP = path.join(OUT, 'stop');
  fs.rmSync(SHOTS, { recursive: true, force: true });
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.rmSync(STOP, { force: true });
  const teardown = await globalSetup();
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    console.log('Seeding test companies…');
    const s = await seed(browser);
    fs.writeFileSync(path.join(STATE, 'urls.json'), JSON.stringify(pages(s), null, 2));
    const keep = new Set([
      'sign-in',
      'sign-up',
      'account-mfa',
      'dashboard',
      'vehicles',
      'vehicle',
      'vehicle-new',
      'trailers',
      'drivers',
      'driver',
      'customers',
      'locations',
      'location',
      'location-new',
      'fleet-documents',
      'fleet-import',
      'settings-members',
      'settings-audit',
    ]);
    for (const job of pages(s).filter((j) => keep.has(j.name)))
      for (const width of [390, 768, 1024, 1440]) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          isMobile: width < 1024,
          hasTouch: width < 1024,
          storageState: job.state ? path.join(STATE, `${job.state}.json`) : undefined,
        });
        const page = await context.newPage();
        await page.goto(BASE + job.url, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(SHOTS, `${job.name}-${width}.png`), fullPage: true });
        await context.close();
      }
    console.log(`Screens in ${SHOTS}`);
    console.log(`READY ${BASE} · sessions in ${STATE} · create ${STOP} to stop`);
    while (!fs.existsSync(STOP)) await new Promise((r) => setTimeout(r, 2000));
  } finally {
    await browser.close();
    await teardown();
    fs.rmSync(STOP, { force: true });
  }
}

async function main() {
  if (LABEL === 'serve') return serve();
  fs.rmSync(RUN, { recursive: true, force: true });
  fs.mkdirSync(RUN, { recursive: true });
  const teardown = await globalSetup();
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    console.log('Seeding test companies…');
    const s = await seed(browser);
    const tasks: (() => Promise<Result>)[] = [];
    const wanted = (job: { name: string }) => !ONLY || ONLY.includes(job.name);
    for (const job of pages(s).filter(wanted))
      for (const w of WIDTHS) tasks.push(() => runPage(browser, job, w));
    for (const job of flows(s).filter(wanted))
      for (const w of WIDTHS) tasks.push(() => runFlow(browser, job, w));
    console.log(`Measuring ${tasks.length} runs`);
    const results = await pool(tasks, CONCURRENCY);
    console.log();
    fs.writeFileSync(path.join(RUN, 'shifts.json'), JSON.stringify(results, null, 2));
    fs.writeFileSync(path.join(RUN, 'report.md'), report(results));
    console.log(`Wrote ${path.join(RUN, 'report.md')}`);
  } finally {
    await browser.close();
    fs.rmSync(path.join(RUN, 'raw'), { recursive: true, force: true });
    await teardown();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
