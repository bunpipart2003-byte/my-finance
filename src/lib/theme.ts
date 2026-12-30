/**
 * Theme Manager: ที่เดียวที่กำหนดสีทั้งแอป
 * - แต่ละธีมกำหนดสีหลัก (brand 50-950) พื้นโหมดมืด (ink) พื้นโหมดสว่าง (cream) และพื้นหลัง
 * - ใส่เป็น CSS variables ที่ <html> ทุกหน้า (Tailwind อ่านจากตัวแปรเหล่านี้) จึงเปลี่ยนสีทันทีไม่ต้องรีสตาร์ต
 * - สีความหมายคงที่ทุกธีม: รายรับ = เขียวมิ้นต์, รายจ่าย = ส้มอ่อน, หนี้ = ชมพูแดงอ่อน
 * - เก็บธีมและโหมดไว้ในเครื่อง (localStorage) ไม่แตะฐานข้อมูลการเงิน
 */
export type ThemeId = 'ice' | 'pearl' | 'black' | 'purple' | 'lavender' | 'rose' | 'mint' | 'ocean' | 'sunset' | 'custom';
export type Mode = 'dark' | 'light' | 'system';

type Scale = [string, string, string, string, string, string, string, string, string, string, string]; // 50..950
export interface ThemeDef {
  id: ThemeId; name: string; desc: string; mode: 'dark' | 'light';
  brand: Scale;
  ink: [string, string, string, string, string, string]; // 950 900 850 800 700 600
  cream: [string, string, string, string];                 // 50 100 200 300
  bgDark: string; bgLight: string; muted: string; onPrimary: string;
}
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

export const THEMES: ThemeDef[] = [
  { id: 'ice', name: 'Karina Midnight Ice', desc: 'กรมท่าเที่ยงคืน ฟ้าน้ำแข็ง และเงิน', mode: 'dark',
    brand: ['#eef6ff', '#dcedff', '#bfdfff', '#a3d0ff', '#82bfff', '#5aa6f0', '#2f78c4', '#2a66a8', '#285a8f', '#1f4670', '#142f4d'],
    ink: ['#0b1220', '#101827', '#1b2940', '#22324d', '#2a3b58', '#3a4d6e'], cream: ['#f8fbff', '#eef4fc', '#e1eaf6', '#cfdcee'],
    bgDark: '#101827', bgLight: '#f3f7fc', muted: '#91a2b8', onPrimary: '#0b1a2e' },
  { id: 'pearl', name: 'Pearl White', desc: 'ขาวมุก เทาเงิน สะอาดตา', mode: 'light',
    brand: ['#f4f6fa', '#e7ebf3', '#ced6e6', '#adbad3', '#8798bb', '#6779a2', '#536287', '#44506e', '#3a445c', '#30384a', '#1e2330'],
    ink: ['#0b0e14', '#11151c', '#1a1f29', '#222834', '#2c3341', '#3c4556'], cream: ['#fdfdfe', '#f4f5f8', '#e9ebf0', '#dce0e8'],
    bgDark: '#11151c', bgLight: '#f6f7fa', muted: '#98a1b3', onPrimary: '#ffffff' },
  { id: 'black', name: 'Black Luxury', desc: 'ดำสนิท ทองหรูหรา', mode: 'dark',
    brand: ['#fdf9ec', '#f9efcc', '#f2dd97', '#e9c862', '#dcb43e', '#c49a2a', '#8c6a1b', '#755719', '#654b1d', '#553f1c', '#30220d'],
    ink: ['#050505', '#0a0a0a', '#151515', '#1c1c1c', '#262626', '#363636'], cream: ['#fcfbf8', '#f5f2ea', '#ebe5d8', '#dcd3bf'],
    bgDark: '#0a0a0a', bgLight: '#f7f5ef', muted: '#a3a3a3', onPrimary: '#1a1305' },
  { id: 'purple', name: 'Purple Dream', desc: 'ม่วงลาเวนเดอร์ ฝันกลางคืน', mode: 'dark',
    brand: ['#f5f3ff', '#ede9fe', '#ddd6fe', '#c4b5fd', '#a78bfa', '#8b5cf6', '#7c3aed', '#6d28d9', '#5b21b6', '#4c1d95', '#2e1065'],
    ink: ['#0c0919', '#120e22', '#1d1734', '#251e42', '#2f2652', '#403566'], cream: ['#fbfaff', '#f3f0fd', '#e9e3fb', '#d9cff6'],
    bgDark: '#120e22', bgLight: '#f6f3fd', muted: '#a49cc0', onPrimary: '#ffffff' },
  { id: 'lavender', name: 'Soft Lavender', desc: 'ลาเวนเดอร์อ่อน นุ่มสบายตา', mode: 'light',
    brand: ['#f7f5fd', '#efeafb', '#ded4f7', '#c7b6f0', '#ac94e6', '#9175d8', '#6f52b8', '#5c4399', '#4c387d', '#3f3066', '#261c40'],
    ink: ['#0e0c16', '#14111e', '#1e1a2c', '#262136', '#302a43', '#433b5a'], cream: ['#fcfbff', '#f5f2fc', '#ebe5f8', '#ddd4f1'],
    bgDark: '#14111e', bgLight: '#f7f5fc', muted: '#a39cb8', onPrimary: '#ffffff' },
  { id: 'rose', name: 'Rose Pink', desc: 'ชมพูกุหลาบ อ่อนหวาน', mode: 'light',
    brand: ['#fff1f4', '#ffe1e8', '#ffc7d4', '#ff9fb5', '#fb7194', '#f04676', '#d92661', '#b71b50', '#991a47', '#831941', '#4a0821'],
    ink: ['#150a0f', '#1c0f15', '#2a1620', '#341c28', '#402433', '#523043'], cream: ['#fffafc', '#fdf1f5', '#fae3eb', '#f3cfdc'],
    bgDark: '#1c0f15', bgLight: '#fdf5f8', muted: '#b39aa6', onPrimary: '#ffffff' },
  { id: 'mint', name: 'Mint Fresh', desc: 'เขียวมิ้นต์ สดชื่น (ธีมเดิม)', mode: 'light',
    brand: ['#ecfdf5', '#d1fae5', '#a7f3d0', '#6ee7b7', '#34d399', '#10b981', '#04805a', '#047857', '#065f46', '#064e3b', '#022c22'],
    ink: ['#040706', '#070b0a', '#0e1412', '#121a17', '#1a2421', '#2a3733'], cream: ['#fbfdfc', '#f0f6f2', '#e3ede7', '#d3e3d9'],
    bgDark: '#070b0a', bgLight: '#f3f8f5', muted: '#94a69c', onPrimary: '#032a1c' },
  { id: 'ocean', name: 'Ocean Blue', desc: 'น้ำเงินทะเลลึก ฟ้าคราม', mode: 'dark',
    brand: ['#ecfeff', '#cffafe', '#a5f3fc', '#67e8f9', '#22d3ee', '#06b6d4', '#0a7f9c', '#0e7490', '#155e75', '#164e63', '#083344'],
    ink: ['#030f17', '#06151e', '#0c2230', '#112b3c', '#16364a', '#21495f'], cream: ['#f7fcfe', '#eaf6fb', '#d9eef6', '#c3e3ef'],
    bgDark: '#06151e', bgLight: '#f0f8fb', muted: '#8fa9b8', onPrimary: '#05202a' },
  { id: 'sunset', name: 'Sunset Orange', desc: 'ส้มพระอาทิตย์ตก อบอุ่น', mode: 'dark',
    brand: ['#fff7ed', '#ffedd5', '#fed7aa', '#fdba74', '#fb923c', '#f97316', '#d14e0a', '#c2410c', '#9a3412', '#7c2d12', '#431407'],
    ink: ['#130b07', '#1a100a', '#2a1a11', '#352116', '#422a1c', '#56382a'], cream: ['#fffaf6', '#fdf2ea', '#fae5d5', '#f4d1b8'],
    bgDark: '#1a100a', bgLight: '#fdf5ef', muted: '#b5a091', onPrimary: '#2a1205' },
];

