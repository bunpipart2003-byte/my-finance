import { clsx } from '../lib/format';

/** "กล้า" มาสคอตประจำ MY FINANCE: เมล็ดเงินสีมรกตที่งอกใบ ยิ่งออมยิ่งโต */
export type Mood = 'happy' | 'cheer' | 'calm' | 'encourage' | 'sleepy' | 'worried';
export const MASCOT_NAME = 'กล้า';

export function Mascot({ mood = 'happy', size = 96, className, still, wallet = true }: { mood?: Mood; size?: number; className?: string; still?: boolean; wallet?: boolean }) {
  const armsUp = mood === 'cheer';
  const wave = mood === 'encourage';
  // ตำแหน่งมือขวา สำหรับถือกระเป๋าสตางค์
  const hand = armsUp ? [108, 44] : wave ? [110, 48] : [106, 86];
  return (
    <svg viewBox="-6 0 132 124" width={size} height={size * 124 / 132} className={clsx(!still && (mood === 'cheer' ? 'animate-wiggle' : 'animate-bob'), className)} role="img" aria-label={`${MASCOT_NAME} ${moodLabel[mood]}`}>
      <defs>
        <radialGradient id="kla-body" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#34d399" /><stop offset="1" stopColor="#059669" /></radialGradient>
      </defs>
      {/* เงา */}
      <ellipse cx="60" cy="118" rx="30" ry="4.5" fill="#000" opacity=".08" />
      {/* ใบ */}
      <g transform={mood === 'sleepy' ? 'rotate(18 60 30)' : mood === 'worried' ? 'rotate(-10 60 30)' : undefined}>
        <path d="M60 30 C60 22 59 16 60 10" stroke="#047857" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <path d="M60 14 C50 4 38 6 34 12 C42 20 54 20 60 14Z" fill="#10b981" />
        <path d="M60 12 C68 0 82 0 87 6 C80 16 66 18 60 12Z" fill="#34d399" />
      </g>
      {/* แขน */}
      {armsUp ? (
        <g stroke="#059669" strokeWidth="8" strokeLinecap="round"><path d="M24 64 L12 44" /><path d="M96 64 L108 44" /></g>
      ) : wave ? (
        <g stroke="#059669" strokeWidth="8" strokeLinecap="round"><path d="M24 72 L14 84" /><path d="M96 64 L110 48" /></g>
      ) : (
        <g stroke="#059669" strokeWidth="8" strokeLinecap="round"><path d="M24 72 L14 86" /><path d="M96 72 L106 86" /></g>
      )}
      {/* ตัว */}
      <ellipse cx="60" cy="72" rx="40" ry="42" fill="url(#kla-body)" />
      <ellipse cx="60" cy="94" rx="22" ry="16" fill="#fef9ec" />
      <text x="60" y="101" textAnchor="middle" fontSize="16" fontWeight="800" fill="#10b981" fontFamily="Nunito, sans-serif">฿</text>
      {/* แก้ม */}
      <ellipse cx="34" cy="70" rx="6" ry="4" fill="#fda4af" opacity=".8" />
      <ellipse cx="86" cy="70" rx="6" ry="4" fill="#fda4af" opacity=".8" />
      <Face mood={mood} />
      {wallet && <Wallet x={hand[0]} y={hand[1]} still={still} />}
      {mood === 'cheer' && <g fill="#f59e0b"><path d="M16 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" /><path d="M102 18 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z" /></g>}
      {mood === 'sleepy' && <text x="96" y="34" fontSize="14" fontWeight="800" fill="#0ea5e9" fontFamily="Nunito, sans-serif">z</text>}
      {mood === 'worried' && <path d="M94 46 c-3 5 -3 8 0 9 c3 -1 3 -4 0 -9z" fill="#38bdf8" />}
    </svg>
  );
}

function Face({ mood }: { mood: Mood }) {
  const eye = (x: number) => <g key={x} className="origin-center animate-blink" style={{ transformBox: 'fill-box' }}><ellipse cx={x} cy="59" rx="5" ry="6" fill="#0f172a" /><circle cx={x + 1.6} cy="57.6" r="1.7" fill="#fff" /></g>;
  switch (mood) {
    case 'cheer':
      return <g stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" fill="none"><path d="M42 61 q6 -7 12 0" /><path d="M66 61 q6 -7 12 0" /><path d="M50 70 q10 12 20 0 z" fill="#0f172a" /></g>;
    case 'sleepy':
      return <g stroke="#0f172a" strokeWidth="3" strokeLinecap="round" fill="none"><path d="M42 61 q6 4 12 0" /><path d="M66 61 q6 4 12 0" /><path d="M56 73 q4 2 8 0" /></g>;
    case 'worried':
      return <g>{eye(48)}{eye(72)}<g stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" fill="none"><path d="M41 52 l11 -4" /><path d="M79 52 l-11 -4" /></g><ellipse cx="60" cy="75" rx="4" ry="3.4" fill="#0f172a" /></g>;
    case 'encourage':
      return <g>{eye(48)}{eye(72)}<path d="M49 70 q11 11 22 0" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" fill="none" /></g>;
    case 'calm':
      return <g>{eye(48)}{eye(72)}<path d="M53 72 q7 5 14 0" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" fill="none" /></g>;
    default:
      return <g>{eye(48)}{eye(72)}<path d="M50 70 q10 10 20 0" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" fill="none" /></g>;
  }
}

/** กระเป๋าสตางค์ในมือ มีเหรียญโผล่ ขยับเบา ๆ */
function Wallet({ x, y, still }: { x: number; y: number; still?: boolean }) {
  return (
    <g transform={`translate(${x - 4} ${y - 9})`}>
      <g className={still ? undefined : 'animate-sway'} style={{ transformBox: 'fill-box', transformOrigin: '20% 80%' }}>
        <circle cx="13" cy="1" r="5" fill="#fbbf24" stroke="#d97706" strokeWidth="1.2" />
        <rect x="0" y="2" width="24" height="17" rx="4.5" fill="#92400e" />
        <rect x="0" y="2" width="24" height="6" rx="3" fill="#b45309" />
        <rect x="15" y="8.5" width="10" height="6.5" rx="2.5" fill="#78350f" />
        <circle cx="19.5" cy="11.7" r="1.6" fill="#fcd34d" />
      </g>
    </g>
  );
}

const moodLabel: Record<Mood, string> = { happy: 'ยิ้ม', cheer: 'ดีใจ', calm: 'สบาย ๆ', encourage: 'ให้กำลังใจ', sleepy: 'ง่วง', worried: 'กังวล' };

/** มาสคอตพร้อมกล่องคำพูด */
export function MascotSay({ mood, children, size = 72, className }: { mood: Mood; children: React.ReactNode; size?: number; className?: string }) {
  return (
    <div className={clsx('flex items-end gap-2', className)}>
      <Mascot mood={mood} size={size} className="flex-none" />
      <div className="relative mb-3 min-w-0 flex-1 rounded-2xl rounded-bl-md border border-[#f0eadc] bg-cream-50 px-3.5 py-2.5 text-sm dark:border-white/10 dark:bg-ink-700">{children}</div>
    </div>
  );
}
