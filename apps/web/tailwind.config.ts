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
  50: '#eef3f9',
  100: '#dce7f3',
  200: '#bdd0e6',
  300: '#92b0d3',
  400: '#5f88b8',
  500: '#3a679b',
  600: '#264f82',
  700: '#1d3f6a',
  800: '#173257',
  900: '#112544',
  950: '#0b1a30',
}

const violet = {
  50: '#eef3f9',
  100: '#dce7f3',
  200: '#bdd0e6',
  300: '#92b0d3',
  400: '#5f88b8',
  500: '#3a679b',
  600: '#264f82',
  700: '#1d3f6a',
  800: '#173257',
  900: '#112544',
  950: '#0b1a30',
}

const mint = {
  50: '#eef7f1',
  100: '#d9ede1',
  200: '#b4d8c3',
  300: '#86bd9f',
  400: '#55a079',
  500: '#2f7d4f',
  600: '#25683f',
  700: '#1e5434',
  800: '#18432a',
  900: '#123420',
  950: '#0b2013',
}

const peach = {
  50: '#fbf3df',
  100: '#f6e5b8',
  200: '#eed089',
  300: '#e3b956',
  400: '#d29f2e',
  500: '#b88418',
  600: '#986b10',
  700: '#7a550d',
  800: '#60430a',
  900: '#4b3508',
  950: '#2e2004',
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
      borderRadius: {
        md: '4px',
        lg: '5px',
        xl: '6px',
        '2xl': '8px',
        '3xl': '10px',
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
        rise: {
          from: { opacity: '0', transform: 'translateY(18px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        fill: {
          from: { transform: 'scaleX(0)' },
          to: { transform: 'scaleX(1)' },
        },
        drift: {
          from: { transform: 'scale(1.02) translate3d(0, 0, 0)' },
          to: { transform: 'scale(1.12) translate3d(-1.5%, -1%, 0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.18s ease-out backwards',
        'fade-in': 'fade-in 0.15s ease-out backwards',
        'drop-in': 'drop-in 0.15s ease-out backwards',
        'slide-in-left': 'slide-in-left 0.2s ease-out both',
        rise: 'rise 0.9s cubic-bezier(0.22, 1, 0.36, 1) both',
        fill: 'fill 6.5s linear both',
        drift: 'drift 32s ease-in-out infinite alternate',
      },
    },
  },
  plugins: [],
}
export default config
