import { isNative } from './security';

/** แอนิเมชันกราฟ: เปิดเฉพาะในแอปมือถือ (จอแคบ) บนเว็บและจอคอมปิดไว้
 *  เพราะบางครั้งแท่งกราฟค้างไม่ขึ้นเมื่อการ์ดถูกจัดตำแหน่งใหม่ตอนเปิดหน้า */
export const chartAnim = (): boolean => isNative && (typeof window === 'undefined' || window.innerWidth < 1024);