// ---------- ธีมกำหนดเอง: เลือกสีหลักสีเดียว แอปสร้างเฉดที่เหลือให้ ----------
const hexToHsl = (hex: string) => {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0; const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, sat, l] as const;
};
const hsl = (h: number, sat: number, l: number) => {
  const c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
};
export function buildCustom(hex: string, mode: 'dark' | 'light'): ThemeDef {
  const [h, s0] = hexToHsl(/^#[0-9a-f]{6}$/i.test(hex) ? hex : '#82bfff');
  const sat = Math.max(0.35, Math.min(0.9, s0));
  const L = [0.97, 0.93, 0.86, 0.77, 0.66, 0.55, 0.42, 0.35, 0.29, 0.23, 0.14];
  const brand = L.map((l) => hsl(h, sat, l)) as Scale;
  const ink = [0.06, 0.08, 0.12, 0.15, 0.19, 0.26].map((l) => hsl(h, 0.32, l)) as ThemeDef['ink'];
  const cream = [0.99, 0.965, 0.93, 0.88].map((l) => hsl(h, 0.45, l)) as ThemeDef['cream'];
  const onPrimary = contrast('#ffffff', brand[6]) >= 4.5 ? '#ffffff' : hsl(h, 0.6, 0.1);
  return { id: 'custom', name: 'Custom Theme', desc: 'สีหลักที่คุณเลือกเอง', mode, brand, ink, cream, bgDark: ink[1], bgLight: hsl(h, 0.4, 0.965), muted: hsl(h, 0.15, 0.62), onPrimary };
}
const CKEY = 'mf_theme_custom';
export function customColor(): string { try { return localStorage.getItem(CKEY) || '#82bfff'; } catch { return '#82bfff'; } }
/** เปลี่ยนสีของธีมกำหนดเอง (บันทึกในเครื่อง) */
export function setCustomColor(hex: string) {
  try { localStorage.setItem(CKEY, hex); } catch { /* ignore */ }
  const i = THEMES.findIndex((t) => t.id === 'custom'); THEMES[i] = buildCustom(hex, 'dark');
  if (document.documentElement.dataset.theme === 'custom') { applyPalette('custom'); applyMode(savedMode()); window.dispatchEvent(new Event('mf-theme')); }
}
export const DEFAULT_THEME: ThemeId = 'ice';
export const DEFAULT_MODE: Mode = 'dark';

const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`; };
THEMES.push(buildCustom(customColor(), 'dark')); // หลังประกาศ rgb เพื่อไม่ให้พังตอนเปิดแอป
export const themeById = (id: string | null | undefined) => THEMES.find((t) => t.id === id) ?? THEMES[0];

const KEY = 'mf_theme_id', MKEY = 'mf_theme_mode';
export function savedTheme(): ThemeId { try { return themeById(localStorage.getItem(KEY)).id; } catch { return DEFAULT_THEME; } }
export function savedMode(): Mode { try { const m = localStorage.getItem(MKEY); return m === 'light' || m === 'dark' || m === 'system' ? m : DEFAULT_MODE; } catch { return DEFAULT_MODE; } }

/** ใส่สีของธีมลงตัวแปร CSS ทันที (ไม่บันทึก) ใช้ทั้งตอนเลือกและตอน "ลองดู" */
export function applyPalette(id: ThemeId) {
  const t = themeById(id), s = document.documentElement.style;
  t.brand.forEach((c, i) => s.setProperty(`--b-${STEPS[i]}`, rgb(c)));
  [950, 900, 850, 800, 700, 600].forEach((k, i) => s.setProperty(`--i-${k}`, rgb(t.ink[i])));
  [50, 100, 200, 300].forEach((k, i) => s.setProperty(`--c-${k}`, rgb(t.cream[i])));
  s.setProperty('--bg-dark', t.bgDark); s.setProperty('--bg-light', t.bgLight);
  s.setProperty('--muted', rgb(t.muted)); s.setProperty('--on-primary', rgb(t.onPrimary));
  // ปุ่มหลัก: ตัวอักษรเข้มใช้ไล่สี 300→500, ตัวอักษรขาวใช้ 600→700 เพื่อให้อ่านชัด (ความต่างสีอย่างน้อย 4.5:1)
  const whiteText = t.onPrimary.toLowerCase() === '#ffffff';
  s.setProperty('--btn-a', rgb(whiteText ? t.brand[6] : t.brand[3])); s.setProperty('--btn-b', rgb(whiteText ? t.brand[7] : t.brand[5]));
  document.documentElement.dataset.theme = t.id;
}
export function isDark(mode: Mode) { return mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches); }
export function applyMode(mode: Mode) {
  const dark = isDark(mode);
  document.documentElement.classList.toggle('dark', dark);
  const t = themeById(document.documentElement.dataset.theme);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? t.bgDark : t.bgLight);
}
export function saveTheme(id: ThemeId) { try { localStorage.setItem(KEY, id); } catch { /* ignore */ } applyPalette(id); applyMode(savedMode()); window.dispatchEvent(new Event('mf-theme')); }
export function saveMode(mode: Mode) { try { localStorage.setItem(MKEY, mode); } catch { /* ignore */ } applyMode(mode); window.dispatchEvent(new Event('mf-theme')); }
/** เรียกครั้งเดียวตอนเปิดแอป ก่อนวาดหน้าแรก (รวมหน้าเข้าสู่ระบบและหน้าโหลด) */
export function initTheme() {
  applyFontSize(savedFontSize());
  applyPalette(savedTheme());
  applyMode(savedMode());
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (savedMode() === 'system') applyMode('system'); });
}

/** ตรวจความคมชัดตาม WCAG (ใช้ในการทดสอบ) */
export function contrast(a: string, b: string) {
  const L = (h: string) => { const v = rgb(h).split(' ').map(Number).map((x) => { const c = x / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const [x, y] = [L(a), L(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// ---------- ขนาดตัวอักษรทั้งแอป (ขยายทั้งตัวอักษรและระยะห่างพร้อมกัน ไม่ทำให้เลย์เอาต์ซ้อนกัน) ----------
export type FontSize = 'sm' | 'md' | 'lg' | 'xl';
export const FONT_SIZES: { value: FontSize; label: string; px: number }[] = [
  { value: 'sm', label: 'เล็ก', px: 15 }, { value: 'md', label: 'ปกติ', px: 16 }, { value: 'lg', label: 'ใหญ่', px: 17 }, { value: 'xl', label: 'ใหญ่มาก', px: 18 },
];
export function savedFontSize(): FontSize { try { const v = localStorage.getItem('mf_font_size'); return FONT_SIZES.some((f) => f.value === v) ? (v as FontSize) : 'md'; } catch { return 'md'; } }
export function applyFontSize(v: FontSize) { document.documentElement.style.fontSize = `${FONT_SIZES.find((f) => f.value === v)?.px ?? 16}px`; }
export function saveFontSize(v: FontSize) { try { localStorage.setItem('mf_font_size', v); } catch { /* ignore */ } applyFontSize(v); }
