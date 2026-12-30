/**
 * PIN 6 หลัก เก็บเป็นค่าแฮช PBKDF2-SHA256 (210,000 รอบ + salt สุ่ม) ไม่เก็บตัวเลขจริง
 * รองรับค่าแฮชแบบเก่า (SHA-256) เพื่อให้ PIN เดิมใช้ได้ และอัปเกรดเมื่อปลดล็อกสำเร็จ
 */
export const PIN_LENGTH = 6;
export const validPin = (p: string) => /^\d{6}$/.test(p);
const ITER = 210_000;
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function pbkdf2(pin: string, salt: Uint8Array, iter: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter }, key, 256));
}
async function legacy(pin: string, userId: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`myfinance:${userId}:${pin}`));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);
const withUser = (salt: Uint8Array, userId: string) => {
  const enc = new TextEncoder().encode(userId);
  const s = new Uint8Array(salt.length + enc.length);
  s.set(salt); s.set(enc, salt.length);
  return s;
};

export async function hashPin(pin: string, userId: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${b64(salt)}$${b64(await pbkdf2(pin, withUser(salt, userId), ITER))}`;
}

/** ตรวจ PIN: คืน ok และบอกว่าควรอัปเกรดค่าแฮชเก่าหรือไม่ */
export async function verifyPin(pin: string, userId: string, stored: string): Promise<{ ok: boolean; upgrade: boolean }> {
  if (stored.startsWith('pbkdf2$')) {
    const [, it, saltB, hashB] = stored.split('$');
    return { ok: same(await pbkdf2(pin, withUser(unb64(saltB), userId), Number(it)), unb64(hashB)), upgrade: false };
  }
  const ok = (await legacy(pin, userId)) === stored;
  return { ok, upgrade: ok };
}
