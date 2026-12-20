// M2: locations, customers and subcontractors through the data layer, on a real Postgres.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addStarterTerminals,
  createCustomer,
  createLocation,
  createSubcontractor,
  getCustomer,
  getLocation,
  getSubcontractor,
  listAuditEvents,
  listCustomers,
  listLocations,
  listSubcontractors,
  locationOptions,
  setCustomerArchived,
  setLocationArchived,
  setSubcontractorArchived,
  updateCustomer,
  updateLocation,
  updateSubcontractor,
  type TenantContext,
} from '@/server/data';
import { countDepots } from '@/server/data/places';
import { STARTER_TERMINALS } from '@/domain/master-data';
import { newOwner, type TestOwner } from '../helpers/auth';
import { as, tag } from '../helpers/master';

let a: TestOwner;
let b: TestOwner;
let ctx: TenantContext;
let ctxB: TenantContext;

beforeAll(async () => {
  a = await newOwner('Places A');
  b = await newOwner('Places B');
  ctx = await a.ctx();
  ctxB = await b.ctx();
});

describe('locations', () => {
  it('creates, edits, archives and restores a depot, with audit events', async () => {
    const name = `Depot ${tag()}`;
    const { id } = await createLocation(ctx, { kind: 'depot', name, city: 'Durban', province: 'kzn' });
    let loc = await getLocation(ctx, id);
    expect(loc).toMatchObject({ kind: 'depot', name, province: 'KZN', country: 'ZA', latitude: null });

    await updateLocation(ctx, id, {
      kind: 'depot',
      name,
      city: 'Pinetown',
      province: 'KZN',
      latitude: '-29.8167',
      longitude: '30.85',
    });
    loc = await getLocation(ctx, id);
    expect(loc).toMatchObject({ city: 'Pinetown', latitude: '-29.816700', longitude: '30.850000' });

    await setLocationArchived(ctx, id, true, 'Closed down');
    expect((await listLocations(ctx)).map((l) => l.id)).not.toContain(id);
    expect((await listLocations(ctx, { archived: 'archived' })).map((l) => l.id)).toContain(id);
    expect((await getLocation(ctx, id)).archiveReason).toBe('Closed down');
    await expect(updateLocation(ctx, id, { kind: 'depot', name, province: 'KZN' })).rejects.toMatchObject({
      status: 409,
    });
    await setLocationArchived(ctx, id, false);
    expect((await listLocations(ctx)).map((l) => l.id)).toContain(id);

    const audit = (await listAuditEvents(ctx, { limit: 50 }))
      .filter((e) => e.targetId === id)
      .map((e) => e.action);
    expect(audit).toEqual(
      expect.arrayContaining([
        'location.created',
        'location.updated',
        'location.archived',
        'location.restored',
      ]),
    );
  });

  it('reports every invalid field at once', async () => {
    await expect(
      createLocation(ctx, { kind: 'depot', name: '', province: '', latitude: '100' }),
    ).rejects.toMatchObject({
      status: 400,
      fields: { name: expect.any(String), province: expect.any(String), latitude: expect.any(String) },
    });
    await expect(createLocation(ctx, { kind: 'warehouse', name: 'X', province: 'GP' })).rejects.toMatchObject(
      {
        fields: { kind: expect.any(String) },
      },
    );
  });

  it('allows places outside South Africa without a province', async () => {
    const { id } = await createLocation(ctx, {
      kind: 'border_post',
      name: `Beitbridge ${tag()}`,
      country: 'zw',
    });
    expect(await getLocation(ctx, id)).toMatchObject({ country: 'ZW', province: null });
  });

  it('rejects a second active place of the same kind and name, on the name field', async () => {
    const name = `Same ${tag()}`;
    await createLocation(ctx, { kind: 'empty_depot', name, province: 'WC' });
    await expect(
      createLocation(ctx, { kind: 'empty_depot', name: name.toUpperCase(), province: 'WC' }),
    ).rejects.toMatchObject({ status: 400, fields: { name: expect.stringMatching(/already/) } });
    // A different kind may share the name.
    await createLocation(ctx, { kind: 'depot', name, province: 'WC' });
  });

  it('adds the starter terminals once, even after one is renamed (criterion 12)', async () => {
    const owner = await newOwner('Starter');
    const c = await owner.ctx();
    expect(await addStarterTerminals(c)).toEqual({ added: STARTER_TERMINALS.length });
    const terminals = await listLocations(c, { kinds: ['terminal'] });
    expect(terminals).toHaveLength(STARTER_TERMINALS.length);
    expect(terminals.every((t) => t.province && t.city)).toBe(true);
    const first = terminals[0]!;
    await updateLocation(c, first.id, { kind: 'terminal', name: 'Renamed', province: first.province! });
    expect(await addStarterTerminals(c)).toEqual({ added: 0 });
    expect(await listLocations(c, { kinds: ['terminal'] })).toHaveLength(STARTER_TERMINALS.length);
  });

  it('checks permissions: dispatchers read, fleet managers manage depots, nobody else', async () => {
    await expect(
      createLocation(as(ctx, 'dispatcher'), { kind: 'depot', name: 'X', province: 'GP' }),
    ).rejects.toMatchObject({
      status: 403,
    });
    await expect(listLocations(as(ctx, 'dispatcher'))).resolves.toBeInstanceOf(Array);
    await createLocation(as(ctx, 'fleet_manager'), { kind: 'depot', name: `FM ${tag()}`, province: 'GP' });
    await expect(listLocations(as(ctx, 'driver'))).rejects.toMatchObject({ status: 403 });
    await expect(addStarterTerminals(as(ctx, 'finance'))).rejects.toMatchObject({ status: 403 });
    expect(await locationOptions(as(ctx, 'driver'), ['depot'])).toEqual([]);
  });

  it('counts only active depots (for M10’s plan limit)', async () => {
    const owner = await newOwner('Depot count');
    const c = await owner.ctx();
    const d1 = await createLocation(c, { kind: 'depot', name: 'One', province: 'GP' });
    await createLocation(c, { kind: 'depot', name: 'Two', province: 'GP' });
    await createLocation(c, { kind: 'terminal', name: 'Not a depot', province: 'GP' });
    expect(await countDepots(c)).toBe(2);
    await setLocationArchived(c, d1.id, true);
    expect(await countDepots(c)).toBe(1);
  });
});

