/** สั่นเบา ๆ (เฉพาะแอปบนมือถือ เว็บจะเงียบ) */
import { Capacitor } from '@capacitor/core';

const on = Capacitor.isNativePlatform();
const mod = () => import('@capacitor/haptics');

export function tap() { if (on) void mod().then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light })).catch(() => {}); }
export function success() { if (on) void mod().then(({ Haptics, NotificationType }) => Haptics.notification({ type: NotificationType.Success })).catch(() => {}); }
export function warn() { if (on) void mod().then(({ Haptics, NotificationType }) => Haptics.notification({ type: NotificationType.Error })).catch(() => {}); }
