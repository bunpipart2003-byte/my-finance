import { clsx } from '../lib/format';

/**
 * "กล้า" มาสคอตประจำ MY FINANCE ตามรูปอ้างอิงของผู้ใช้:
 * ตัวกลมสีขาว ต้นอ่อนสองใบบนหัว แก้มชมพู ถือกระเป๋าสตางค์สีเขียวเข้มที่มีรูปใบไม้
 */
export type Mood = 'happy' | 'cheer' | 'calm' | 'encourage' | 'sleepy' | 'worried';
export const MASCOT_NAME = 'กล้า';

const INK = '#14213a';

export function Mascot({ mood = 'happy', size = 96, className, still, wallet = true }: { mood?: Mood; size?: number; className?: string; still?: boolean; wallet?: boolean }) {
  const thumbs = mood === 'happy' || mood === 'encourage';
  const armUp = mood === 'cheer';
  return (
    <svg viewBox="0 0 140 150" width={size} height={size * 150 / 140} className={clsx(!still && (mood === 'cheer' ? 'animate-wiggle' : 'animate-bob'), className)} role="img" aria-label={`${MASCOT_NAME} ${moodLabel[mood]}`}>
      <defs>
        <radialGradient id="kla-body" cx="38%" cy="30%" r="75%"><stop offset="0" stopColor="#ffffff" /><stop offset=".7" stopColor="#f2f6fb" /><stop offset="1" stopColor="#dce5f0" /></radialGradient>
        <linearGradient id="kla-leaf-l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9be15d" /><stop offset="1" stopColor="#4fb337" /></linearGradient>
        <linearGradient id="kla-leaf-r" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a8e86a" /><stop offset="1" stopColor="#5cc23a" /></linearGradient>
        <linearGradient id="kla-wallet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgb(var(--b-800))" /><stop offset="1" stopColor="rgb(var(--b-950))" /></linearGradient>
      </defs>
      <ellipse cx="70" cy="145" rx="32" ry="4" fill="#000" opacity=".1" />

      {/* เท้า */}
      <ellipse cx="55" cy="136" rx="11" ry="8" fill="url(#kla-body)" stroke="#d3deec" strokeWidth="1.2" />
      <ellipse cx="85" cy="136" rx="11" ry="8" fill="url(#kla-body)" stroke="#d3deec" strokeWidth="1.2" />

      {/* ต้นอ่อน */}
      <g className={still ? undefined : 'animate-sway'} style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }} transform={mood === 'sleepy' ? 'rotate(14 70 38)' : mood === 'worried' ? 'rotate(-8 70 38)' : undefined}>
        <path d="M70 40 C70 32 69 27 70 22" stroke="#4fb337" strokeWidth="4" strokeLinecap="round" fill="none" />
        <path d="M69 25 C58 10 40 9 33 16 C42 28 60 30 69 25Z" fill="url(#kla-leaf-l)" />
        <path d="M71 23 C80 6 100 4 107 12 C99 26 80 29 71 23Z" fill="url(#kla-leaf-r)" />
      </g>

      {/* แขนขวา */}
      {armUp ? (
        <g><path d="M108 82 Q120 66 118 54" stroke="#e2eaf5" strokeWidth="11" strokeLinecap="round" fill="none" /><circle cx="118" cy="52" r="7.5" fill="url(#kla-body)" stroke="#d3deec" strokeWidth="1.2" /></g>
      ) : thumbs ? (
        <g className={still ? undefined : 'animate-sway'} style={{ transformBox: 'fill-box', transformOrigin: '0% 100%' }}>
          <path d="M108 100 Q118 96 120 88" stroke="#e2eaf5" strokeWidth="11" strokeLinecap="round" fill="none" />
          <rect x="112" y="80" width="15" height="14" rx="6" fill="url(#kla-body)" stroke="#d3deec" strokeWidth="1.2" />
          <rect x="116" y="68" width="7" height="15" rx="3.5" fill="url(#kla-body)" stroke="#d3deec" strokeWidth="1.2" />
        </g>
      ) : (
        <path d="M108 100 Q118 110 116 120" stroke="#e2eaf5" strokeWidth="11" strokeLinecap="round" fill="none" />
      )}

      {/* ตัว */}
      <ellipse cx="70" cy="86" rx="45" ry="49" fill="url(#kla-body)" stroke="#d3deec" strokeWidth="1.5" />
      <ellipse cx="46" cy="94" rx="8" ry="5" fill="#fda4af" opacity=".75" />
      <ellipse cx="94" cy="94" rx="8" ry="5" fill="#fda4af" opacity=".75" />
      <Face mood={mood} />
      {wallet && <Wallet still={still} />}
      {!wallet && <path d="M32 100 Q22 110 24 120" stroke="#e2eaf5" strokeWidth="11" strokeLinecap="round" fill="none" />}

      {mood === 'cheer' && <g fill="#fbbf24"><path d="M18 30 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4z" /><path d="M124 24 l1.8 4.6 4.6 1.8 -4.6 1.8 -1.8 4.6 -1.8 -4.6 -4.6 -1.8 4.6 -1.8z" /></g>}
      {mood === 'sleepy' && <text x="108" y="44" fontSize="15" fontWeight="800" fill="#38bdf8" fontFamily="Nunito, sans-serif">z</text>}
      {mood === 'worried' && <path d="M106 56 c-3.5 6 -3.5 9.5 0 10.5 c3.5 -1 3.5 -4.5 0 -10.5z" fill="#7dd3fc" />}
    </svg>
  );
}

