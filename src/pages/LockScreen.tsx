import { useEffect, useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { hashPin, PIN_LENGTH } from '../lib/pin';

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { user, signOut } = useAuth();
  const { data } = useData();
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [tries, setTries] = useState(0);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!wait) return;
    const t = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(t);
  }, [wait]);

  async function check(p: string) {
    if (!user || !data.profile?.pin_hash) return;
    if ((await hashPin(p, user.id)) === data.profile.pin_hash) return onUnlock();
    const n = tries + 1;
    setTries(n);
    setPin('');
    if (n % 5 === 0) { setWait(30); setErr('ใส่ผิดหลายครั้ง รอ 30 วินาที'); } else setErr('PIN ไม่ถูกต้อง');
  }

  function press(d: string) {
    if (wait) return;
    setErr('');
    const p = (pin + d).slice(0, 6);
    setPin(p);
    if (p.length === PIN_LENGTH) check(p);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-ink-900 px-6 text-white">
      <div className="flex flex-col items-center gap-3">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-700"><Lock size={26} /></div>
        <h1 className="text-xl font-bold">ใส่ PIN 6 หลักเพื่อเข้าใช้งาน</h1>
        <div className="flex gap-3" aria-label={`ใส่แล้ว ${pin.length} หลัก`}>
          {Array.from({ length: PIN_LENGTH }, (_, i) => <span key={i} className={`h-3.5 w-3.5 rounded-full ${i < pin.length ? 'bg-brand-400' : 'bg-white/20'}`} />)}
        </div>
        <p className="h-5 text-sm text-red-400">{wait ? `ลองใหม่ใน ${wait} วินาที` : err}</p>
      </div>
      <div className="grid w-full max-w-xs grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <Key key={d} onClick={() => press(d)}>{d}</Key>)}
        <Key onClick={() => signOut()} small>ออกจากระบบ</Key>
        <Key onClick={() => press('0')}>0</Key>
        <Key onClick={() => setPin(pin.slice(0, -1))} label="ลบ"><Delete size={22} /></Key>
      </div>
    </div>
  );
}

function Key({ children, onClick, small, label }: { children: React.ReactNode; onClick: () => void; small?: boolean; label?: string }) {
  return (
    <button onClick={onClick} aria-label={label} className={`grid h-16 place-items-center rounded-2xl bg-white/5 font-semibold active:bg-white/15 ${small ? 'text-xs text-neutral-400' : 'text-2xl'}`}>
      {children}
    </button>
  );
}
