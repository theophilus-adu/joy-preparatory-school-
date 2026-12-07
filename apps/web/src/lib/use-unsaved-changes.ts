'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

const LEAVE_MESSAGE = 'You have unsaved changes on this page. Leave without saving?'

/**
 * Protects unsaved edits on a page (registers, marksheets, forms).
 *
 * - Closing or reloading the tab shows the browser's "leave site?" prompt.
 * - Clicking an in-app link asks before leaving.
 * - `guard(fn)` wraps in-page switches (class, date, subject…): it runs `fn`
 *   straight away when nothing is unsaved, otherwise it holds `fn` in
 *   `pending` so the page can show an UnsavedChangesDialog.
 */
export function useUnsavedChanges(dirty: boolean) {
  const [pending, setPending] = useState(false)
  const pendingFn = useRef<(() => void) | null>(null)
  const dirtyRef = useRef(dirty)
  dirtyRef.current = dirty

  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    // Capture phase runs before Next.js <Link> handlers, so cancelling here
    // stops the client-side navigation as well as the native one.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const anchor = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return
      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin) return
      if (url.pathname === window.location.pathname && url.search === window.location.search) return
      if (!window.confirm(LEAVE_MESSAGE)) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty])

  const guard = useCallback((fn: () => void) => {
    if (!dirtyRef.current) return fn()
    pendingFn.current = fn
    setPending(true)
  }, [])

  /** Run the held action, after the page has saved or discarded its edits. */
  const proceed = useCallback(() => {
    const fn = pendingFn.current
    pendingFn.current = null
    setPending(false)
    fn?.()
  }, [])

  const cancel = useCallback(() => {
    pendingFn.current = null
    setPending(false)
  }, [])

  return { guard, pending, proceed, cancel }
}
