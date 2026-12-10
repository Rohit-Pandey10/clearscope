/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0B0E11',
        surface: '#12161B',
        elevated: '#181D24',
        subtle: '#222831',
        strong: '#303844',
        accent: {
          DEFAULT: '#6EC4B4',
          hover: '#5DB5A4',
        },
        confirmed: '#34D399',
        unclear: '#F59E0B',
        missing: '#F87171',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        sm: '6px',
        DEFAULT: '8px',
        md: '10px',
        lg: '12px',
        xl: '16px',
      },
    },
  },
  plugins: [],
};
