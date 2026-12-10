/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0A0C10',
        surface: '#14171E',
        stroke: '#242A35',
        'stroke-hover': '#373E4D',
        accent: {
          DEFAULT: '#FF5500',
          hover: '#E04B00',
        },
        warn: '#D97706',
        ok: '#10B981',
      },
      fontFamily: {
        sans: ['"Inter"', 'ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
