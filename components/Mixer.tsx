import { useCallback, useEffect, useRef, useState } from 'react'
import { browser } from 'wxt/browser'
import { send, type MixerRow } from '@/lib/messages'
import { allTags } from '@/lib/playlist'
import type { Store } from '@/lib/useStore'

type Props = { store: Store; run: (action: Promise<unknown>) => void }

type SliderProps = { label: string; value: number; onChange: (value: number) => void }

function Slider({ label, value, onChange }: SliderProps) {
  const [draft, setDraft] = useState(value)
  const dragging = useRef(false)
  useEffect(() => {
    if (!dragging.current) setDraft(value)
  }, [value])

  const percent = Math.round(draft * 100)
  return (
    <>
      <input
        type="range"
        min={0}
        max={100}
        aria-label={label}
        value={percent}
        onPointerDown={() => (dragging.current = true)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        onChange={(event) => {
          const next = event.target.valueAsNumber / 100
          setDraft(next)
          onChange(next)
        }}
      />
      <output>{percent}%</output>
    </>
  )
}

const sourceText = ({ source, tag }: MixerRow) =>
  ({ tab: 'Set for this tab', tag: `From ${tag}`, youtube: 'YouTube volume' })[source]

export default function Mixer({ store: { local, session }, run }: Props) {
  const [rows, setRows] = useState<MixerRow[]>([])
  const refresh = useCallback(() => {
    send('getMixer', {}).then(setRows, () => {})
  }, [])

  useEffect(refresh, [refresh, local.tagVolumes, session.tabVolumes])
  useEffect(() => {
    // YouTube's own volume has no extension event, so poll while the mixer is visible.
    const timer = setInterval(refresh, 2000)
    browser.tabs.onUpdated.addListener(refresh)
    browser.tabs.onRemoved.addListener(refresh)
    return () => {
      clearInterval(timer)
      browser.tabs.onUpdated.removeListener(refresh)
      browser.tabs.onRemoved.removeListener(refresh)
    }
  }, [refresh])

  const tags = allTags(local.videos)

  return (
    <div className="mixer">
      <section>
        <h2>Open tabs</h2>
        {!rows.length && <p className="hint">Open a YouTube video to control its volume here.</p>}
        {rows.map((row) => (
          <div key={row.tabId} className="channel">
            <span className="title">{row.title}</span>
            <div className="fader">
              <button
                aria-pressed={row.muted}
                onClick={() => run(browser.tabs.update(row.tabId, { muted: !row.muted }))}
              >
                {row.muted ? 'Unmute' : 'Mute'}
              </button>
              <Slider
                label={`Volume of ${row.title}`}
                value={row.volume}
                onChange={(volume) => run(send('setTabVolume', { tabId: row.tabId, volume }))}
              />
            </div>
            <span className="meta">
              {row.audible && 'Playing · '}
              {sourceText(row)}
              {row.source === 'tab' && (
                <button
                  className="link"
                  onClick={() => run(send('setTabVolume', { tabId: row.tabId, volume: null }))}
                >
                  Reset
                </button>
              )}
            </span>
          </div>
        ))}
      </section>
      <section>
        <h2>Tag defaults</h2>
        <p className="hint">
          {tags.length
            ? "Used when a video's primary tag matches, unless its tab has its own level."
            : 'Tag a saved video to give that tag a default volume.'}
        </p>
        {tags.map((tag) => {
          const isSet = Object.hasOwn(local.tagVolumes, tag)
          return (
            <div key={tag} className="channel">
              <span className="title">{tag}</span>
              <div className="fader">
                <Slider
                  label={`Default volume for ${tag}`}
                  value={isSet ? local.tagVolumes[tag]! : 1}
                  onChange={(volume) => run(send('setTagVolume', { tag, volume }))}
                />
              </div>
              <span className="meta">
                {isSet ? 'Default set' : 'Not set'}
                {isSet && (
                  <button
                    className="link"
                    onClick={() => run(send('setTagVolume', { tag, volume: null }))}
                  >
                    Clear
                  </button>
                )}
              </span>
            </div>
          )
        })}
      </section>
    </div>
  )
}
