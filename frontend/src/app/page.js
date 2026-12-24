'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { authFetch, checkHealth, clearSession, getAuthProfile, hasSession, loginUser, logoutUser, registerUser, saveSession } from '../lib/api';
import styles from './page.module.css';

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

function Brand({ name = 'Mobixa', logoSrc = null, compact = false }) {
  const logoClass = compact ? `${styles.logo} ${styles.logoCompact}` : styles.logo;
  const size = compact ? 24 : 29;
  return <span className={logoClass} aria-label={name}>
    {logoSrc ? <Image src={logoSrc} width={size} height={size} alt="" /> : <span className={styles.brandMark}>{name.slice(0, 1).toUpperCase()}</span>}
    <span>{name}</span>
  </span>;
}

function Dashboard({ user, onLogout }) {
  const [page, setPage] = useState('Overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [dbOnline, setDbOnline] = useState(null);
  const [period, setPeriod] = useState('today');
  const [customRange, setCustomRange] = useState({ start: '', end: '' });
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(false);
  const firstName = titleCase(user.name.split(' ')[0]);
  const range = getRange(period, customRange);
  const customRangeValid = period !== 'custom' || Boolean(customRange.start && customRange.end && customRange.start <= customRange.end);
  const displayLoading = customRangeValid && summaryLoading;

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
      .catch(() => { if (active) { setSummary(null); setSummaryError(true); } })
      .finally(() => { if (active) setSummaryLoading(false); });
    return () => { active = false; };
  }, [period, customRange.start, customRange.end, range.start, range.end, customRangeValid]);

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
      <header className={styles.topbar}><div className={styles.topbarBrand}><Brand compact /><p className={styles.context}>{user.shopName || 'My shop'} · Main Branch</p><h1 className={styles.pageTitle}>{page}</h1></div>
        <div className={styles.topActions}><span className={styles.pill}>Main Branch</span><span className={styles.avatar} title={`${titleCase(user.name)} · ${user.role?.name ?? ''}`}>{firstName[0]}</span>
          <a className={styles.pill} href="https://support.cellivo.com" target="_blank" rel="noreferrer">Support</a></div></header>
      {isOverview ? <>
        <section className={styles.overviewIntro}><div><span className={styles.overviewEyebrow}>{today()}</span><h2>{greeting()}, {firstName}</h2><p>Your shop at a glance.</p></div>
          <div className={styles.periodControl}><label htmlFor="overview-period">Date range</label><select id="overview-period" value={period} onChange={(e) => { const nextPeriod = e.target.value; setSummary(null); setSummaryError(false); setSummaryLoading(nextPeriod !== 'custom' || Boolean(customRange.start && customRange.end && customRange.start <= customRange.end)); setPeriod(nextPeriod); }}>
            <option value="today">Today</option><option value="month">1 Month</option><option value="threeMonths">3 Months</option><option value="all">All Time</option><option value="custom">Custom range</option>
          </select></div></section>
        {period === 'custom' && <div className={styles.dateFields}><label>Start date<input type="date" value={customRange.start} onChange={(e) => { const next = { ...customRange, start: e.target.value }; setSummary(null); setSummaryError(false); setSummaryLoading(Boolean(next.start && next.end && next.start <= next.end)); setCustomRange(next); }} /></label>
          <label>End date<input type="date" value={customRange.end} onChange={(e) => { const next = { ...customRange, end: e.target.value }; setSummary(null); setSummaryError(false); setSummaryLoading(Boolean(next.start && next.end && next.start <= next.end)); setCustomRange(next); }} /></label>
          {(!customRange.start || !customRange.end) && <span role="status">Choose both a start date and an end date.</span>}
          {customRange.start && customRange.end && customRange.start > customRange.end && <span role="alert">Start date must be before end date.</span>}</div>}
        {summaryError && <p className={styles.summaryError} role="alert">Overview data could not be loaded. Change the period and try again.</p>}
        <section className={styles.stats}>
          <Kpi label="Revenue / Today’s Sales" value={displayLoading ? '…' : money(summary?.revenue)} helper={metricHelper(summary, 'revenue', 'Sales in selected period')} target="Sales" go={go} />
          <Kpi label="Orders" value={displayLoading ? '…' : count(summary?.orders)} helper={metricHelper(summary, 'orders', 'Orders in selected period')} target="Sales" go={go} />
          <Kpi label="Pending Payments" value={displayLoading ? '…' : money(summary?.pendingPayments)} helper={metricHelper(summary, 'pendingPayments', 'Outstanding balance')} target="Finance" go={go} />
          <Kpi label="Listed Products" value={displayLoading ? '…' : count(summary?.listedProducts)} helper={metricHelper(summary, 'listedProducts', 'Active catalog products')} target="Inventory" go={go} />
          <Kpi label="Low Stock" value={displayLoading ? '…' : count(summary?.lowStock)} helper={metricHelper(summary, 'lowStock', 'Items at or below reorder level')} target="Inventory" go={go} />
          <Kpi label="Customer Base" value={displayLoading ? '…' : count(summary?.customerBase)} helper={metricHelper(summary, 'customerBase', 'Customers created in selected period')} target="Customers" go={go} />
        </section>
        <section className={styles.aiSection}><div className={styles.aiHeading}><div><span className={styles.aiEyebrow}>BUSINESS INSIGHTS</span><h2>AI Suggestions</h2></div>
          <span className={styles.fixedPeriod}>Fixed M-2 / M-1 / current month-to-date</span></div>
          {displayLoading ? <p className={styles.empty}>Loading monthly business history…</p> : <Suggestions months={summary?.monthlyHistory} />}</section>
      </> : <article className={styles.card}><h3>{page}</h3><p className={styles.empty}>This module is not built yet.</p></article>}
    </main>
    <nav className={styles.tabbar} aria-label="Quick">{TABS.map(([label, target]) => { const destination = target === 'Dashboard' ? 'Overview' : target; return <button key={label} className={page === destination ? styles.tabActive : ''} onClick={() => go(destination)}>{target === 'Dashboard' ? 'Home' : label}</button>; })}
      <button className={menuOpen ? styles.tabActive : ''} onClick={() => setMenuOpen(!menuOpen)}>More</button></nav>
  </div>;
}

