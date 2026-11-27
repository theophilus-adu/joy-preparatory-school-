import type { Config } from 'tailwindcss'

/**
 * Deep navy glass theme.
 *
 * The pages were written with semantic shade names: `text-ink-950` means
 * "strongest text", `bg-ink-50` means "faint tint", `bg-gold-400` means
 * "primary accent" and so on. Instead of rewriting every class, each of those
 * shades points at a CSS variable defined in `src/app/globals.css`, split by
 * use (text / background / border). On screen the variables hold the dark navy
 * values; under `@media print` they fall back to light values so report cards
 * and receipts still print in black on white.
 *
 * Solid tokens are stored as RGB channels so opacity modifiers (`bg-gold-400/20`)
 * work. Translucent tokens (glass tints, hairline borders) are full colours and
 * should be used without a modifier.
 */

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

/** Shades whose value is a full translucent colour rather than RGB channels. */
function scale(prefix: string, translucent: number[] = []) {
  return Object.fromEntries(
    SHADES.map((s) => [s, translucent.includes(s) ? `var(--${prefix}-${s})` : `rgb(var(--${prefix}-${s}) / <alpha-value>)`]),
  )
}

function picks(prefix: string, shades: number[], translucent: number[] = []) {
  return Object.fromEntries(
    shades.map((s) => [s, translucent.includes(s) ? `var(--${prefix}-${s})` : `rgb(var(--${prefix}-${s}) / <alpha-value>)`]),
  )
}

// Fixed palettes for rings, gradients, fills and anything not covered by the split scales.
const navy = {
  50: '#f8fafc',
  100: '#f1f5f9',
  200: '#e2e8f0',
  300: '#cbd5e1',
  400: '#94a3b8',
  500: '#7b8ba6',
  600: '#475569',
  700: '#1e3a5f',
  800: '#163b70',
  900: '#0b1b33',
  950: '#071426',
}

const electric = {
  50: '#eff6ff',
  100: '#dbeafe',
  200: '#bfdbfe',
  300: '#60a5fa',
  400: '#3b82f6',
  500: '#2563eb',
  600: '#1d4ed8',
  700: '#1e40af',
  800: '#1e3a8a',
  900: '#172554',
  950: '#0f1a3d',
}

const inkText = scale('tx-ink')
const inkBg = scale('bg-ink', [50, 100, 200, 300])
const inkBorder = scale('bd-ink', [50, 100, 200, 300, 400, 500])

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        slate: navy,
        ink: navy,
        navy,
        gold: electric,
        electric,
        cyan: { 300: '#7dd3fc', 400: '#38bdf8', 500: '#0ea5e9' },
        brand: navy,
        accent: electric,
      },
      textColor: {
        ink: inkText,
        slate: inkText,
        gold: scale('tx-gold'),
        emerald: picks('tx-emerald', [600, 700, 800, 900]),
        red: picks('tx-red', [600, 700, 800]),
        amber: picks('tx-amber', [700, 800, 900]),
      },
      backgroundColor: {
        ink: inkBg,
        slate: inkBg,
        gold: scale('bg-gold', [50, 100, 200]),
        emerald: picks('bg-emerald', [50, 100], [50, 100]),
        red: picks('bg-red', [50, 100], [50, 100]),
        amber: picks('bg-amber', [50, 100], [50, 100]),
        surface: 'var(--surface)',
        'surface-strong': 'var(--surface-strong)',
        field: 'var(--field)',
      },
      borderColor: {
        ink: inkBorder,
        slate: inkBorder,
        red: picks('bd-red', [200], [200]),
        amber: picks('bd-amber', [100], [100]),
        glass: 'var(--glass-border)',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        lift: 'var(--shadow-lift)',
        glow: '0 0 0 4px rgba(59, 130, 246, 0.28)',
        'glow-lg': '0 0 32px -4px rgba(59, 130, 246, 0.55)',
      },
      backgroundImage: {
        stripes: 'repeating-linear-gradient(135deg, var(--tw-gradient-from) 0 14px, transparent 14px 28px)',
        dots: 'radial-gradient(rgba(148,197,255,0.16) 1px, transparent 1px)',
        grid: 'linear-gradient(rgba(148,197,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(148,197,255,0.05) 1px, transparent 1px)',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'drop-in': {
          from: { opacity: '0', transform: 'translateY(-6px) scale(0.98)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'slide-in-left': {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(0)' },
        },
        shimmer: {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(100%)' },
        },
        'pulse-ring': {
          '0%': { boxShadow: '0 0 0 0 rgba(56, 189, 248, 0.55)' },
          '70%': { boxShadow: '0 0 0 8px rgba(56, 189, 248, 0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(56, 189, 248, 0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-4px)' },
        },
      },
      animation: {
        // `backwards` (not `both`) so hover transforms still apply once the entrance ends
        'fade-up': 'fade-up 0.5s cubic-bezier(0.22, 1, 0.36, 1) backwards',
        'fade-in': 'fade-in 0.3s ease-out backwards',
        'drop-in': 'drop-in 0.18s cubic-bezier(0.22, 1, 0.36, 1) backwards',
        'slide-in-left': 'slide-in-left 0.28s cubic-bezier(0.22, 1, 0.36, 1) both',
        shimmer: 'shimmer 1.6s ease-in-out infinite',
        'pulse-ring': 'pulse-ring 2.4s ease-out infinite',
        float: 'float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
export default config
