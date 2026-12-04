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
          950: '#050507',
          900: '#0d070a',
          800: '#160b10',
          700: '#241119',
        },
        volt: {
          300: '#ff6b7a',
          400: '#ff3b4e',
          500: '#e11d38',
          600: '#be123c',
        },
        trophy: {
          400: '#fbbf24',
          500: '#f59e0b',
        },
      },
      fontFamily: {
        display: ['var(--font-space-grotesk)', 'sans-serif'],
        booyah: ['var(--font-booyah)', 'var(--font-space-grotesk)', 'sans-serif'],
        cascadia: ['var(--font-cascadia-code)', 'monospace'],
        sans: ['var(--font-space-grotesk)', 'sans-serif'],
        mono: ['var(--font-space-mono)', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