function Eye({ x }: { x: number }) {
  return (
    <g className="origin-center animate-blink" style={{ transformBox: 'fill-box' }}>
      <ellipse cx={x} cy="78" rx="7.5" ry="9" fill={INK} />
      <circle cx={x + 2.6} cy="74.5" r="2.6" fill="#fff" />
      <circle cx={x - 2.4} cy="81.5" r="1.1" fill="#fff" opacity=".7" />
    </g>
  );
}

function Face({ mood }: { mood: Mood }) {
  const open = (w: number) => (
    <g>
      <path d={`M${70 - w} 89 C${70 - w} ${89 + 1.5 * w} ${70 + w} ${89 + 1.5 * w} ${70 + w} 89 Q70 86.5 ${70 - w} 89Z`} fill="#be123c" />
      <ellipse cx="70" cy={89 + 1.05 * w} rx={w * 0.55} ry={w * 0.32} fill="#fb7185" />
    </g>
  );
  const s = { stroke: INK, strokeWidth: 3, strokeLinecap: 'round' as const, fill: 'none' };
  switch (mood) {
    case 'cheer':
      return <g><Eye x={55} /><path d="M78 79 q7 -8 14 0" {...s} />{open(10)}</g>;
    case 'happy':
      return <g><Eye x={55} /><Eye x={85} />{open(8)}</g>;
    case 'encourage':
      return <g><Eye x={55} /><Eye x={85} /><path d="M60 91 q10 9 20 0" {...s} /></g>;
    case 'calm':
      return <g><Eye x={55} /><Eye x={85} /><path d="M63 92 q7 5 14 0" {...s} strokeWidth={2.6} /></g>;
    case 'sleepy':
      return <g><path d="M48 80 q7 4 14 0" {...s} /><path d="M78 80 q7 4 14 0" {...s} /><path d="M66 93 q4 2 8 0" {...s} strokeWidth={2.4} /></g>;
    case 'worried':
      return <g><Eye x={55} /><Eye x={85} /><path d="M46 66 l12 -4" {...s} strokeWidth={2.6} /><path d="M94 66 l-12 -4" {...s} strokeWidth={2.6} /><ellipse cx="70" cy="95" rx="4.5" ry="4" fill={INK} /></g>;
  }
}

/** กระเป๋าสตางค์สีเขียวเข้มลายใบไม้ ถือไว้ด้านหน้า ขยับเบา ๆ */
function Wallet({ still }: { still?: boolean }) {
  return (
    <g className={still ? undefined : 'animate-sway'} style={{ transformBox: 'fill-box', transformOrigin: '20% 80%' }}>
      <g transform="rotate(-8 60 116)">
        <rect x="34" y="100" width="50" height="34" rx="7" fill="url(#kla-wallet)" />
        <rect x="37.5" y="103.5" width="43" height="27" rx="5" fill="none" stroke="rgb(var(--b-300))" strokeOpacity=".7" strokeWidth="1.2" strokeDasharray="2.5 2" />
        <rect x="74" y="108" width="14" height="14" rx="4" fill="rgb(var(--b-900))" />
        <circle cx="80" cy="115" r="2" fill="rgb(var(--b-300))" />
        <path d="M56 125 C50 119 52 110 61 108 C64 115 62 122 56 125Z" fill="#4ade80" />
        <path d="M57 124 C59 118 62 114 66 111 C67 118 63 123 57 124Z" fill="#22c55e" />
      </g>
      {/* มือซ้ายจับกระเป๋า */}
      <path d="M32 98 Q24 108 32 118" stroke="#e2eaf5" strokeWidth="11" strokeLinecap="round" fill="none" />
      <circle cx="35" cy="120" r="7" fill="url(#kla-body)" stroke="#d3deec" strokeWidth="1.2" />
    </g>
  );
}

const moodLabel: Record<Mood, string> = { happy: 'ยิ้มชูนิ้วโป้ง', cheer: 'ดีใจ', calm: 'สบาย ๆ', encourage: 'ให้กำลังใจ', sleepy: 'ง่วง', worried: 'กังวล' };

/** มาสคอตพร้อมกล่องคำพูด */
export function MascotSay({ mood, children, size = 72, className }: { mood: Mood; children: React.ReactNode; size?: number; className?: string }) {
  return (
    <div className={clsx('flex items-end gap-2', className)}>
      <Mascot mood={mood} size={size} className="flex-none" />
      <div className="relative mb-3 min-w-0 flex-1 rounded-2xl rounded-bl-md border border-[#f0eadc] bg-cream-50 px-3.5 py-2.5 text-sm dark:border-white/10 dark:bg-ink-700">{children}</div>
    </div>
  );
}
