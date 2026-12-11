/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ground: '#0A0A0A',
        panel: '#131313',
        raised: '#1C1C1C',
        rule: '#2B2B2B',
        'rule-strong': '#3D3D3D',
        ink: '#F3EFE8',
        soft: '#A39E96',
        muted: '#757068',
        accent: {
          DEFAULT: '#FF6A1A',
          hover: '#FF8240',
        },
      },
      fontFamily: {
        serif: ['Charter', '"Iowan Old Style"', '"Palatino Linotype"', 'Georgia', 'serif'],
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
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
