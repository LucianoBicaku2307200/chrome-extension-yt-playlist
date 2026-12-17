import { expect, test } from 'vitest'
import { resolveVolume } from '../lib/volume'

test('tab level beats tag level; otherwise YouTube is left alone', () => {
  expect(resolveVolume(0, 'Music', { Music: 0.3 })).toBe(0)
  expect(resolveVolume(undefined, 'Music', { Music: 0.3 })).toBe(0.3)
  expect(resolveVolume(undefined, 'Other', { Music: 0.3 })).toBeNull()
  expect(resolveVolume(undefined, 'constructor', {})).toBeNull()
  expect(resolveVolume(undefined, undefined, { Music: 0.3 })).toBeNull()
})
