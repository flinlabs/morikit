import { useEffect, useRef } from 'react'

/**
 * Closes a dialog when Escape is pressed. Pass `open` for a dialog that is
 * drawn by a component which stays mounted while it is closed.
 */
export function useEscape(onClose: () => void, open = true): void {
  const latest = useRef(onClose)
  latest.current = onClose
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') latest.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
}
