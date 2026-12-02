import type { Config } from 'tailwindcss'

/**
 * Soft school-workspace theme with light and dark modes.
 *
 * Pages use semantic shade names (`text-ink-950`, `bg-ink-50`,
 * `bg-gold-400`) that resolve to RGB-channel CSS variables in globals.css.
 * The variables switch under `html.dark`, and under `@media print` they fall
 * back to ink on white for report cards and receipts.
 */

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

/** Semantic token scale (all values are RGB channels). */
function scale(prefix: string) {
  return Object.fromEntries(
    SHADES.map((shade) => [shade, `rgb(var(--${prefix}-${shade}) / <alpha-value>)`]),
  )
}

/** Subset of a token scale, e.g. only the tint shades. */
function picks(prefix: string, shades: number[]) {
  return Object.fromEntries(
    shades.map((shade) => [shade, `rgb(var(--${prefix}-${shade}) / <alpha-value>)`]),
  )
}

// Fixed palettes for solid buttons, dark panels, rings and charts.
const indigo = {
  50: '#f5f4ff',
  100: '#ece9fe',
  200: '#ddd7fd',
  300: '#c2b8fb',
  400: '#9e8ff7',
  500: '#7c6df0',
  600: '#6654de',
  700: '#5644c7',
  800: '#4a3ab0',
  900: '#3c2f8f',
  950: '#241c5c',
}

const violet = {
  50: '#f4f3ff',
  100: '#ebe8fe',
  200: '#d9d6fe',
  300: '#bdb6fc',
  400: '#9b8df8',
  500: '#7c6df0',
  600: '#6654de',
  700: '#5644c7',
  800: '#4738a6',
  900: '#3b3085',
  950: '#251e55',
}

const mint = {
  50: '#e9f8f2',
  100: '#d3f0e5',
  200: '#b0e4d2',
  300: '#7ddcc4',
  400: '#4bc9a9',
  500: '#2baf8f',
  600: '#1c9779',
  700: '#167a63',
  800: '#125f4e',
  900: '#0f4a3e',
  950: '#08302a',
}

const peach = {
  50: '#fdf4e4',
  100: '#fbe8c8',
  200: '#f6d59a',
  300: '#f8c4a8',
  400: '#e3a13c',
  500: '#cd8628',
  600: '#b06c1d',
  700: '#8f5418',
  800: '#744415',
  900: '#5d3712',
  950: '#3a200a',
}

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        indigo,
        violet,
        slate: indigo,
        navy: indigo,
        brand: indigo,
        gold: violet,
        accent: violet,
        electric: violet,
        mint,
        peach,
        cyan: mint,
        ink: scale('bd-ink'),
        paper: 'rgb(var(--paper) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        'surface-strong': 'rgb(var(--surface-strong) / <alpha-value>)',
        field: 'rgb(var(--field) / <alpha-value>)',
        overlay: 'rgb(13 12 22 / 0.45)',
      },
      textColor: {
        ink: scale('tx-ink'),
        slate: scale('tx-ink'),
        gold: scale('tx-gold'),
        emerald: picks('tx-emerald', [600, 700, 800, 900]),
        red: picks('tx-red', [600, 700, 800]),
        amber: picks('tx-amber', [700, 800, 900]),
      },
      backgroundColor: {
        ink: scale('bg-ink'),
        slate: scale('bg-ink'),
        gold: scale('bg-gold'),
        emerald: scale('bg-emerald'),
        red: scale('bg-red'),
        amber: scale('bg-amber'),
      },
      borderColor: {
        ink: scale('bd-ink'),
        slate: scale('bd-ink'),
        emerald: picks('bd-emerald', [100, 200]),
        red: picks('bd-red', [100, 200, 300]),
        amber: picks('bd-amber', [100, 200]),
        glass: 'rgb(var(--glass-border) / <alpha-value>)',
      },
      divideColor: {
        ink: scale('bd-ink'),
        slate: scale('bd-ink'),
      },
      placeholderColor: {
        ink: scale('tx-ink'),
      },
      ringOffsetColor: {
        DEFAULT: 'rgb(var(--surface))',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        lift: 'var(--shadow-lift)',
        glow: '0 0 0 4px rgb(var(--bg-gold-400) / 0.18)',
        'glow-lg': '0 0 0 4px rgb(var(--bg-gold-400) / 0.18)',
      },
      backgroundImage: {
        stripes: 'repeating-linear-gradient(135deg, var(--tw-gradient-from) 0 14px, transparent 14px 28px)',
        dots: 'radial-gradient(rgb(var(--bg-gold-400) / 0.14) 1px, transparent 1px)',
        grid: 'linear-gradient(rgb(var(--bg-gold-400) / 0.05) 1px, transparent 1px), linear-gradient(90deg, rgb(var(--bg-gold-400) / 0.05) 1px, transparent 1px)',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'drop-in': {
          from: { opacity: '0', transform: 'translateY(-4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in-left': {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.18s ease-out backwards',
        'fade-in': 'fade-in 0.15s ease-out backwards',
        'drop-in': 'drop-in 0.15s ease-out backwards',
        'slide-in-left': 'slide-in-left 0.2s ease-out both',
      },
    },
  },
  plugins: [],
}
export default config
