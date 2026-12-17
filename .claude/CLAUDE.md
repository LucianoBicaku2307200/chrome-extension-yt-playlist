# Project Context — chrome-extension-yt-playlist

## Last Updated
2026-12-17

## Stack
Chrome extension (Manifest V3), WXT 0.21, React 19, TypeScript 7 strict, Vitest, @dnd-kit. Plain CSS. No Next.js, no shadcn.

## Codebase Conventions
- File naming: `lib/` camelCase, `components/` PascalCase (default export), `entrypoints/` per WXT
- Variables/functions camelCase; constants UPPER_SNAKE; CSS classes short kebab-case
- 2 spaces, single quotes, no semicolons, `@/` import alias (relative inside `lib/` and `tests/`)
- Only `entrypoints/background.ts` writes storage, via `updateLocal` / `updateSession` (queued)
- UI and content script change state only through typed `send()` in `lib/messages.ts`
- State changes are pure functions in `lib/playlist.ts`, `lib/volume.ts`, `lib/backup.ts`, with unit tests
- Player facts: `ytd-watch-flexy[video-id]` tells which video is loaded; `a.ytp-title-link` href is empty on youtube.com
- Chrome sets body to 75% font size on extension pages; overridden in `style.css`

## Commands
`npm run dev` · `npm test` · `npm run compile` · `npm run build` → load `.output/chrome-mv3` unpacked

## Active Skills
grilling, tech-detector, codebase-reader, nextjs (mostly not applicable), caveman

## Plan History
### Playlist + volume mixer v1 — 2026-12-17
Goal: save YouTube videos to a local tagged list with autoplay and progress, and control volume per YouTube tab.
Deliverables:
- Save by shortcut, right-click, Alt+click; save and close open tabs, with undo
- Side panel: playlist, mixer, settings (export/import)
Decisions:
- Many tags per video, first is primary and sets volume; new saves inherit the channel's tags
- Autoplay follows whole list, including watched videos; watched stay until removed by hand
- Tab volume is temporary; tag volumes are saved separately
- Changed from plan: with no tab or tag level set, YouTube's own volume is left alone instead of forced to 100%
- Changed from plan: thumbnail URL derived from video ID, not stored
Files touched: wxt.config.ts, entrypoints/, components/, lib/, tests/, public/icon/
