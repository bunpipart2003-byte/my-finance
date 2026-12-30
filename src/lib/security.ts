/** ล็อกแอป: ที่เก็บข้อมูลปลอดภัย สแกนนิ้ว/ใบหน้า จำกัดการใส่ PIN ผิด และตั้งเวลาล็อกอัตโนมัติ */
import { Capacitor, registerPlugin } from '@capacitor/core';

interface MfSecurity {
  biometricStatus(): Promise<{ available: boolean; enrolled: boolean; hardware: boolean; code: number }>;
  authenticate(o: { title?: string; subtitle?: string; cancel?: string }): Promise<{ ok: boolean; code?: number; message?: string }>;
  secureGet(o: { key: string }): Promise<{ value: string | null }>;
  secureSet(o: { key: string; value: string | null }): Promise<void>;
  updateWidget(o: { balance: string; debt: string; updated: string }): Promise<void>;
  setScreenGuard(o: { on: boolean }): Promise<{ on: boolean }>;
  getScreenGuard(): Promise<{ on: boolean }>;
}
export const isNative = Capacitor.isNativePlatform();
const Plugin = registerPlugin<MfSecurity>('MfSecurity');

// ---------- กันแคปหน้าจอ (Android เท่านั้น ค่าเริ่มต้นปิด) ----------
export async function getScreenGuard(): Promise<boolean> { if (!isNative) return false; try { return (await Plugin.getScreenGuard()).on; } catch { return false; } }
export async function setScreenGuard(on: boolean): Promise<boolean> { if (!isNative) return false; return (await Plugin.setScreenGuard({ on })).on; }

// ---------- ที่เก็บข้อมูล (Android: เข้ารหัสด้วย Keystore, เว็บ: localStorage ของเบราว์เซอร์) ----------
const WEB_PREFIX = 'mfs_';
export async function sget(key: string): Promise<string | null> {
  if (isNative) return (await Plugin.secureGet({ key })).value;
  try { return window.localStorage.getItem(WEB_PREFIX + key); } catch { return null; }
}
export async function sset(key: string, value: string | null): Promise<void> {
  if (isNative) return Plugin.secureSet({ key, value });
  try {
    if (value === null) window.localStorage.setItem(WEB_PREFIX + key, '');
    else window.localStorage.setItem(WEB_PREFIX + key, value);
  } catch { /* เบราว์เซอร์ไม่ให้เก็บ */ }
}
const has = (v: string | null) => v !== null && v !== '';

// ---------- จำกัดการใส่ PIN ผิด ----------
export interface LockState { fails: number; until: number }
/** วินาทีที่ต้องรอหลังผิดครั้งที่ 1..9+ (ผิด 4 ครั้งแรกไม่ต้องรอ) */
const LOCK_STEPS = [0, 0, 0, 0, 30, 60, 300, 900, 3600];
/** ผิดครบ 10 ครั้งติด ต้องยืนยันด้วยรหัสผ่านบัญชีเท่านั้น */
export const MAX_FAILS = 10;
export async function getLockState(uid: string): Promise<LockState> {
  try {
    const raw = await sget(`lock_${uid}`);
    if (!has(raw)) return { fails: 0, until: 0 };
    const v = JSON.parse(raw as string);
    return { fails: Number(v.fails) || 0, until: Number(v.until) || 0 };
  } catch { return { fails: 0, until: 0 }; }
}
export async function recordFail(uid: string): Promise<LockState> {
  const s = await getLockState(uid);
  const fails = s.fails + 1;
  const wait = LOCK_STEPS[Math.min(fails - 1, LOCK_STEPS.length - 1)];
  const next = { fails, until: wait ? Date.now() + wait * 1000 : 0 };
  await sset(`lock_${uid}`, JSON.stringify(next));
  return next;
}
export const clearFails = (uid: string) => sset(`lock_${uid}`, null);

// ---------- ล็อกอัตโนมัติ ----------
export const AUTOLOCK_OPTIONS = [{ value: 0, label: 'ทันที' }, { value: 30, label: '30 วินาที' }, { value: 60, label: '1 นาที' }, { value: 300, label: '5 นาที' }];
export async function getAutoLock(): Promise<number> {
  const raw = await sget('autolock');
  const v = Number(raw);
  return has(raw) && AUTOLOCK_OPTIONS.some((o) => o.value === v) ? v : 0;
}
export const setAutoLock = (sec: number) => sset('autolock', String(sec));

