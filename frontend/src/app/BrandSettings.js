'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { authFetch } from '../lib/api';
import styles from './page.module.css';

const templates = [['invoice', 'Invoice / Bill'], ['paysheet', 'Paysheet'], ['receipt', 'POS Receipt']];
const previewContent = {
  invoice: { detail: 'Service / item', value: 'LKR 12,500.00', second: 'Subtotal', total: 'Total due' },
  paysheet: { detail: 'Basic salary', value: 'LKR 85,000.00', second: 'Allowances', total: 'Net pay' },
  receipt: { detail: 'Sample item × 1', value: 'LKR 12,500.00', second: 'Payment', total: 'Total paid' },
};
export default function BrandSettings({ user }) {
  const brandEdit = user.role?.key === 'owner' || user.permissions?.grid?.settings?.edit === true;
  const templateEdit = user.role?.key === 'owner' || user.permissions?.grid?.templates?.edit === true;
  const [data, setData] = useState(null); const [tab, setTab] = useState('brand'); const [kind, setKind] = useState('invoice'); const [status, setStatus] = useState('Loading…'); const [saving, setSaving] = useState(false);
  useEffect(() => { let active = true; authFetch('/settings/brand').then((r) => { if (active) { setData(r.data); setStatus(''); } }).catch((e) => active && setStatus(e.message)); return () => { active = false; }; }, []);
  const change = (key, val) => setData((d) => ({ ...d, [key]: val }));
  const save = async () => { setSaving(true); try { const r = await authFetch('/settings/brand', { method: 'PUT', body: JSON.stringify({ shopName: data.shopName, logoUrl: data.logoUrl, socialNotes: data.socialNotes }) }); setData((d) => ({ ...d, ...r.data })); setStatus('Brand settings saved.'); } catch (e) { setStatus(e.message); } finally { setSaving(false); } };
  const saveTemplate = async () => { setSaving(true); try { const r = await authFetch(`/settings/brand/templates/${kind}`, { method: 'PUT', body: JSON.stringify(data.templates[kind]) }); change('templates', { ...data.templates, [kind]: r.data }); setStatus('Template saved.'); } catch (e) { setStatus(e.message); } finally { setSaving(false); } };
  if (!data) return <article className={styles.card}><p className={styles.empty}>{status}</p></article>;
  const tabs = [['brand','Brand'], ['templates','Templates'], ...(data.loyaltyEnabled ? [['loyalty','Loyalty']] : []), ['advanced','Advanced']];
  return <section className={styles.settingsShell}>
    <nav className={styles.settingsTabs} aria-label="Settings tabs">{tabs.map(([k,v]) => <button key={k} aria-current={tab === k ? 'page' : undefined} className={tab === k ? styles.settingsTabActive : styles.settingsTab} onClick={() => setTab(k)}>{v}</button>)}</nav>
    {tab === 'brand' && <>
      <h2 className={styles.settingsTitle}>Shop branding</h2><div className={styles.settingsForm}>
        <label>Shop name<input disabled={!brandEdit} value={data.shopName || ''} onChange={(e) => change('shopName', e.target.value)} /></label>
        <label>Logo image URL<input disabled={!brandEdit} value={data.logoUrl || ''} placeholder="https://…" onChange={(e) => change('logoUrl', e.target.value)} /></label>
        <label>Footer text<input readOnly value="System controlled footer" aria-describedby="footer-lock-note" /></label><p id="footer-lock-note" className={styles.settingsHint}>Read only. Tenant users cannot change or override system footer text.</p>
      </div>
      <h2 className={styles.settingsTitle}>Social media</h2><p className={styles.settingsHint}>Saved for internal reference only; never rendered as public links.</p>
      <div className={styles.settingsForm}>{['facebook','instagram','tiktok','other'].map((key) => <label key={key}>{key[0].toUpperCase()+key.slice(1)}<input type="text" disabled={!brandEdit} value={data.socialNotes?.[key] || ''} placeholder="Internal note" onChange={(e) => change('socialNotes', { ...data.socialNotes, [key]: e.target.value })} /></label>)}</div>
      {brandEdit && <button className={styles.primary} disabled={saving} onClick={save}>Save branding</button>}
    </>}
    {tab === 'templates' && <><h2 className={styles.settingsTitle}>Document templates</h2><p className={styles.settingsHint}>Live preview updates while editing.</p>
      <label className={styles.templatePicker}>Template<select value={kind} onChange={(e) => setKind(e.target.value)}>{templates.map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <div className={styles.templateLayout}><div className={styles.settingsForm}>{['title','subtitle','footerNote'].map((field) => <label key={field}>{field}<input disabled={!templateEdit} value={data.templates?.[kind]?.[field] || ''} onChange={(e) => change('templates', { ...data.templates, [kind]: { ...data.templates[kind], [field]: e.target.value } })} /></label>)}
        {templateEdit && <button className={styles.primary} disabled={saving} onClick={saveTemplate}>Save template</button>}</div>
        <article className={`${styles.documentPreview} ${kind === 'receipt' ? styles.receiptPreview : ''}`} aria-label={`${templates.find(([k]) => k === kind)[1]} live preview`}>
          <div className={styles.previewBrand}>{data.logoUrl && <Image src={data.logoUrl} alt="" width={52} height={40} unoptimized />}<strong>{data.shopName}</strong></div>
          <h3>{data.templates?.[kind]?.title || templates.find(([k]) => k === kind)[1]}</h3>
          <p className={styles.previewSubtitle}>{data.templates?.[kind]?.subtitle || 'Document details and transaction information'}</p>
          {kind === 'paysheet' && <p>Employee: Sample employee <span>Period: This month</span></p>}
          {kind === 'invoice' && <p>Bill to: Sample customer <span>Invoice: INV-001</span></p>}
          {kind === 'receipt' && <p>Receipt: POS-001 <span>Paid</span></p>}
          <hr /><p><b>{previewContent[kind].detail}</b><span>{previewContent[kind].value}</span></p>
          <p>{previewContent[kind].second}<span>{kind === 'paysheet' ? 'LKR 5,000.00' : kind === 'receipt' ? 'Cash' : 'LKR 12,500.00'}</span></p>
          <hr /><p><b>{previewContent[kind].total}</b><b>{kind === 'paysheet' ? 'LKR 90,000.00' : 'LKR 12,500.00'}</b></p>
          <small>{data.templates?.[kind]?.footerNote || 'Thank you'}</small>
        </article></div>
    </>}
    {tab === 'loyalty' && <div className={styles.settingsHeading}><h2>Loyalty</h2><p>{data.loyaltyEnabled ? 'Enabled by tenant entitlement.' : 'Not included in this tenant entitlement.'}</p><b>{data.loyaltyEnabled ? 'Enabled' : 'Not included'}</b></div>}
    {tab === 'advanced' && <div className={styles.settingsHeading}><h2>Subscription</h2><p>Plan: {typeof data.plan === 'string' ? data.plan : data.plan?.name || 'Managed by subscription workspace'}<br />Loyalty add-on: {data.loyaltyEnabled ? 'included' : 'not included'}</p></div>}
    {status && <p className={styles.settingsStatus} role="status">{status}</p>}
  </section>;
}
