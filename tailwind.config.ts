import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: '#0f172a',
        accent: {
          50: '#eefbf5',
          100: '#d5f5e6',
          200: '#aeead1',
          300: '#79d8b6',
          400: '#43be96',
          500: '#1fa27c',
          600: '#138264',
          700: '#0f6752',
          800: '#105243',
          900: '#0e4438',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,.06), 0 8px 24px -12px rgba(15,23,42,.18)',
      },
    },
  },
  plugins: [],
} satisfies Config;