describe('customers and their sites', () => {
  it('creates a customer with a site, normalising the phone number', async () => {
    const { id } = await createCustomer(ctx, {
      name: `Acme ${tag()}`,
      accountCode: tag('AC'),
      contactName: 'Thandi',
      phone: '082 123 4567',
      email: 'Thandi@Acme.co.za',
    });
    const site = await createLocation(ctx, {
      kind: 'customer_site',
      name: 'Acme Prospecton',
      customerId: id,
      province: 'KZN',
    });
    const c = await getCustomer(ctx, id);
    expect(c).toMatchObject({ phone: '+27821234567', email: 'thandi@acme.co.za' });
    expect(c.sites.map((s) => s.id)).toEqual([site.id]);
    expect((await listCustomers(ctx)).find((r) => r.id === id)?.siteCount).toBe(1);
  });

  it('needs a customer for a customer site, and customers.manage to add one', async () => {
    await expect(
      createLocation(ctx, { kind: 'customer_site', name: 'Orphan', province: 'GP' }),
    ).rejects.toMatchObject({
      fields: { customerId: expect.any(String) },
    });
    const { id } = await createCustomer(ctx, { name: `Site perms ${tag()}` });
    // A fleet manager manages depots but not customer sites.
    await expect(
      createLocation(as(ctx, 'fleet_manager'), {
        kind: 'customer_site',
        name: 'S',
        province: 'GP',
        customerId: id,
      }),
    ).rejects.toMatchObject({ status: 403 });
    // A dispatcher can add a site while taking a booking.
    await createLocation(as(ctx, 'dispatcher'), {
      kind: 'customer_site',
      name: 'S',
      province: 'GP',
      customerId: id,
    });
  });

  it('audits contact changes by field name only', async () => {
    const { id } = await createCustomer(ctx, { name: `Contact ${tag()}`, phone: '0821234567' });
    await updateCustomer(ctx, id, {
      name: (await getCustomer(ctx, id)).name,
      phone: '0839876543',
      notes: 'Gate 3',
    });
    const [ev] = (await listAuditEvents(ctx, { limit: 20 })).filter(
      (e) => e.targetId === id && e.action === 'customer.updated',
    );
    expect(ev?.details).toMatchObject({ changed: ['phone', 'notes'], after: { notes: 'Gate 3' } });
    expect(JSON.stringify(ev?.details)).not.toContain('983');
  });

  it('keeps names and account codes unique among active customers', async () => {
    const name = `Dup ${tag()}`;
    const code = tag('DC');
    const first = await createCustomer(ctx, { name, accountCode: code });
    await expect(createCustomer(ctx, { name: name.toLowerCase() })).rejects.toMatchObject({
      fields: { name: expect.any(String) },
    });
    await expect(
      createCustomer(ctx, { name: `${name} 2`, accountCode: code.toLowerCase() }),
    ).rejects.toMatchObject({
      fields: { accountCode: expect.any(String) },
    });
    await setCustomerArchived(ctx, first.id, true);
    const second = await createCustomer(ctx, { name, accountCode: code });
    // Restoring the first would now clash.
    await expect(setCustomerArchived(ctx, first.id, false)).rejects.toMatchObject({ status: 400 });
    expect(second.id).toBeTruthy();
  });

  it('lets finance read but not change customers', async () => {
    await expect(listCustomers(as(ctx, 'finance'))).resolves.toBeInstanceOf(Array);
    await expect(createCustomer(as(ctx, 'finance'), { name: 'Nope' })).rejects.toMatchObject({ status: 403 });
    await expect(listCustomers(as(ctx, 'driver'))).rejects.toMatchObject({ status: 403 });
  });
});

