# Case study: YT Playlist + Volume Mixer

A Chrome extension that turns a pile of open YouTube tabs into a tagged local playlist, and gives each tab its own volume.

**Status:** working version 0.1.0, not published to the Chrome Web Store
**Stack:** Manifest V3, WXT, React 19, TypeScript, Vitest

## The problem

Open tabs often serve as a "watch later" list. They are hard to organize, and closing one loses your place. When several play at once, such as music behind a tutorial, balancing them means visiting each tab.

The goal was to make saving a video quick enough to replace leaving the tab open, and to control every YouTube tab from one place. It also had to work without an account or a server.

## The solution

- **Save from anywhere:** a shortcut, a right-click, or Alt + click on a thumbnail.
- **Clear the tabs:** one button saves every open video and closes the tabs, with undo.
- **Pick up again:** the side panel keeps the order, tags and position, and plays the next video automatically.
- **Mix the sound:** each video tab has its own slider, and a tag can carry a default volume.

## How it works

```
Side panel (React) ──messages──▶ Background worker ──▶ Chrome storage
                                   ▲          │
                       progress,   │          │  volume,
                       saves       │          ▼  notifications
                                 YouTube content script
```

The side panel and the YouTube script never write storage themselves. They send typed messages to the background worker, which makes every change. The side panel redraws when storage changes.

The rules for playlists, volume and backups are plain functions with no browser calls, so they can be tested without Chrome.

## Challenges

### Several tabs saving at once

Each playing tab reports progress every five seconds. If two tabs read the list, change it and write it back together, one update is lost.

**Solution:** only the background worker writes, and its updates run one at a time through a queue.

### YouTube changes the address before the video

YouTube moves between videos without reloading the page, and the address changes before the player does. For a moment, progress from the old video could be saved against the new one.

**Solution:** the script compares the address with the video ID YouTube has set on its watch page, and ignores progress until they match.

### Ads look like videos

Ads play in the same player. An ad ending could mark a video as watched and skip to the next one.

**Solution:** progress is ignored while the player is marked as showing an ad. Because that marker can disappear just before the ad's end event, the script also checks that the length matches the real video.

### Closing tabs safely

Looking up titles takes time, and a tab can start playing or come into view in the meantime.

**Solution:** tabs are checked again just before closing. Any that are playing sound, pinned, in view, or now on another video stay open. Undo restores the closed ones at their saved position.

### Removing the video that is playing

Autoplay finds the next video from the current one's place in the list. Removing the current video loses that place.

**Solution:** the next video is remembered at the moment of removal.

## Key decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| Store everything locally | No account, server or running cost | No sync between profiles or computers |
| First tag sets the volume | Videos can have many tags without conflicting volumes | Tag order matters |
| Reuse the channel's last tags | Less tagging by hand | A one-off tag carries over to that channel's next video |
| Leave YouTube's volume alone by default | Installing the extension changes nothing unexpectedly | The mixer must check for changes every two seconds |
| Keep watched videos until removed | Nothing disappears by itself | The list needs occasional cleaning |

The volume default changed during the build: the first plan set every tab to 100% unless told otherwise, which would have overridden the level already chosen in YouTube.

## Result

All the planned features are built, in about 1,650 lines of code plus tests. The type check and all 32 unit tests pass. They cover playlist, volume, backup and YouTube link logic.

There are no usage figures yet, and no automated tests in a real browser. The YouTube script also relies on YouTube's page structure, so a redesign could break progress tracking or volume control.

## What's next

- Automated browser tests for the YouTube script
- Group the mixer by window, with a button to jump to a tab
- A small local helper app to share the list across Chrome profiles, if export and import proves too slow
