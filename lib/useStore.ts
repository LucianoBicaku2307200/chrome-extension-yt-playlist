import { useEffect, useState } from 'react'
import { browser } from 'wxt/browser'
import { readLocal, readSession } from './store'
import type { LocalState, SessionState } from './types'

export type Store = { local: LocalState; session: SessionState }

export function useStore(): Store | null {
  const [store, setStore] = useState<Store | null>(null)

  useEffect(() => {
    let latest = 0
    const load = async () => {
      const request = ++latest
      const [local, session] = await Promise.all([readLocal(), readSession()])
      if (request === latest) setStore({ local, session })
    }
    load()
    browser.storage.onChanged.addListener(load)
    return () => {
      latest = -1
      browser.storage.onChanged.removeListener(load)
    }
  }, [])

  return store
}
