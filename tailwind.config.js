/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: { 50: '#ecfdf3', 100: '#d1fae1', 300: '#6ee7a8', 400: '#34d38a', 500: '#12a26a', 600: '#0b8455', 700: '#0a6a45', 800: '#0b4f35', 900: '#06331f', 950: '#031a10' },
        ink: { 900: '#0a0b0a', 850: '#111312', 800: '#161917', 700: '#1f2321', 600: '#2b302d' },
      },
      fontFamily: { sans: ['"IBM Plex Sans Thai"', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
