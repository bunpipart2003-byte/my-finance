/** เก็บ PIN เป็นค่าแฮช (SHA-256 + รหัสผู้ใช้) ไม่เก็บตัวเลขจริง */
export async function hashPin(pin: string, userId: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`myfinance:${userId}:${pin}`));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const PIN_LENGTH = 6;
export const validPin = (p: string) => /^\d{6}$/.test(p);
