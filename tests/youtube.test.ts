import { expect, test } from 'vitest'
import { parseVideoId, watchUrl, withPosition } from '../lib/youtube'

const ID = 'dQw4w9WgXcQ'

test.each([
  `https://www.youtube.com/watch?v=${ID}`,
  `https://www.youtube.com/watch?list=PL1&v=${ID}&t=30s`,
  `https://m.youtube.com/watch?v=${ID}`,
  `https://music.youtube.com/watch?v=${ID}`,
  `https://youtu.be/${ID}?si=abc`,
  `https://www.youtube.com/shorts/${ID}`,
  `https://www.youtube.com/live/${ID}`,
  `https://www.youtube.com/embed/${ID}`,
])('reads the id from %s', (url) => expect(parseVideoId(url)).toBe(ID))

test.each([
  undefined,
  'not a url',
  'https://www.youtube.com/',
  'https://www.youtube.com/@channel',
  'https://www.youtube.com/watch?v=short',
  `https://notyoutube.com/watch?v=${ID}`,
])('rejects %s', (url) => expect(parseVideoId(url)).toBeNull())

test('resume links', () => {
  expect(watchUrl(ID)).toBe(`https://www.youtube.com/watch?v=${ID}`)
  expect(watchUrl(ID, 61.8)).toBe(`https://www.youtube.com/watch?v=${ID}&t=61s`)
  expect(withPosition(`https://www.youtube.com/watch?v=${ID}&t=5s`, 90)).toContain('t=90s')
  expect(withPosition(`https://www.youtube.com/shorts/${ID}`, 9)).not.toContain('t=')
})
