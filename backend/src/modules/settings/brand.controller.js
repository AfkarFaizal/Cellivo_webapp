import { badRequest, forbidden } from '../../core/errors.js';
import { hasPermission } from '../../core/permissions.js';
import audit from '../../core/audit.js';

const BRAND_KEYS = ['brandName', 'tagline', 'logoDataUrl', 'footerText', 'colors', 'fontFamily', 'letterhead', 'signature', 'documentOverrides'];
const GROUPS = {
  colors: { primary: (v) => hex(v, 'colors.primary'), secondary: (v) => hex(v, 'colors.secondary') },
  letterhead: { address: (v) => text(v, 'letterhead.address', 300), phone: (v) => text(v, 'letterhead.phone', 32), email: (v) => email(v) },
  signature: { name: (v) => text(v, 'signature.name', 100), imageDataUrl: (v) => image(v, 'signature.imageDataUrl', 300000), sealDataUrl: (v) => image(v, 'signature.sealDataUrl', 300000) },
  documentOverrides: { invoiceTitle: (v) => text(v, 'documentOverrides.invoiceTitle', 100), receiptFooter: (v) => text(v, 'documentOverrides.receiptFooter', 200), paysheetTitle: (v) => text(v, 'documentOverrides.paysheetTitle', 100) },
};
const DEFAULTS = {
  brandName: '', tagline: '', logoDataUrl: '', footerText: '', colors: { primary: '#445ee4', secondary: '#3454d1' }, fontFamily: 'system',
  letterhead: { address: '', phone: '', email: '' }, signature: { name: '', imageDataUrl: '', sealDataUrl: '' },
  documentOverrides: { invoiceTitle: '', receiptFooter: '', paysheetTitle: '' },
};

function text(value, key, max) {
  if (typeof value !== 'string' || value.length > max) throw badRequest(`${key} must be text no longer than ${max} characters`);
  return value.trim();
}
function hex(value, key) {
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) throw badRequest(`${key} must be a six digit hex color`);
  return value.toLowerCase();
}
function email(value) {
  const result = text(value, 'letterhead.email', 160);
  if (result && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) throw badRequest('letterhead.email must be a valid email');
  return result;
}
function image(value, key, max) {
  if (typeof value !== 'string' || value.length > max) throw badRequest(`${key} is too large`);
  if (value && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw badRequest(`${key} must be a PNG, JPEG, or WebP image data URL`);
  }
  return value;
}
function updateGroup(req, group, value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw badRequest(`${group} must be an object`);
  const validators = GROUPS[group];
  for (const [key, raw] of Object.entries(value)) {
    if (!validators[key]) throw badRequest(`Unsupported brand setting: ${group}.${key}`);
    req.tenant.set(`brandSettings.${group}.${key}`, validators[key](raw));
  }
}

export const getBrand = async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.json({ success: true, data: { shopName: req.tenant.name, ...DEFAULTS, ...(req.tenant.brandSettings?.toObject?.() ?? req.tenant.brandSettings ?? {}) } });
};

export const updateBrand = async (req, res) => {
  const body = req.body ?? {};
  const keys = Object.keys(body);
  if (keys.some((key) => key !== 'shopName' && !BRAND_KEYS.includes(key))) throw badRequest('Unsupported brand setting');
  const before = { shopName: req.tenant.name, brandName: req.tenant.brandSettings?.brandName ?? '', tagline: req.tenant.brandSettings?.tagline ?? '', colors: req.tenant.brandSettings?.colors?.toObject?.() ?? req.tenant.brandSettings?.colors ?? {} };

  if (body.shopName !== undefined) {
    const shopName = text(body.shopName, 'shopName', 100);
    if (shopName.length < 2) throw badRequest('Shop name must be at least 2 characters');
    req.tenant.name = shopName;
  }
  if (body.brandName !== undefined) req.tenant.set('brandSettings.brandName', text(body.brandName, 'brandName', 100));
  if (body.tagline !== undefined) req.tenant.set('brandSettings.tagline', text(body.tagline, 'tagline', 180));
  if (body.logoDataUrl !== undefined) req.tenant.set('brandSettings.logoDataUrl', image(body.logoDataUrl, 'logoDataUrl', 800000));
  if (body.footerText !== undefined) req.tenant.set('brandSettings.footerText', text(body.footerText, 'footerText', 300));
  if (body.fontFamily !== undefined) {
    if (!['system', 'poppins'].includes(body.fontFamily)) throw badRequest('fontFamily must be system or poppins');
    req.tenant.set('brandSettings.fontFamily', body.fontFamily);
  }
  if (body.documentOverrides !== undefined) {
    if (!hasPermission(req.auth.role, 'templates.edit')) throw forbidden('Template edit permission required');
    updateGroup(req, 'documentOverrides', body.documentOverrides);
  }
  for (const group of Object.keys(GROUPS)) if (body[group] !== undefined) updateGroup(req, group, body[group]);

  await req.tenant.save();
  const brand = { shopName: req.tenant.name, ...DEFAULTS, ...(req.tenant.brandSettings?.toObject?.() ?? req.tenant.brandSettings ?? {}) };
  await audit.record({ action: 'settings.brand.update', entity: 'Tenant', entityId: req.tenant._id, before, after: { shopName: brand.shopName, brandName: brand.brandName, tagline: brand.tagline, footerText: brand.footerText, colors: brand.colors, fontFamily: brand.fontFamily, hasLogo: Boolean(brand.logoDataUrl) } });
  res.set('Cache-Control', 'private, no-store');
  res.json({ success: true, message: 'Brand settings updated', data: brand });
};

export const updateTemplates = async (req, res) => {
  const body = req.body ?? {};
  if (Object.keys(body).some((key) => key !== 'documentOverrides')) throw badRequest('Unsupported template setting');
  const before = req.tenant.brandSettings?.documentOverrides?.toObject?.() ?? req.tenant.brandSettings?.documentOverrides ?? {};
  updateGroup(req, 'documentOverrides', body.documentOverrides);
  await req.tenant.save();
  await audit.record({ action: 'settings.template.update', entity: 'Tenant', entityId: req.tenant._id, before, after: req.tenant.brandSettings.documentOverrides });
  res.set('Cache-Control', 'private, no-store');
  res.json({ success: true, message: 'Document template settings updated', data: { documentOverrides: req.tenant.brandSettings.documentOverrides } });
};
