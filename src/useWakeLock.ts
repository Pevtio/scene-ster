import { useEffect, useState } from 'react'

export function useWakeLock(active: boolean): string {
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let disposed = false
    let requesting = false
    let sentinel: WakeLockSentinel | null = null
    async function acquire() {
      if (disposed || document.hidden || requesting || sentinel) return
      requesting = true
      let granted = false
      try {
        const lock = await navigator.wakeLock.request('screen')
        granted = true
        if (disposed || document.hidden) { await lock.release(); return }
        sentinel = lock
        setMessage('')
        lock.addEventListener('release', () => { if (sentinel === lock) sentinel = null })
      } catch {
        if (!disposed) setMessage('Could not keep the screen awake. Keep your phone awake manually.')
      } finally {
        requesting = false
        if (granted && !disposed && !document.hidden && !sentinel) void acquire()
      }
    }
    function visibility() {
      if (document.hidden) {
        const old = sentinel
        sentinel = null
        if (old) void old.release().catch(() => { if (!disposed) setMessage('Could not release the screen wake lock.') })
      } else void acquire()
    }
    document.addEventListener('visibilitychange', visibility)
    void acquire()
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', visibility)
      const old = sentinel
      sentinel = null
      if (old) void old.release().catch(cause => console.error('Could not release the screen wake lock:', cause))
    }
  }, [active])
  return message
}