function Kpi({ label, value, helper, target, go }) {
  return <button className={styles.kpiCard} onClick={() => go(target)} aria-label={`${label}: ${value}. Open ${target}`}>
    <span className={styles.label}>{label}</span><strong className={styles.statValue}>{value}</strong><span className={styles.caption}>{helper}</span>
    <span className={styles.viewAll}>View all <span aria-hidden="true">→</span></span></button>;
}

function metricHelper(summary, key, fallback) {
  return summary?.unavailableMetrics?.includes(key) ? 'Data source not available yet' : fallback;
}

function Suggestions({ months }) {
  if (!Array.isArray(months) || months.length < 3) {
    return <p className={styles.empty}>Monthly history is not available yet. Suggestions will appear after at least three monthly periods have data.</p>;
  }
  const [older, previous, current] = months.slice(-3);
  const validMetric = (value) => value !== null && value !== undefined && Number.isFinite(Number(value));
  const hasRevenue = months.slice(-3).every((m) => validMetric(m?.revenue));
  const hasCustomers = months.slice(-3).every((m) => validMetric(m?.customerAcquisitions));
  const hasOrders = months.slice(-3).every((m) => validMetric(m?.orders));
  if (!hasRevenue && !hasCustomers) {
    return <p className={styles.empty}>Monthly history is not available yet. Suggestions will appear when sales or customer history is available for M-2, M-1, and the current month.</p>;
  }
  const delta = (a, b) => a === 0 ? null : ((b - a) / a) * 100;
  const recs = [];
  if (hasRevenue) {
    const revChange = delta(Number(previous.revenue), Number(current.revenue));
    const priorChange = delta(Number(older.revenue), Number(previous.revenue));
    if (revChange !== null && revChange < 0) recs.push(`Revenue is down ${Math.abs(revChange).toFixed(1)}% this month. Review recent sales and follow up with customers who have outstanding balances.`);
    if (revChange !== null && revChange > 0) recs.push(`Revenue is up ${revChange.toFixed(1)}% this month. Keep the momentum by restocking your strongest sellers.`);
    if (priorChange !== null && revChange !== null && priorChange > 0 && revChange < 0) recs.push('Growth has slowed after last month’s increase. Compare this month’s product mix and conversion with M-1.');
  }
  if (hasCustomers) {
    const priorCustomers = Number(previous.customerAcquisitions);
    const currentCustomers = Number(current.customerAcquisitions);
    const customerChange = delta(priorCustomers, currentCustomers);
    if (priorCustomers === 0 && currentCustomers > 0) recs.push(`You added ${currentCustomers} new customer${currentCustomers === 1 ? '' : 's'} this month after none last month. Invite them back with a service reminder or loyalty offer.`);
    else if (customerChange !== null && customerChange < 0) recs.push(`New customer additions are down ${Math.abs(customerChange).toFixed(1)}% this month. Follow up with recent buyers and ask satisfied customers for referrals.`);
    else if (customerChange !== null && customerChange > 0) recs.push(`New customer additions are up ${customerChange.toFixed(1)}% this month. Keep response times short so new buyers return.`);
  }
  if (hasOrders && Number(current.orders) < Number(previous.orders)) recs.push('Order volume is below last month. Reach out to repeat customers with a timely offer.');
  if (!recs.length) recs.push('Business activity is steady across the three month comparison. Review product availability and customer follow-ups to find the next growth opportunity.');
  return <div className={styles.suggestionList}>{recs.map((rec, i) => <article className={styles.suggestion} key={i}><span>{String(i + 1).padStart(2, '0')}</span><p>{rec}</p></article>)}</div>;
}

function count(value) { return value !== null && value !== undefined && Number.isFinite(Number(value)) ? Number(value).toLocaleString() : '—'; }
function money(value) { return value !== null && value !== undefined && Number.isFinite(Number(value)) ? `Rs ${Number(value).toLocaleString()}` : '—'; }
function getRange(period, custom) {
  const end = new Date(); end.setHours(23, 59, 59, 999);
  const start = new Date(end); start.setHours(0, 0, 0, 0);
  if (period === 'custom') return { start: custom.start, end: custom.end };
  if (period === 'month') subtractMonths(start, 1);
  if (period === 'threeMonths') subtractMonths(start, 3);
  if (period === 'all') return { start: '1970-01-01', end: formatDate(end) };
  return { start: formatDate(start), end: formatDate(end) };
}

function subtractMonths(date, months) {
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() - months);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
}

function formatDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
