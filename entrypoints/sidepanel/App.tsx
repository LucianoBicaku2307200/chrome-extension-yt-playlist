import { useState } from 'react'
import Mixer from '@/components/Mixer'
import Settings from '@/components/Settings'
import VideoList from '@/components/VideoList'
import { send } from '@/lib/messages'
import { useStore } from '@/lib/useStore'

const VIEWS = ['Playlist', 'Mixer', 'Settings'] as const

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

export default function App() {
  const store = useStore()
  const [view, setView] = useState<(typeof VIEWS)[number]>('Playlist')
  const [notice, setNotice] = useState('')
  const [fetching, setFetching] = useState(false)

  if (!store) return null

  const run = (action: Promise<unknown>) =>
    action.catch((error: Error) => setNotice(`Something went wrong: ${error.message}`))

  const fetchTabs = async () => {
    setFetching(true)
    await run(
      send('fetchTabs', {}).then(({ added, existing, closed }) =>
        setNotice(
          added + existing === 0
            ? 'No open YouTube videos found.'
            : `Saved ${plural(added, 'video')}, ${existing} already saved, closed ${plural(closed, 'tab')}.`,
        ),
      ),
    )
    setFetching(false)
  }

  const closedCount = store.session.lastClosedTabs.length

  return (
    <>
      <header>
        <nav aria-label="Views">
          {VIEWS.map((name) => (
            <button key={name} aria-current={view === name ? 'page' : undefined} onClick={() => setView(name)}>
              {name}
            </button>
          ))}
        </nav>
        {view === 'Playlist' && (
          <button
            className="primary"
            disabled={fetching}
            onClick={fetchTabs}
            title="Saves every open YouTube video, then closes tabs that aren't playing, active or pinned"
          >
            {fetching ? 'Saving…' : 'Save and close open tabs'}
          </button>
        )}
        {(notice || closedCount > 0) && (
          <div className="notice" role="status">
            <span>{notice}</span>
            {closedCount > 0 && (
              <button
                onClick={() => {
                  setNotice('')
                  run(send('undoClose', {}))
                }}
              >
                Reopen {plural(closedCount, 'tab')}
              </button>
            )}
            <button
              className="icon"
              aria-label="Dismiss"
              onClick={() => {
                setNotice('')
                if (closedCount > 0) run(send('forgetClosed', {}))
              }}
            >
              ×
            </button>
          </div>
        )}
      </header>
      <main>
        {view === 'Playlist' && <VideoList store={store} run={run} />}
        {view === 'Mixer' && <Mixer store={store} run={run} />}
        {view === 'Settings' && <Settings local={store.local} run={run} setNotice={setNotice} />}
      </main>
    </>
  )
}
