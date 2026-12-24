'use client';

import { useState } from 'react';
import Image from 'next/image';
import { authFetch } from '../lib/api';
import { brandThemeStyle, mergeBrandTemplate, normalizeBrandSettings } from '../lib/branding';
import styles from './page.module.css';

const PRESETS = [
  { name: 'Mobixa Blue', primary: '#445ee4', secondary: '#3454d1' },
  { name: 'Teal', primary: '#087f8c', secondary: '#155e75' },
  { name: 'Forest', primary: '#24734b', secondary: '#14532d' },
  { name: 'Plum', primary: '#7c3aed', secondary: '#5b21b6' },
];
const PREVIEW_TABS = [['ui', 'App UI'], ['invoice', 'Invoice / PDF'], ['paysheet', 'Paysheet'], ['receipt', 'POS Receipt'], ['hr', 'HR Letter'], ['sms', 'SMS / Notification']];
const initial = (user) => normalizeBrandSettings({
  shopName: user.shopName ?? user.tenant?.name ?? '',
  ...(user.tenant?.brandSettings ?? {}),
});

export default function BrandSettings({ user, onSaved }) {
  const settingsEdit = user.role?.key === 'owner' || user.permissions?.grid?.settings?.edit === true;
  const templatesEdit = user.role?.key === 'owner' || user.permissions?.grid?.templates?.edit === true;
  const [brand, setBrand] = useState(() => initial(user));
  const [preview, setPreview] = useState('ui');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const set = (key, value) => setBrand((current) => ({ ...current, [key]: value }));
  const setGroup = (group, key, value) => setBrand((current) => ({ ...current, [group]: { ...current[group], [key]: value } }));
  const setImage = (field, file, maxBytes) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { setMessage('Choose a PNG, JPEG, or WebP image.'); return; }
    if (file.size > maxBytes) { setMessage(`Image must be smaller than ${Math.round(maxBytes / 1024)} KB.`); return; }
    const reader = new FileReader();
    reader.onload = () => { setMessage(''); set(field, String(reader.result)); };
    reader.onerror = () => setMessage('Could not read this image.');
    reader.readAsDataURL(file);
  };
  const save = async (event) => {
    event.preventDefault(); setSaving(true); setMessage('');
    try {
      let saved = brand;
      if (settingsEdit) {
        const settingsPayload = { ...brand };
        if (!templatesEdit) delete settingsPayload.documentOverrides;
        const result = await authFetch('/settings/brand', { method: 'PUT', body: JSON.stringify(settingsPayload) });
        saved = normalizeBrandSettings(result.data);
      }
      if (templatesEdit && !settingsEdit) {
        const result = await authFetch('/settings/brand/templates', { method: 'PUT', body: JSON.stringify({ documentOverrides: brand.documentOverrides }) });
        saved = normalizeBrandSettings({ ...saved, documentOverrides: result.data.documentOverrides });
      }
      setBrand(saved); onSaved?.(saved); setMessage('Brand settings saved.');
    } catch (error) { setMessage(error.message || 'Could not save brand settings.'); }
    finally { setSaving(false); }
  };

  const liveStyle = brandThemeStyle(brand);
  const title = brand.brandName || brand.shopName || 'Your shop';
  const sms = mergeBrandTemplate('Hi {{customerName}}, your order {{orderNumber}} is ready. — {{shopName}}', {
    customerName: 'Maya', orderNumber: 'INV-1042', shopName: title,
  });
  return <section className={styles.brandSettings}>
    <header className={styles.brandSettingsHeading}><div><span className={styles.overviewEyebrow}>TENANT BRANDING</span><h2>Brand Settings</h2><p>Update the identity and colors used across your workspace and branded documents.</p></div></header>
    <form onSubmit={save} className={styles.brandSettingsGrid}>
      <div className={styles.brandSettingsForm}>
        <fieldset disabled={!settingsEdit} className={styles.brandFieldset}><legend>Shop identity</legend>
          <label>Shop name<input required minLength={2} maxLength={100} value={brand.shopName} onChange={(e) => set('shopName', e.target.value)} /></label>
          <label>Brand name<input maxLength={100} value={brand.brandName} onChange={(e) => set('brandName', e.target.value)} placeholder={brand.shopName} /></label>
          <label>Tagline<input maxLength={180} value={brand.tagline} onChange={(e) => set('tagline', e.target.value)} /></label>
          <label>Footer text<textarea maxLength={300} value={brand.footerText} onChange={(e) => set('footerText', e.target.value)} rows={2} /></label>
          <label>Logo (PNG, JPEG, WebP; max 512 KB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setImage('logoDataUrl', e.target.files?.[0], 512 * 1024)} /></label>
          {brand.logoDataUrl && <div className={styles.uploadRow}><Image className={styles.logoPreview} src={brand.logoDataUrl} width={50} height={50} unoptimized alt="Tenant logo preview" /><button type="button" className={styles.textButton} onClick={() => set('logoDataUrl', '')}>Remove logo</button></div>}
        </fieldset>

        <fieldset disabled={!settingsEdit} className={styles.brandFieldset}><legend>Colors and font</legend>
          <div className={styles.paletteRow}>{PRESETS.map((palette) => <button type="button" key={palette.name} className={styles.paletteButton} onClick={() => set('colors', { primary: palette.primary, secondary: palette.secondary })}><span style={{ background: palette.primary }} />{palette.name}</button>)}</div>
          {['primary', 'secondary'].map((key) => <label key={key}>{key === 'primary' ? 'Primary color' : 'Secondary color'}<div className={styles.colorInput}><input aria-label={`${key} color picker`} type="color" value={brand.colors[key]} onChange={(e) => setGroup('colors', key, e.target.value)} /><input aria-label={`${key} hex value`} pattern="#[0-9a-fA-F]{6}" value={brand.colors[key]} onChange={(e) => setGroup('colors', key, e.target.value)} /></div></label>)}
          <label>Font<select value={brand.fontFamily} onChange={(e) => set('fontFamily', e.target.value)}><option value="system">System / Jakarta</option><option value="poppins">Poppins (falls back when unavailable)</option></select></label>
        </fieldset>

        <fieldset disabled={!settingsEdit} className={styles.brandFieldset}><legend>Letterhead and sign-off</legend>
          <label>Address<input maxLength={300} value={brand.letterhead.address} onChange={(e) => setGroup('letterhead', 'address', e.target.value)} /></label>
          <label>Phone<input maxLength={32} value={brand.letterhead.phone} onChange={(e) => setGroup('letterhead', 'phone', e.target.value)} /></label>
          <label>Email<input type="email" maxLength={160} value={brand.letterhead.email} onChange={(e) => setGroup('letterhead', 'email', e.target.value)} /></label>
          <label>Signer name<input maxLength={100} value={brand.signature.name} onChange={(e) => setGroup('signature', 'name', e.target.value)} /></label>
          <label>Signature image (PNG/JPEG/WebP; max 200 KB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { const file = e.target.files?.[0]; if (file) { if (file.size > 200 * 1024) { setMessage('Signature image must be smaller than 200 KB.'); return; } if (!['image/png','image/jpeg','image/webp'].includes(file.type)) { setMessage('Choose a PNG, JPEG, or WebP image.'); return; } const reader = new FileReader(); reader.onload = () => setGroup('signature','imageDataUrl',String(reader.result)); reader.readAsDataURL(file); } }} /></label>
          <label>Seal image (PNG/JPEG/WebP; max 200 KB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { const file = e.target.files?.[0]; if (file) { if (file.size > 200 * 1024) { setMessage('Seal image must be smaller than 200 KB.'); return; } if (!['image/png','image/jpeg','image/webp'].includes(file.type)) { setMessage('Choose a PNG, JPEG, or WebP image.'); return; } const reader = new FileReader(); reader.onload = () => setGroup('signature','sealDataUrl',String(reader.result)); reader.readAsDataURL(file); } }} /></label>
        </fieldset>

        <fieldset disabled={!templatesEdit} className={styles.brandFieldset}><legend>Document overrides</legend>
          <label>Invoice / bill heading<input maxLength={100} value={brand.documentOverrides.invoiceTitle} onChange={(e) => setGroup('documentOverrides', 'invoiceTitle', e.target.value)} /></label>
          <label>Paysheet heading<input maxLength={100} value={brand.documentOverrides.paysheetTitle} onChange={(e) => setGroup('documentOverrides', 'paysheetTitle', e.target.value)} /></label>
          <label>Receipt footer<input maxLength={200} value={brand.documentOverrides.receiptFooter} onChange={(e) => setGroup('documentOverrides', 'receiptFooter', e.target.value)} /></label>
        </fieldset>
        <div className={styles.brandSaveRow}>{(settingsEdit || templatesEdit) && <button className={styles.primary} disabled={saving}>{saving ? 'Saving…' : 'Save brand settings'}</button>}{message && <span role={message === 'Brand settings saved.' ? 'status' : 'alert'}>{message}</span>}</div>
      </div>

      <aside className={styles.brandLivePreview} aria-label="Live brand preview">
        <div className={styles.previewTitle}><div><span className={styles.overviewEyebrow}>LIVE PREVIEW</span><h3>Before you save</h3></div><span className={styles.previewState}>Unsaved edits shown</span></div>
        <nav className={styles.previewTabs} aria-label="Preview type">{PREVIEW_TABS.map(([key, label]) => <button type="button" key={key} className={preview === key ? styles.previewTabActive : styles.previewTab} onClick={() => setPreview(key)}>{label}</button>)}</nav>
        {preview === 'ui' && <div className={styles.chromePreview} style={liveStyle}>
          <aside><BrandPreview brand={brand} title={title} /><button type="button">Overview</button><span>Inventory</span><span>Customers</span></aside>
          <div className={styles.chromeContent}><header><span>{title}</span><button type="button">New Sale</button></header><p>{brand.tagline || 'Tenant workspace preview'}</p><article><strong>Today&apos;s sales</strong><b>Rs 124,500</b></article></div>
        </div>}
        {preview !== 'ui' && <DocumentPreview type={preview} brand={brand} title={title} sms={sms} style={liveStyle} />}
      </aside>
    </form>
  </section>;
}

