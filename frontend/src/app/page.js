'use client';

import { useEffect, useState } from 'react';
import { authFetch, checkHealth, clearSession, getAuthProfile, hasSession, loginUser, logoutUser, registerUser, saveSession } from '../lib/api';
import styles from './page.module.css';
import BrandSettings from './BrandSettings';

// Sidebar menu (SRS 4.1 / Figure 10.6)
const NAV = [
  { items: ['Dashboard', 'New Sale', 'Sales', 'Inventory', 'Purchases', 'Repairs', 'Customers'] },
  { label: 'Manage', items: ['Finance', 'Staff', 'Branches', 'Reports', 'Settings'] },
];
// Phone bottom tab bar (SRS 10.1 responsive): label -> page
const TABS = [['Home', 'Dashboard'], ['Sale', 'New Sale'], ['Stock', 'Inventory'], ['Repairs', 'Repairs']];

const titleCase = (name = '') => name.replace(/\b\w/g, (c) => c.toUpperCase());
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};
const today = () =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date()).toUpperCase();

export default function Home() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (hasSession() ? getAuthProfile() : Promise.resolve({ data: null }))
      .then(({ data }) => setUser(data))
      .catch(clearSession)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <main className={styles.loading}>
        <span className={styles.spinner} />
        Loading your shop
      </main>
    );
  }

  if (!user) return <Login onLogin={setUser} />;

  return (
    <Dashboard
      user={user}
      onLogout={() => {
        logoutUser().catch(() => {});
        setUser(null);
      }}
    />
  );
}

