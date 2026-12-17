# YT Playlist + Volume Mixer

A Chrome extension that saves YouTube videos to a local, tagged playlist and sets the volume of each YouTube tab separately. No account or server: the list is stored in your browser.

## Features

**Playlist**
- Save the current video, or any video from its thumbnail, without opening it
- Save every open YouTube video at once and close the tabs, with undo
- Tag videos, filter by tag, and drag to reorder
- Resume where you left off; videos are marked watched at 95%
- Autoplay the next video in the list

**Volume mixer**
- A volume slider and mute button for each open YouTube video tab, across all windows
- Default volume per tag, for example quieter for `music`

**Backup**
- Export and import the list as JSON

## Install

Requires Node.js and Chrome 120 or newer.

```sh
npm install
npm run build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select `.output/chrome-mv3`.
3. Click the extension's icon to open the side panel.

## Usage

### Saving videos

| Action | Result |
| --- | --- |
| `Alt+Shift+S` | Save the current video |
| `Alt` + click a thumbnail | Save that video |
| Right-click a page or video link | Save, or save straight to a tag |
| **Save and close open tabs** | Save all open videos, then close their tabs |

**Save and close open tabs** keeps a tab open if it is playing sound, pinned, or the one in view in its window.

You can change the click modifier and keyboard shortcut in **Settings**.

### Playing videos

Click a video to play it in the player tab, or `Ctrl`/`Cmd` + click for a separate tab. Autoplay applies to videos started from the side panel. It follows the whole list, even when a tag filter is on, and includes watched videos.

### Tags and volume

A video's first tag (★) is its primary tag. New videos get the tags last used for the same channel.

The volume comes from the first of these that is set:

1. The tab's own level, which lasts until the tab closes
2. The default for the video's primary tag
3. YouTube's own volume

### Importing

Importing merges the file into your list. If a video is already saved, your current version is kept. The click modifier setting is not part of the backup.

## Limits

- Each Chrome profile has its own playlist and mixer. Use export and import to copy a list between them.
- The mixer and **Save and close open tabs** skip incognito tabs.
- Progress is not tracked for live streams.
- Uninstalling the extension deletes the list, so export it first.

## Privacy

The extension has no analytics and no server. It contacts YouTube to look up titles and channels (`youtube.com/oembed`) and to load thumbnails (`i.ytimg.com`).

| Permission | Used for |
| --- | --- |
| `storage` | Keeping the list and settings |
| `tabs` | Finding, opening and closing YouTube tabs |
| `sidePanel` | Showing the interface |
| `contextMenus` | The right-click save options |
| `scripting` | Starting in YouTube tabs that were open before install |
| Access to `youtube.com` | Tracking progress, setting volume, saving from thumbnails |

## Development

```sh
npm run dev      # run with live reload
npm test         # unit tests
npm run compile  # type check
npm run build    # production build
```

Built with [WXT](https://wxt.dev), React, TypeScript, dnd-kit and Vitest.

```
entrypoints/
  background.ts         the only code that writes storage; handles all messages
  youtube.content.ts    runs on YouTube: progress, volume, click to save
  sidepanel/            React app
components/             side panel views
lib/                    playlist, volume and backup logic, storage, messages
tests/                  unit tests for lib/
```

The design decisions are explained in [casestudy.md](casestudy.md).