// ---------- สแกนนิ้ว / ใบหน้า ----------
export type BioKind = 'android' | 'webauthn' | 'none';
export async function biometricSupport(): Promise<{ kind: BioKind; ready: boolean; reason?: string }> {
  if (isNative) {
    try {
      const s = await Plugin.biometricStatus();
      if (s.available) return { kind: 'android', ready: true };
      return { kind: 'android', ready: false, reason: !s.hardware ? 'เครื่องนี้ไม่มีตัวสแกนนิ้วหรือใบหน้า' : !s.enrolled ? 'ยังไม่ได้ลงทะเบียนลายนิ้วมือหรือใบหน้าในตั้งค่าของเครื่อง' : 'ตอนนี้ใช้สแกนไม่ได้' };
    } catch { return { kind: 'none', ready: false, reason: 'แอปรุ่นนี้ยังไม่รองรับ' }; }
  }
  const PKC = (window as unknown as { PublicKeyCredential?: { isUserVerifyingPlatformAuthenticatorAvailable(): Promise<boolean> } }).PublicKeyCredential;
  if (!PKC || !window.isSecureContext) return { kind: 'none', ready: false, reason: 'เบราว์เซอร์นี้ไม่รองรับ' };
  const ok = await PKC.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false);
  return { kind: 'webauthn', ready: ok, reason: ok ? undefined : 'อุปกรณ์นี้ไม่มีการสแกนนิ้วหรือใบหน้าที่เบราว์เซอร์ใช้ได้' };
}

const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const b64u = (u: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
/** บิต UV (0x04) ใน authenticatorData = เครื่องยืนยันตัวตนผู้ใช้แล้ว */
const userVerified = (authData: ArrayBuffer) => (new Uint8Array(authData)[32] & 0x04) !== 0;

export const bioEnabled = async (uid: string) => has(await sget(`bio_${uid}`));

/** เปิดใช้: ต้องสแกนผ่านหนึ่งครั้ง (บนเว็บจะสร้าง passkey ไว้ในอุปกรณ์) */
export async function enableBiometric(uid: string, email: string): Promise<void> {
  const sup = await biometricSupport();
  if (!sup.ready) throw new Error(sup.reason ?? 'ใช้สแกนไม่ได้');
  if (sup.kind === 'android') {
    const r = await Plugin.authenticate({ title: 'เปิดใช้สแกนเพื่อปลดล็อก', cancel: 'ยกเลิก' });
    if (!r.ok) throw new Error(r.message || 'ยกเลิกแล้ว');
    return sset(`bio_${uid}`, 'android');
  }
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: rand(32), rp: { name: 'MY FINANCE', id: location.hostname },
      user: { id: new TextEncoder().encode(uid).slice(0, 64), name: email || 'MY FINANCE', displayName: email || 'MY FINANCE' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000, attestation: 'none',
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new Error('ยกเลิกแล้ว');
  await sset(`bio_${uid}`, 'webauthn:' + b64u(cred.rawId));
}
export const disableBiometric = (uid: string) => sset(`bio_${uid}`, null);

/** ปลดล็อกด้วยนิ้ว/ใบหน้า คืน true เมื่อระบบของเครื่องยืนยันตัวตนผ่าน */
export async function unlockBiometric(uid: string): Promise<boolean> {
  const v = await sget(`bio_${uid}`);
  if (!has(v)) return false;
  if (v === 'android') {
    if (!isNative) return false;
    const r = await Plugin.authenticate({ title: 'ปลดล็อก MY FINANCE', subtitle: 'ใช้ลายนิ้วมือหรือใบหน้า', cancel: 'ใช้ PIN' });
    return r.ok;
  }
  if (v && v.startsWith('webauthn:') && !isNative) {
    try {
      const a = (await navigator.credentials.get({
        publicKey: { challenge: rand(32), rpId: location.hostname, allowCredentials: [{ type: 'public-key', id: unb64u(v.slice(9)) }], userVerification: 'required', timeout: 60000 },
      })) as PublicKeyCredential | null;
      return !!a && userVerified((a.response as AuthenticatorAssertionResponse).authenticatorData);
    } catch { return false; }
  }
  return false;
}

// ---------- วิดเจ็ตหน้าจอหลัก (Android) ----------
export async function pushWidget(balance: string, debt: string, updated: string) {
  if (!isNative) return;
  try { await Plugin.updateWidget({ balance, debt, updated }); } catch { /* แอปรุ่นเก่า */ }
}
