import mongoose from 'mongoose';

export const TENANT_STATUSES = ['trial', 'active', 'past_due', 'suspended', 'cancelled', 'archived'];

const brandSettingsSchema = new mongoose.Schema({
  brandName: { type: String, trim: true, maxlength: 100, default: '' },
  tagline: { type: String, trim: true, maxlength: 180, default: '' },
  logoDataUrl: { type: String, default: '', maxlength: 950000 },
  footerText: { type: String, trim: true, maxlength: 300, default: '' },
  colors: {
    primary: { type: String, default: '#445ee4', match: /^#[0-9a-fA-F]{6}$/ },
    secondary: { type: String, default: '#3454d1', match: /^#[0-9a-fA-F]{6}$/ },
  },
  fontFamily: { type: String, enum: ['system', 'poppins'], default: 'system' },
  letterhead: {
    address: { type: String, trim: true, maxlength: 300, default: '' },
    phone: { type: String, trim: true, maxlength: 32, default: '' },
    email: { type: String, trim: true, maxlength: 160, default: '' },
  },
  signature: {
    name: { type: String, trim: true, maxlength: 100, default: '' },
    imageDataUrl: { type: String, default: '', maxlength: 450000 },
    sealDataUrl: { type: String, default: '', maxlength: 450000 },
  },
  documentOverrides: {
    invoiceTitle: { type: String, trim: true, maxlength: 100, default: '' },
    receiptFooter: { type: String, trim: true, maxlength: 200, default: '' },
    paysheetTitle: { type: String, trim: true, maxlength: 100, default: '' },
  },
}, { _id: false });

// Platform-level record (not tenant-scoped itself). Billing fields are owned by the billing module (Dev 2).
const tenantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    country: { type: String, default: 'LK', trim: true, uppercase: true },
    currency: { type: String, default: 'LKR' },
    timezone: { type: String, default: 'Asia/Colombo' },
    status: { type: String, enum: TENANT_STATUSES, default: 'trial' },
    trialEndsAt: { type: Date, default: null },
    idleTimeoutMinutes: { type: Number, default: 30, min: 10, max: 240 },
    brandSettings: { type: brandSettingsSchema, default: () => ({}) },
  },
  { timestamps: true }
);

export default mongoose.models.Tenant || mongoose.model('Tenant', tenantSchema);
