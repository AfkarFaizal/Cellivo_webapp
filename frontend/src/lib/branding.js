const DEFAULT_PRIMARY = '#445ee4';
const DEFAULT_SECONDARY = '#3454d1';

export const DEFAULT_BRAND_SETTINGS = Object.freeze({
  brandName: '', tagline: '', logoDataUrl: '', footerText: '',
  colors: Object.freeze({ primary: DEFAULT_PRIMARY, secondary: DEFAULT_SECONDARY }),
  fontFamily: 'system',
  letterhead: Object.freeze({ address: '', phone: '', email: '' }),
  signature: Object.freeze({ name: '', imageDataUrl: '', sealDataUrl: '' }),
  documentOverrides: Object.freeze({ invoiceTitle: '', receiptFooter: '', paysheetTitle: '' }),
});

export function normalizeBrandSettings(brand = {}) {
  return {
    ...DEFAULT_BRAND_SETTINGS,
    ...brand,
    colors: { ...DEFAULT_BRAND_SETTINGS.colors, ...(brand.colors ?? {}) },
    letterhead: { ...DEFAULT_BRAND_SETTINGS.letterhead, ...(brand.letterhead ?? {}) },
    signature: { ...DEFAULT_BRAND_SETTINGS.signature, ...(brand.signature ?? {}) },
    documentOverrides: { ...DEFAULT_BRAND_SETTINGS.documentOverrides, ...(brand.documentOverrides ?? {}) },
  };
}

export function validHex(value, fallback) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
}

function rgb(hex) {
  const value = hex.slice(1);
  return [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16));
}
function hexOf([r, g, b]) { return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`; }
function mix(a, b, amount) { return a.map((v, i) => v * (1 - amount) + b[i] * amount); }
function luminance(hex) {
  const channels = rgb(hex).map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
function readableText(background) {
  return contrast(background, '#ffffff') >= 4.5 ? '#ffffff' : '#111827';
}
function readableAccent(accent, background) {
  return contrast(accent, background) >= 4.5 ? accent : readableText(background);
}
function tint(color) { return hexOf(mix(rgb(color), [255, 255, 255], 0.9)); }
function hover(color) { return hexOf(mix(rgb(color), [0, 0, 0], 0.14)); }
function accessibleFocus(color) {
  let candidate = color;
  for (let amount = 0.12; amount <= 0.72 && contrast(candidate, '#ffffff') < 3; amount += 0.12) candidate = hexOf(mix(rgb(color), [0, 0, 0], amount));
  return contrast(candidate, '#ffffff') >= 3 ? candidate : '#111827';
}

export function brandThemeStyle(brand = {}) {
  const settings = normalizeBrandSettings(brand);
  const primary = validHex(settings.colors.primary, DEFAULT_PRIMARY);
  const secondary = validHex(settings.colors.secondary, DEFAULT_SECONDARY);
  const primaryHover = hover(primary);
  const secondaryHover = hover(secondary);
  const surfaceTint = tint(primary);
  const secondaryTint = tint(secondary);
  const font = settings.fontFamily === 'poppins' ? 'Poppins, ' : '';
  return {
    '--brand-primary': primary,
    '--brand-secondary': secondary,
    '--brand-primary-hover': primaryHover,
    '--brand-secondary-hover': secondaryHover,
    '--brand-surface-tint': surfaceTint,
    '--brand-secondary-tint': secondaryTint,
    '--brand-on-primary': readableText(primary),
    '--brand-on-secondary': readableText(secondary),
    '--brand-on-primary-hover': readableText(primaryHover),
    '--brand-on-secondary-hover': readableText(secondaryHover),
    '--brand-primary-on-surface': readableAccent(primary, '#ffffff'),
    '--brand-secondary-on-surface': readableAccent(secondary, '#ffffff'),
    '--brand-primary-on-tint': readableAccent(primary, surfaceTint),
    '--brand-secondary-on-tint': readableAccent(secondary, surfaceTint),
    '--brand-on-surface-tint': readableText(surfaceTint),
    '--brand-on-secondary-tint': readableText(secondaryTint),
    '--brand-focus-color': accessibleFocus(primary),
    '--brand-focus-ring': `0 0 0 3px ${accessibleFocus(primary)}`,
    '--brand-font-family': `${font}var(--font-jakarta), Inter, 'Segoe UI', Arial, sans-serif`,
    '--brand': primary,
    '--primary': primary,
    '--primary-hover': primaryHover,
    '--tint': tint(primary),
    '--hero': primary,
    '--focus': `0 0 0 3px ${accessibleFocus(primary)}`,
  };
}

export function mergeBrandTemplate(template, values = {}) {
  return String(template ?? '').replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, key) => {
    const value = key.split('.').reduce((current, part) => current?.[part], values);
    return value == null ? '' : String(value);
  });
}
