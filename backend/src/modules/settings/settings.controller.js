import BrandSettings from './BrandSettings.model.js';
import { badRequest } from '../../core/errors.js';
import audit from '../../core/audit.js';

const getSettings = async () => {
  let doc = await BrandSettings.findOne();
  if (!doc) { doc = new BrandSettings(); await doc.save(); }
  return doc;
};
const text = (value, key, max) => {
  if (typeof value !== 'string' || value.length > max) throw badRequest(`${key} must be text up to ${max} characters`);
  return value.trim();
};
const notes = ['facebook', 'instagram', 'tiktok', 'other'];
const templateFields = ['title', 'subtitle', 'footerNote'];
const templateKeys = ['invoice', 'paysheet', 'receipt'];

export const getBrand = async (req, res) => {
  const doc = await getSettings();
  res.json({ success: true, data: { shopName: req.tenant.name, logoUrl: doc.logoUrl, socialNotes: doc.socialNotes, templates: doc.templates, footerTextEditable: false, loyaltyEnabled: req.tenant.entitlements?.loyalty === true, plan: req.tenant.plan ?? null } });
};
export const updateBrand = async (req, res) => {
  const body = req.body ?? {};
  if (Object.keys(body).some((key) => !['shopName', 'logoUrl', 'socialNotes'].includes(key))) throw badRequest('Unsupported brand setting');
  const doc = await getSettings();
  const before = doc.toObject();
  if (body.shopName !== undefined) {
    const name = text(body.shopName, 'shopName', 100);
    if (name.length < 2) throw badRequest('Shop name must be at least 2 characters');
    req.tenant.name = name; await req.tenant.save();
  }
  if (body.logoUrl !== undefined) {
    const url = text(body.logoUrl, 'logoUrl', 2048);
    if (url && !/^https:\/\//i.test(url) && !/^data:image\/(png|jpeg|webp|svg\+xml);base64,/i.test(url)) throw badRequest('logoUrl must be HTTPS or an image data URL');
    doc.logoUrl = url;
  }
  if (body.socialNotes !== undefined) {
    if (!body.socialNotes || typeof body.socialNotes !== 'object' || Array.isArray(body.socialNotes)) throw badRequest('socialNotes must be an object');
    for (const key of notes) if (body.socialNotes[key] !== undefined) doc.set(`socialNotes.${key}`, text(body.socialNotes[key], key, 500));
  }
  await doc.save();
  await audit.record({ action: 'settings.brand.update', entity: 'BrandSettings', entityId: doc._id, before, after: doc });
  res.json({ success: true, data: { shopName: req.tenant.name, logoUrl: doc.logoUrl, socialNotes: doc.socialNotes } });
};
export const updateTemplate = async (req, res) => {
  const key = req.params.templateKey;
  if (!templateKeys.includes(key)) throw badRequest('Unknown template');
  const body = req.body ?? {};
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some((field) => !templateFields.includes(field))) throw badRequest('Unsupported template field');
  const doc = await getSettings();
  for (const field of templateFields) if (body[field] !== undefined) doc.set(`templates.${key}.${field}`, text(body[field], field, 240));
  await doc.save();
  await audit.record({ action: 'settings.template.update', entity: 'BrandSettings', entityId: doc._id, after: { templateKey: key, template: doc.templates[key] } });
  res.json({ success: true, data: doc.templates[key] });
};
