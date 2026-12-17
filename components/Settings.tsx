import { useRef } from 'react'
import { browser } from 'wxt/browser'
import { createBackup, parseBackup } from '@/lib/backup'
import { send } from '@/lib/messages'
import type { ClickModifier, LocalState } from '@/lib/types'

type Props = {
  local: LocalState
  run: (action: Promise<unknown>) => void
  setNotice: (text: string) => void
}

export default function Settings({ local, run, setNotice }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)

  const exportList = () => {
    const blob = new Blob([JSON.stringify(createBackup(local), null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `yt-playlist-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  const importList = async (file: File) => {
    const backup = parseBackup(await file.text())
    await send('importBackup', { backup })
    const added = backup.order.filter((id) => !local.videos[id]).length
    setNotice(`Imported ${added} new, ${backup.order.length - added} already saved.`)
  }

  return (
    <div className="settings">
      <section>
        <h2>Shortcuts</h2>
        <label>
          Save a thumbnail with
          <select
            value={local.settings.clickModifier}
            onChange={(event) =>
              run(send('setModifier', { clickModifier: event.target.value as ClickModifier }))
            }
          >
            <option value="alt">Alt + click</option>
            <option value="shift">Shift + click</option>
            <option value="alt+shift">Alt + Shift + click</option>
          </select>
        </label>
        <button onClick={() => run(browser.tabs.create({ url: 'chrome://extensions/shortcuts' }))}>
          Change keyboard shortcut
        </button>
      </section>
      <section>
        <h2>Backup</h2>
        <p className="hint">
          Your list is stored only in this browser. Uninstalling the extension deletes it, so export a
          copy first.
        </p>
        <div className="buttons">
          <button onClick={exportList}>Export list</button>
          <button onClick={() => fileInput.current?.click()}>Import list</button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) run(importList(file))
          }}
        />
      </section>
    </div>
  )
}