function Login({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', shopName: '', email: '', phone: '', password: '', remember: true });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isLogin = mode === 'login';
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = isLogin ? await loginUser(form) : await registerUser(form);
      saveSession(res, isLogin ? form.remember : true);
      onLogin(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = () => {
    setMode(isLogin ? 'register' : 'login');
    setError('');
  };

  return (
    <main className={styles.authShell}>
      <section className={styles.authHero}>
        <span className={styles.badgeDark}>Mobile shop POS</span>
        <div>
          <h1>Run billing, IMEI stock and repairs from one dashboard.</h1>
          <p>Works on desktop, tablet and mobile. No IT setup needed.</p>
        </div>
        <div className={styles.glassRow}>
          <div className={styles.glass}>
            <span className={styles.labelDark}>Today&apos;s sales</span>
            <strong>Rs 1,245,000</strong>
          </div>
          <div className={styles.glass}>
            <span className={styles.labelDark}>Repairs ready</span>
            <strong>3</strong>
          </div>
        </div>
      </section>

      <section className={styles.authPanel}>
        <form className={styles.authForm} onSubmit={submit}>
          <Brand />
          <div>
            <h2>{isLogin ? 'Welcome back' : 'Create your Cellivo account'}</h2>
            <p className={styles.caption}>
              {isLogin ? 'Log in to your shop account' : 'No credit card required Â· Cancel anytime'}
            </p>
          </div>

          {error && <div className={styles.error} role="alert">{error}</div>}

          {!isLogin && (
            <>
              <label>
                Full name
                <input value={form.name} onChange={set('name')} placeholder="Nimal Perera" required />
              </label>
              <label>
                Shop name
                <input value={form.shopName} onChange={set('shopName')} placeholder="Nimal Mobile" required />
              </label>
              <label>
                Mobile number
                <input type="tel" value={form.phone} onChange={set('phone')} placeholder="+94 77 123 4567" />
              </label>
            </>
          )}
          <label>
            Email
            <input type="email" value={form.email} onChange={set('email')} placeholder="you@shop.com" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={set('password')}
              {...(!isLogin && { minLength: 8, pattern: '(?=.*[A-Za-z])(?=.*[0-9]).{8,}', title: 'At least 8 characters, with a letter and a number' })}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              required
            />
            {!isLogin && <span className={styles.caption}>At least 8 characters, with a letter and a number.</span>}
          </label>

          {isLogin && (
            <label className={styles.checkbox}>
              <input type="checkbox" checked={form.remember} onChange={set('remember')} />
              Remember this device
            </label>
          )}

          <button className={styles.primary} disabled={submitting}>
            {submitting ? 'Please waitâ€¦' : isLogin ? 'Log in' : 'Create account'}
          </button>

          <p className={styles.switch}>
            {isLogin ? 'New to Cellivo? ' : 'Already have an account? '}
            <button type="button" onClick={switchMode}>
              {isLogin ? 'Start free trial' : 'Log in'}
            </button>
          </p>
        </form>
      </section>
    </main>
  );
}

function Brand() {
  return <span className={styles.logo} aria-label="Mobixa"><span className={styles.brandMark}>M</span><span>mobixa</span></span>;
}

function Dashboard({ user, onLogout }) {
  const [page, setPage] = useState('Overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [dbOnline, setDbOnline] = useState(null);
  const [period, setPeriod] = useState('today');
  const [customRange, setCustomRange] = useState({ start: '', end: '' });
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [customerCount, setCustomerCount] = useState(null);
  const [customerUnavailable, setCustomerUnavailable] = useState(false);
  const firstName = titleCase(user.name.split(' ')[0]);
  const range = getRange(period, customRange);
  const customRangeValid = period !== 'custom' || Boolean(customRange.start && customRange.end && customRange.start <= customRange.end);

  useEffect(() => {
    checkHealth().then((h) => setDbOnline(h.database?.readyState === 1)).catch(() => setDbOnline(false));
  }, []);

  useEffect(() => {
    let active = true;
    if (!customRangeValid) {
      return () => { active = false; };
    }
    const query = new URLSearchParams({ startDate: range.start, endDate: range.end });
    authFetch(`/dashboard/summary?${query}`)
      .then((result) => { if (active) setSummary(result.data ?? result); })
      .catch(() => { if (active) setSummary(null); })
      .finally(() => { if (active) setSummaryLoading(false); });
    return () => { active = false; };
  }, [period, customRange.start, customRange.end, range.start, range.end, customRangeValid]);

  useEffect(() => {
    let active = true;
    if (!customRangeValid) return () => { active = false; };
    const query = new URLSearchParams({ startDate: range.start, endDate: range.end });
    authFetch(`/customers?${query}`).then((result) => { if (active) setCustomerCount(result.count ?? result.data?.length ?? 0); })
      .catch(() => { if (active) setCustomerUnavailable(true); });
    return () => { active = false; };
  }, [range.start, range.end, customRangeValid]);

  const go = (target) => { setPage(target); setMenuOpen(false); };
  const isOverview = page === 'Overview' || page === 'Dashboard';
  return <div className={styles.app}>
    <aside className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ''}`}>
      <Brand />
      <nav aria-label="Main">{NAV.map((group, i) => <div key={i} className={styles.navGroup}>
        {group.label && <span className={styles.navLabel}>{group.label}</span>}
        {group.items.map((item) => {
          const target = item === 'Dashboard' ? 'Overview' : item;
          return <button key={item} className={target === page ? styles.navActive : styles.navItem}
            aria-current={target === page ? 'page' : undefined} onClick={() => go(target)}>{target}</button>;
        })}
      </div>)}</nav>
      <div className={styles.sidebarFoot}><span className={styles.status}><span className={dbOnline ? styles.dotOk : styles.dotBad} />
        {dbOnline === null ? 'Checking…' : dbOnline ? 'All systems normal' : 'Server unavailable'}</span>
        <button className={styles.secondary} onClick={onLogout}>Log out</button></div>
    </aside>
    <main className={styles.main}>
      <header className={styles.topbar}><div><p className={styles.context}>{user.shopName || 'My shop'} · Main Branch</p><h1 className={styles.pageTitle}>{page}</h1></div>
        <div className={styles.topActions}><span className={styles.pill}>Main Branch</span><span className={styles.avatar} title={`${titleCase(user.name)} · ${user.role?.name ?? ''}`}>{firstName[0]}</span>
          <a className={styles.pill} href="https://support.cellivo.com" target="_blank" rel="noreferrer">Support</a></div></header>
      {isOverview ? <>
        <section className={styles.overviewIntro}><div><span className={styles.overviewEyebrow}>{today()}</span><h2>{greeting()}, {firstName}</h2><p>Your shop at a glance.</p></div>
          <div className={styles.periodControl}><label htmlFor="overview-period">Date range</label><select id="overview-period" value={period} onChange={(e) => { setSummary(null); setCustomerCount(null); setCustomerUnavailable(false); setSummaryLoading(e.target.value !== 'custom'); setPeriod(e.target.value); }}>
            <option value="today">Today</option><option value="month">1 Month</option><option value="threeMonths">3 Months</option><option value="all">All Time</option><option value="custom">Custom range</option>
          </select></div></section>
        {period === 'custom' && <div className={styles.dateFields}><label>Start date<input type="date" value={customRange.start} onChange={(e) => { const next = { ...customRange, start: e.target.value }; const valid = Boolean(next.start && next.end && next.start <= next.end); setSummary(null); setCustomerCount(null); setCustomerUnavailable(false); setSummaryLoading(valid); setCustomRange(next); }} /></label>
          <label>End date<input type="date" value={customRange.end} onChange={(e) => { const next = { ...customRange, end: e.target.value }; const valid = Boolean(next.start && next.end && next.start <= next.end); setSummary(null); setCustomerCount(null); setCustomerUnavailable(false); setSummaryLoading(valid); setCustomRange(next); }} /></label>
          {customRange.start && customRange.end && customRange.start > customRange.end && <span role="alert">Start date must be before end date.</span>}</div>}
        <section className={styles.stats}>
          <Kpi label="Revenue / Today’s Sales" value={summaryLoading ? '…' : money(summary?.revenue)} helper="Sales in selected period" target="Sales" go={go} />
          <Kpi label="Orders" value={summaryLoading ? '…' : count(summary?.orders)} helper="Orders in selected period" target="Sales" go={go} />
          <Kpi label="Pending Payments" value={summaryLoading ? '…' : money(summary?.pendingPayments)} helper="Outstanding balance" target="Finance" go={go} />
          <Kpi label="Listed Products" value={summaryLoading ? '…' : count(summary?.listedProducts)} helper="Active catalog products" target="Inventory" go={go} />
          <Kpi label="Low Stock" value={summaryLoading ? '…' : count(summary?.lowStock)} helper="Items at or below reorder level" target="Inventory" go={go} />
          <Kpi label="Customer Base" value={!customRangeValid || customerUnavailable ? '—' : customerCount === null ? '…' : customerCount.toLocaleString()} helper="Active customers" target="Customers" go={go} />
        </section>
        <section className={styles.aiSection}><div className={styles.aiHeading}><div><span className={styles.aiEyebrow}>BUSINESS INSIGHTS</span><h2>AI Suggestions</h2></div>
          <span className={styles.fixedPeriod}>Uses fixed M-2 / M-1 / Current months</span></div>
          {summaryLoading ? <p className={styles.empty}>Loading monthly business history…</p> : <Suggestions months={summary?.monthlyHistory} />}</section>
      </> : page === 'Settings' ? <BrandSettings user={user} /> : <article className={styles.card}><h3>{page}</h3><p className={styles.empty}>This module is not built yet.</p></article>}
    </main>
    <nav className={styles.tabbar} aria-label="Quick">{TABS.map(([label, target]) => <button key={label} className={page === target ? styles.tabActive : ''} onClick={() => go(target === 'Dashboard' ? 'Overview' : target)}>{target === 'Dashboard' ? 'Home' : label}</button>)}
      <button className={menuOpen ? styles.tabActive : ''} onClick={() => setMenuOpen(!menuOpen)}>More</button></nav>
  </div>;
}

function Kpi({ label, value, helper, target, go }) {
  return <button className={styles.kpiCard} onClick={() => go(target)} aria-label={`${label}: ${value}. Open ${target}`}>
    <span className={styles.label}>{label}</span><strong className={styles.statValue}>{value}</strong><span className={styles.caption}>{helper}</span>
    <span className={styles.viewAll}>View all <span aria-hidden="true">?</span></span></button>;
}

function Suggestions({ months }) {
  if (!Array.isArray(months) || months.length < 3 || months.slice(-3).some((m) => !Number.isFinite(Number(m.revenue)))) {
    return <p className={styles.empty}>Monthly sales history is not available yet. Suggestions will appear after the dashboard API provides revenue for M-2, M-1, and the current month.</p>;
  }
  const [older, previous, current] = months.slice(-3);
  const delta = (a, b) => a === 0 ? null : ((b - a) / a) * 100;
  const revChange = delta(Number(previous.revenue), Number(current.revenue));
  const priorChange = delta(Number(older.revenue), Number(previous.revenue));
  const recs = [];
  if (revChange !== null && revChange < 0) recs.push(`Revenue is down ${Math.abs(revChange).toFixed(1)}% this month. Review recent sales and follow up with customers who have outstanding balances.`);
  if (revChange !== null && revChange > 0) recs.push(`Revenue is up ${revChange.toFixed(1)}% this month. Keep the momentum by restocking your strongest sellers.`);
  if (Number(current.orders ?? 0) < Number(previous.orders ?? 0)) recs.push('Order volume is below last month. Reach out to repeat customers with a timely offer.');
  if (priorChange !== null && revChange !== null && priorChange > 0 && revChange < 0) recs.push('Growth has slowed after last month’s increase. Compare this month’s product mix and conversion with M-1.');
  if (!recs.length) recs.push('Sales are steady across the three month comparison. Review product availability and customer follow-ups to find the next growth opportunity.');
  return <div className={styles.suggestionList}>{recs.map((rec, i) => <article className={styles.suggestion} key={i}><span>{String(i + 1).padStart(2, '0')}</span><p>{rec}</p></article>)}</div>;
}

function count(value) { return value !== null && value !== undefined && Number.isFinite(Number(value)) ? Number(value).toLocaleString() : '—'; }
function money(value) { return value !== null && value !== undefined && Number.isFinite(Number(value)) ? `Rs ${Number(value).toLocaleString()}` : '—'; }
function getRange(period, custom) {
  const end = new Date(); end.setHours(23, 59, 59, 999);
  const start = new Date(end); start.setHours(0, 0, 0, 0);
  if (period === 'month') start.setMonth(start.getMonth() - 1);
  if (period === 'threeMonths') start.setMonth(start.getMonth() - 3);
  if (period === 'all') start.setFullYear(2000, 0, 1);
  if (period === 'custom') return { start: custom.start, end: custom.end };
  const dateOnly = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return { start: dateOnly(start), end: dateOnly(end) };
}
