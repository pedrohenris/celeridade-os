import { useEffect, useState } from 'react'

/**
 * useIsMobile — retorna true quando a largura da janela é < breakpoint (default 1024px = lg).
 * Usado para alternar a sidebar entre coluna fixa (desktop) e drawer (mobile).
 */
export function useIsMobile(breakpoint = 1024) {
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : false
  )

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < breakpoint)
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [breakpoint])

  return isMobile
}