function BrandPreview({ brand, title }) {
  return <div className={styles.previewLogo}>{brand.logoDataUrl ? <Image src={brand.logoDataUrl} width={24} height={24} unoptimized alt="" /> : <span className={styles.previewMark}>{title.slice(0, 1).toUpperCase()}</span>}<strong>{title}</strong></div>;
}

function DocumentPreview({ type, brand, title, sms, style }) {
  if (type === 'sms') return <article className={styles.smsPreview} style={style}><span>Sample notification</span><p>{sms}</p><small>Brand context: {title}</small></article>;
  const receipt = type === 'receipt'; const hr = type === 'hr'; const paysheet = type === 'paysheet';
  const heading = receipt ? 'POS Receipt' : hr ? 'Employment Letter' : paysheet ? (brand.documentOverrides.paysheetTitle || 'Paysheet') : (brand.documentOverrides.invoiceTitle || 'Invoice / Bill');
  return <article className={`${styles.paperPreview} ${receipt ? styles.receiptPaper : ''}`} style={style}>
    <header><BrandPreview brand={brand} title={title} /><div>{brand.letterhead.address && <span>{brand.letterhead.address}</span>}{brand.letterhead.phone && <span>{brand.letterhead.phone}</span>}{brand.letterhead.email && <span>{brand.letterhead.email}</span>}</div></header>
    <h3>{heading}</h3><p className={styles.paperTagline}>{brand.tagline}</p>
    {hr ? <p>This letter confirms employment with {title}. The terms and conditions are set out below.</p> : paysheet ? <><div className={styles.paperRow}><span>Basic salary</span><strong>Rs 85,000</strong></div><div className={styles.paperRow}><span>Allowances</span><strong>Rs 5,000</strong></div><div className={styles.paperRow}><span>Net pay</span><strong>Rs 90,000</strong></div></> : <><div className={styles.paperRow}><span>{receipt ? 'Sample item' : 'Product / service'}</span><strong>Rs 12,500</strong></div><div className={styles.paperRow}><span>Total</span><strong>Rs 12,500</strong></div></>}
    {(brand.signature.name || brand.signature.imageDataUrl || brand.signature.sealDataUrl) && <div className={styles.signoff}>{brand.signature.imageDataUrl && <Image src={brand.signature.imageDataUrl} width={52} height={42} unoptimized alt="Signature" />}{brand.signature.sealDataUrl && <Image src={brand.signature.sealDataUrl} width={52} height={42} unoptimized alt="Seal" />}<span>{brand.signature.name}</span></div>}
    <footer>{(receipt && brand.documentOverrides.receiptFooter) || brand.footerText || 'Thank you for your business.'}</footer>
  </article>;
}
