/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ground: '#F1F4F7', ink: '#14213D', soft: '#4A5568', rule: '#D5DCE4',
        ok: { DEFAULT: '#0F766E', bg: '#D9F0EC' },
        warn: { DEFAULT: '#92400E', bg: '#FDECC8' },
        gap: { DEFAULT: '#BE123C', bg: '#FDE4EA' },
      },
      fontFamily: {
        serif: ['Charter', '"Iowan Old Style"', '"Palatino Linotype"', 'Georgia', 'serif'],
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
