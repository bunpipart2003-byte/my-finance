/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: { 50: 'rgb(var(--b-50) / <alpha-value>)', 100: 'rgb(var(--b-100) / <alpha-value>)', 200: 'rgb(var(--b-200) / <alpha-value>)', 300: 'rgb(var(--b-300) / <alpha-value>)', 400: 'rgb(var(--b-400) / <alpha-value>)', 500: 'rgb(var(--b-500) / <alpha-value>)', 600: 'rgb(var(--b-600) / <alpha-value>)', 700: 'rgb(var(--b-700) / <alpha-value>)', 800: 'rgb(var(--b-800) / <alpha-value>)', 900: 'rgb(var(--b-900) / <alpha-value>)', 950: 'rgb(var(--b-950) / <alpha-value>)' },
        neon: { green: '#059669', purple: '#7c3aed', cyan: '#0284c7', pink: '#e11d48', yellow: '#d97706' },
        cream: { 50: 'rgb(var(--c-50) / <alpha-value>)', 100: 'rgb(var(--c-100) / <alpha-value>)', 200: 'rgb(var(--c-200) / <alpha-value>)', 300: 'rgb(var(--c-300) / <alpha-value>)' },
        ink: { 950: 'rgb(var(--i-950) / <alpha-value>)', 900: 'rgb(var(--i-900) / <alpha-value>)', 850: 'rgb(var(--i-850) / <alpha-value>)', 800: 'rgb(var(--i-800) / <alpha-value>)', 700: 'rgb(var(--i-700) / <alpha-value>)', 600: 'rgb(var(--i-600) / <alpha-value>)' },
        mint: { 300: '#a7f3d0', 400: '#6ee7b7', 500: '#34d399' },
        muted: 'rgb(var(--muted) / <alpha-value>)',
      },
      fontFamily: { sans: ['"IBM Plex Sans Thai"', 'system-ui', 'sans-serif'], game: ['Manrope', 'Mitr', '"IBM Plex Sans Thai"', 'sans-serif'], num: ['Manrope', '"IBM Plex Sans Thai"', 'sans-serif'], round: ['Mitr', '"IBM Plex Sans Thai"', 'sans-serif'] },
      keyframes: {
        page: { '0%': { transform: 'translateX(14px)', opacity: '0' }, '100%': { transform: 'none', opacity: '1' } },
        pop: { '0%': { transform: 'scale(.6)', opacity: '0' }, '60%': { transform: 'scale(1.08)', opacity: '1' }, '100%': { transform: 'scale(1)' } },
        rise: { '0%': { transform: 'translateY(12px)', opacity: '0' }, '100%': { transform: 'none', opacity: '1' } },
        glow: { '0%,100%': { opacity: '.55' }, '50%': { opacity: '1' } },
        sway: { '0%,100%': { transform: 'rotate(-6deg)' }, '50%': { transform: 'rotate(6deg)' } },
        spin: { to: { transform: 'rotate(360deg)' } },
        floatup: { '0%': { transform: 'translateY(0) scale(.7)', opacity: '0' }, '15%': { opacity: '1' }, '100%': { transform: 'translateY(-150px) scale(1)', opacity: '0' } },
        twinkle: { '0%,100%': { opacity: '.15', transform: 'scale(.6)' }, '50%': { opacity: '1', transform: 'scale(1)' } },
        glowpulse: { '0%,100%': { opacity: '.55', transform: 'scaleX(1)' }, '50%': { opacity: '.9', transform: 'scaleX(1.12)' } },
        orbit: { to: { strokeDashoffset: '-760' } },
        shimmer: { to: { transform: 'translateX(100%)' } },
        flash: { '0%': { opacity: '0' }, '30%': { opacity: '.85' }, '100%': { opacity: '0' } },
        shake: { '0%,100%': { transform: 'translateX(0)' }, '20%,60%': { transform: 'translateX(-10px)' }, '40%,80%': { transform: 'translateX(10px)' } },
        bob: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-4px)' } },
        wiggle: { '0%,100%': { transform: 'rotate(0)' }, '25%': { transform: 'rotate(-6deg)' }, '75%': { transform: 'rotate(6deg)' } },
        blink: { '0%,92%,100%': { transform: 'scaleY(1)' }, '96%': { transform: 'scaleY(.1)' } },
        coin: { '0%': { transform: 'translateY(0) rotateY(0)', opacity: '1' }, '100%': { transform: 'translateY(-90px) rotateY(720deg)', opacity: '0' } },
      },
      animation: { page: 'page .24s cubic-bezier(.2,.8,.3,1) backwards', pop: 'pop .45s cubic-bezier(.2,1.4,.4,1) backwards', rise: 'rise .4s ease-out backwards', glow: 'glow 2.4s ease-in-out infinite', coin: 'coin 1s ease-out forwards', shake: 'shake .4s ease-in-out', sway: 'sway 2.4s ease-in-out infinite', 'spin-slow': 'spin 7s linear infinite', 'spin-rev': 'spin 11s linear infinite reverse', floatup: 'floatup 4.5s ease-out infinite', twinkle: 'twinkle 2.2s ease-in-out infinite', glowpulse: 'glowpulse 2.8s ease-in-out infinite', flash: 'flash .7s ease-out forwards', orbit: 'orbit 3.2s linear infinite', shimmer: 'shimmer 1.4s ease-in-out infinite', bob: 'bob 2.6s ease-in-out infinite', wiggle: 'wiggle .6s ease-in-out 2', blink: 'blink 4s infinite' },
    },
  },
  plugins: [],
};