describe('subcontractors', () => {
  it('creates, edits and archives a subcontractor', async () => {
    const { id } = await createSubcontractor(ctx, {
      name: `Haul Co ${tag()}`,
      companyNumber: '2019/123456/07',
    });
    await updateSubcontractor(ctx, id, {
      name: (await getSubcontractor(ctx, id)).name,
      contactName: 'Pieter',
    });
    expect(await getSubcontractor(ctx, id)).toMatchObject({ contactName: 'Pieter', vehicleCount: 0 });
    expect((await listSubcontractors(ctx)).map((x) => x.id)).toContain(id);
    await setSubcontractorArchived(ctx, id, true, 'Contract ended');
    expect((await listSubcontractors(ctx)).map((x) => x.id)).not.toContain(id);
  });

  it('lets only managers change subcontractors', async () => {
    await expect(createSubcontractor(as(ctx, 'dispatcher'), { name: 'X' })).rejects.toMatchObject({
      status: 403,
    });
    await createSubcontractor(as(ctx, 'fleet_manager'), { name: `FM sub ${tag()}` });
  });
});

describe('another organisation’s records', () => {
  it('return 404 by ID and never appear in lists', async () => {
    const loc = await createLocation(ctxB, { kind: 'depot', name: 'B depot', province: 'GP' });
    const cust = await createCustomer(ctxB, { name: 'B customer' });
    const sub = await createSubcontractor(ctxB, { name: 'B sub' });
    const nf = { status: 404 };
    await expect(getLocation(ctx, loc.id)).rejects.toMatchObject(nf);
    await expect(
      updateLocation(ctx, loc.id, { kind: 'depot', name: 'Hijack', province: 'GP' }),
    ).rejects.toMatchObject(nf);
    await expect(setLocationArchived(ctx, loc.id, true)).rejects.toMatchObject(nf);
    await expect(getCustomer(ctx, cust.id)).rejects.toMatchObject(nf);
    await expect(updateCustomer(ctx, cust.id, { name: 'Hijack' })).rejects.toMatchObject(nf);
    await expect(setCustomerArchived(ctx, cust.id, true)).rejects.toMatchObject(nf);
    await expect(getSubcontractor(ctx, sub.id)).rejects.toMatchObject(nf);
    await expect(updateSubcontractor(ctx, sub.id, { name: 'Hijack' })).rejects.toMatchObject(nf);
    await expect(setSubcontractorArchived(ctx, sub.id, true)).rejects.toMatchObject(nf);
    await expect(getLocation(ctx, 'not-a-uuid')).rejects.toMatchObject(nf);

    // A's site can't belong to B's customer.
    await expect(
      createLocation(ctx, { kind: 'customer_site', name: 'Cross', province: 'GP', customerId: cust.id }),
    ).rejects.toMatchObject({ status: 400, fields: { customerId: expect.any(String) } });

    expect((await listLocations(ctx, { archived: 'all' })).map((l) => l.id)).not.toContain(loc.id);
    expect((await listCustomers(ctx, { archived: 'all' })).map((c) => c.id)).not.toContain(cust.id);
    expect((await listSubcontractors(ctx, { archived: 'all' })).map((c) => c.id)).not.toContain(sub.id);
    // And B's records are untouched.
    expect((await getLocation(ctxB, loc.id)).name).toBe('B depot');
  });

  it('treats search wildcards as plain text', async () => {
    await createCustomer(ctx, { name: `100% Freight ${tag()}` });
    const hits = await listCustomers(ctx, { q: '%' });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((c) => c.name.includes('%'))).toBe(true);
  });
});
