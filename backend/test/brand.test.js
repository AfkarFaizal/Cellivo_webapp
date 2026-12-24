import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startDb, stopDb, resetDb } from './helpers.js';
import { api, signup, addStaff } from './api.js';
import { brandThemeStyle, normalizeBrandSettings } from '../../frontend/src/lib/branding.js';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

describe('tenant brand configuration', () => {
  it('derives an AA contrast foreground for bright and dark brand colors', () => {
    const style = brandThemeStyle({ colors: { primary: '#eeeeee', secondary: '#142036' } });
    const luminance = (hex) => hex.slice(1).match(/../g).map((pair) => parseInt(pair, 16) / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
    const ratio = (a, b) => { const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (light + 0.05) / (dark + 0.05); };
    expect(ratio(style['--brand-primary'], style['--brand-on-primary'])).toBeGreaterThanOrEqual(4.5);
    expect(ratio(style['--brand-secondary'], style['--brand-on-secondary'])).toBeGreaterThanOrEqual(4.5);
    expect(ratio(style['--brand-primary-hover'], style['--brand-on-primary-hover'])).toBeGreaterThanOrEqual(4.5);
    expect(ratio(style['--brand-secondary-on-surface'], '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(ratio(style['--brand-secondary-on-tint'], style['--brand-surface-tint'])).toBeGreaterThanOrEqual(4.5);
    expect(ratio(style['--brand-primary-on-tint'], style['--brand-surface-tint'])).toBeGreaterThanOrEqual(4.5);
    expect(ratio(style['--brand-on-secondary-tint'], style['--brand-secondary-tint'])).toBeGreaterThanOrEqual(4.5);
  });

  it('fills missing nested settings with backward-compatible defaults', () => {
    const settings = normalizeBrandSettings({ colors: { primary: '#ffffff' }, letterhead: { email: 'shop@example.com' } });
    expect(settings.colors).toEqual({ primary: '#ffffff', secondary: '#3454d1' });
    expect(settings.letterhead).toEqual({ address: '', phone: '', email: 'shop@example.com' });
    expect(settings.signature).toEqual({ name: '', imageDataUrl: '', sealDataUrl: '' });
  });
  it('hydrates backward-compatible theme defaults in authenticated profiles', async () => {
    const owner = await signup('brand-default@test.lk');
    const profile = await api('get', '/api/auth/me', owner.token).expect(200);
    expect(profile.headers['cache-control']).toContain('no-store');
    expect(profile.body.data.tenant.brandSettings.colors).toEqual({ primary: '#445ee4', secondary: '#3454d1' });
    expect(profile.body.data.tenant.brandSettings.fontFamily).toBe('system');
  });

  it('persists tenant brand settings and updates the authenticated profile', async () => {
    const owner = await signup('brand-save@test.lk');
    const data = {
      shopName: 'Mobixa West', brandName: 'Mobixa West Retail', tagline: 'Service made easy', footerText: 'Thank you',
      logoDataUrl: 'data:image/png;base64,aGVsbG8=', colors: { primary: '#006b68', secondary: '#123456' }, fontFamily: 'poppins',
      letterhead: { address: '1 Main Street', phone: '+94110000000', email: 'shop@example.com' },
      signature: { name: 'A. Owner', imageDataUrl: '', sealDataUrl: '' },
    };
    const saved = await api('put', '/api/settings/brand', owner.token).send(data).expect(200);
    expect(saved.headers['cache-control']).toContain('no-store');
    expect(saved.body.data.shopName).toBe('Mobixa West');
    expect(saved.body.data.colors.primary).toBe('#006b68');
    await api('put', '/api/settings/brand/templates', owner.token).send({ documentOverrides: { invoiceTitle: 'Tax Invoice', receiptFooter: 'Come again', paysheetTitle: 'Paysheet' } }).expect(200);
    expect((await api('get', '/api/auth/me', owner.token)).body.data.tenant.brandSettings.brandName).toBe('Mobixa West Retail');
  });

  it('validates color, font, email, and uploaded image inputs', async () => {
    const owner = await signup('brand-validate@test.lk');
    await api('put', '/api/settings/brand', owner.token).send({ colors: { primary: 'blue' } }).expect(400);
    await api('put', '/api/settings/brand', owner.token).send({ fontFamily: 'remote-font-url' }).expect(400);
    await api('put', '/api/settings/brand', owner.token).send({ logoDataUrl: 'data:image/svg+xml;base64,PHNjcmlwdD4=' }).expect(400);
    await api('put', '/api/settings/brand', owner.token).send({ letterhead: { email: 'not-an-email' } }).expect(400);
    await api('put', '/api/settings/brand', owner.token).send({ heroColor: '#ffffff' }).expect(400);
  });

  it('requires tenant auth and granular settings edit permission', async () => {
    const owner = await signup('brand-access-owner@test.lk');
    const cashier = await addStaff(owner, 'cashier', 'brand-access-cashier@test.lk');
    await api('get', '/api/settings/brand').expect(401);
    await api('put', '/api/settings/brand', cashier.token).send({ tagline: 'Forbidden' }).expect(403);
    await api('put', '/api/settings/brand/templates', cashier.token).send({ documentOverrides: { invoiceTitle: 'Forbidden' } }).expect(403);
  });

  it('separates brand settings edits from template management permissions', async () => {
    const owner = await signup('brand-template-owner@test.lk');
    const accountant = await addStaff(owner, 'accountant', 'brand-template-accountant@test.lk');
    await api('put', '/api/settings/brand', accountant.token).send({ tagline: 'Not allowed' }).expect(403);
    await api('put', '/api/settings/brand/templates', accountant.token).send({ documentOverrides: { paysheetTitle: 'Monthly Payslip' } }).expect(200);
    const current = await api('get', '/api/settings/brand', accountant.token).expect(200);
    expect(current.body.data.documentOverrides.paysheetTitle).toBe('Monthly Payslip');
  });

  it('keeps branding isolated between tenants', async () => {
    const a = await signup('brand-tenant-a@test.lk');
    const b = await signup('brand-tenant-b@test.lk');
    await api('put', '/api/settings/brand', a.token).send({ brandName: 'Tenant A', colors: { primary: '#008844' } }).expect(200);
    const bProfile = await api('get', '/api/auth/me', b.token).expect(200);
    expect(bProfile.body.data.tenant.brandSettings.brandName).toBe('');
    expect(bProfile.body.data.tenant.brandSettings.colors.primary).toBe('#445ee4');
  });
});
