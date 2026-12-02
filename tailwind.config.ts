import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        arena: {
          950: '#060913',
          900: '#0b1021',
          800: '#121a33',
          700: '#1b2647',
        },
        volt: {
          400: '#2dd4bf',
          500: '#10b981',
          600: '#059669',
        },
        trophy: {
          400: '#fbbf24',
          500: '#f59e0b',
        },
      },
      fontFamily: {
        display: ['var(--font-oswald)', 'sans-serif'],
        sans: ['var(--font-barlow)', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
