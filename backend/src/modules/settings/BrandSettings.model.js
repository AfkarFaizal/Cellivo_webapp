import mongoose from 'mongoose';
import tenantPlugin from '../../core/tenantPlugin.js';

const template = new mongoose.Schema({ title: { type: String, trim: true, maxlength: 120, default: '' }, subtitle: { type: String, trim: true, maxlength: 240, default: '' }, footerNote: { type: String, trim: true, maxlength: 240, default: '' } }, { _id: false });
const schema = new mongoose.Schema({
  logoUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  socialNotes: { facebook: { type: String, maxlength: 500, default: '' }, instagram: { type: String, maxlength: 500, default: '' }, tiktok: { type: String, maxlength: 500, default: '' }, other: { type: String, maxlength: 500, default: '' } },
  templates: { invoice: { type: template, default: () => ({}) }, paysheet: { type: template, default: () => ({}) }, receipt: { type: template, default: () => ({}) } },
}, { timestamps: true });
schema.plugin(tenantPlugin);
schema.path('tenantId').options.unique = true;
export default mongoose.models.BrandSettings || mongoose.model('BrandSettings', schema);
