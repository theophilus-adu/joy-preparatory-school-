export type ThemeChoice = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_KEY = 'joyprep:theme'

const CHOICES: ThemeChoice[] = ['light', 'dark', 'system']

export function getStoredTheme(): ThemeChoice {
  if (typeof window === 'undefined') return 'system'
  try {
    const value = localStorage.getItem(THEME_KEY)
    return CHOICES.includes(value as ThemeChoice) ? (value as ThemeChoice) : 'system'
  } catch {
    return 'system'
  }
}

export function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function resolveTheme(choice: ThemeChoice): ResolvedTheme {
  if (choice === 'system') return systemPrefersDark() ? 'dark' : 'light'
  return choice
}

/**
 * Apply a theme choice to the document. Passing `persist: false` only updates
 * the DOM, which is used by the head script and by system-preference changes.
 */
export function applyTheme(choice: ThemeChoice, { persist = true }: { persist?: boolean } = {}) {
  if (typeof document === 'undefined') return
  const resolved = resolveTheme(choice)
  const root = document.documentElement

  root.classList.toggle('dark', resolved === 'dark')
  root.dataset.theme = resolved
  root.style.colorScheme = resolved

  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, choice)
    } catch {
      // storage unavailable: the preference lasts for this page only
    }
  }

  window.dispatchEvent(new CustomEvent('joyprep:theme', { detail: { choice, resolved } }))
}

/** Flip between explicit light and dark, dropping any system preference. */
export function toggleTheme() {
  if (typeof document === 'undefined') return
  applyTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark')
}

export function initTheme() {
  applyTheme(getStoredTheme(), { persist: false })
}
