import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startDb, stopDb, resetDb } from './helpers.js';
import { api, signup, addStaff } from './api.js';
beforeAll(startDb); afterAll(stopDb); beforeEach(resetDb);

describe('tenant brand settings', () => {
  it('locks footer and rejects hero product updates', async () => {
    const owner = await signup('settings-owner@test.lk');
    await api('put', '/api/settings/brand', owner.token).send({ footerText: 'override' }).expect(400);
    await api('put', '/api/settings/brand', owner.token).send({ heroProducts: ['sku'] }).expect(400);
    const result = await api('get', '/api/settings/brand', owner.token).expect(200);
    expect(result.body.data.footerTextEditable).toBe(false);
    expect(result.body.data.loyaltyEnabled).toBe(false);
    expect(result.body.data).not.toHaveProperty('heroProducts');
    expect(result.body.data).not.toHaveProperty('footerText');
  });
  it('stores social notes internally and requires tenant authentication', async () => {
    const owner = await signup('settings-social@test.lk');
    await api('put', '/api/settings/brand', owner.token).send({ socialNotes: { instagram: 'Contact for campaign login' } }).expect(200);
    expect((await api('get', '/api/settings/brand', owner.token)).body.data.socialNotes.instagram).toBe('Contact for campaign login');
    await api('get', '/api/settings/brand').expect(401);
  });
  it('enforces settings and granular template permissions and saves invoice template fields', async () => {
    const owner = await signup('settings-perm@test.lk'); const cashier = await addStaff(owner, 'cashier', 'settings-cashier@test.lk');
    await api('put', '/api/settings/brand', cashier.token).send({ shopName: 'Blocked' }).expect(403);
    await api('put', '/api/settings/brand/templates/invoice', cashier.token).send({ title: 'Blocked' }).expect(403);
    await api('put', '/api/settings/brand/templates/invoice', owner.token).send({ title: 'Custom Bill' }).expect(200);
    expect((await api('get', '/api/settings/brand', owner.token)).body.data.templates.invoice.title).toBe('Custom Bill');
  });
});
