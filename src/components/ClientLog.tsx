'use client'

import { useEffect } from 'react'

export function ClientLog() {
  useEffect(() => {
    // Required by spec: Emit on the initial client render of every page
    console.log('[Py] Candidate LinkedIn: https://www.linkedin.com/in/vigneshk07/')
  }, [])

  return null
}
