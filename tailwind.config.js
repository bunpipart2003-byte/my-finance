/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: { 50: '#eafff2', 100: '#c9ffdf', 200: '#9dffc6', 300: '#5dffa3', 400: '#2bff88', 500: '#14e070', 600: '#0fb85b', 700: '#0c8c46', 800: '#0a5c30', 900: '#073d21', 950: '#03200f' },
        neon: { green: '#2bff88', purple: '#b26bff', cyan: '#2de2ff', pink: '#ff4fd8', yellow: '#ffd23f' },
        ink: { 950: '#030605', 900: '#060a08', 850: '#0a110d', 800: '#0e1712', 700: '#15211a', 600: '#203127' },
      },
      fontFamily: { sans: ['"IBM Plex Sans Thai"', 'system-ui', 'sans-serif'], game: ['Orbitron', '"IBM Plex Sans Thai"', 'sans-serif'] },
      keyframes: {
        pop: { '0%': { transform: 'scale(.6)', opacity: '0' }, '60%': { transform: 'scale(1.08)', opacity: '1' }, '100%': { transform: 'scale(1)' } },
        rise: { '0%': { transform: 'translateY(12px)', opacity: '0' }, '100%': { transform: 'none', opacity: '1' } },
        glow: { '0%,100%': { opacity: '.55' }, '50%': { opacity: '1' } },
        coin: { '0%': { transform: 'translateY(0) rotateY(0)', opacity: '1' }, '100%': { transform: 'translateY(-90px) rotateY(720deg)', opacity: '0' } },
      },
      animation: { pop: 'pop .45s cubic-bezier(.2,1.4,.4,1) both', rise: 'rise .4s ease-out both', glow: 'glow 2.4s ease-in-out infinite', coin: 'coin 1s ease-out forwards' },
    },
  },
  plugins: [],
};
