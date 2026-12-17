import { expect, test } from 'vitest'
import {
  addVideo, allTags, nextForPlayback, nextVideo, playbackAfterRemoval,
  removeVideo, reorder, resumePosition, setProgress, setTags,
} from '../lib/playlist'
import { LOCAL_DEFAULTS } from '../lib/types'

const meta = { title: 'T', channel: 'C', channelUrl: 'https://www.youtube.com/@c' }
const order = ['a', 'b', 'c']

test('new videos go to the end and duplicates are ignored', () => {
  const one = addVideo(LOCAL_DEFAULTS, 'a', meta)
  const two = addVideo(one, 'b', meta)
  expect(two.order).toEqual(['a', 'b'])
  expect(addVideo(two, 'a', meta)).toBe(two)
})

test('future saves from a channel inherit its tags; existing ones do not change', () => {
  let state = addVideo(addVideo(LOCAL_DEFAULTS, 'a', meta), 'b', meta)
  state = setTags(state, 'a', [' Music ', 'Lofi', 'Music', ''])
  state = addVideo(state, 'c', meta)
  expect(state.videos.c?.tags).toEqual(['Music', 'Lofi'])
  expect(state.videos.b?.tags).toEqual([])
  expect(allTags(state.videos)).toEqual(['Lofi', 'Music'])
})

test('unknown channels share no tags', () => {
  const unknown = { ...meta, channelUrl: '' }
  const state = setTags(addVideo(LOCAL_DEFAULTS, 'a', unknown), 'a', ['X'])
  expect(addVideo(state, 'b', unknown).videos.b?.tags).toEqual([])
})

test('a tag picked while saving is primary on new videos, appended on saved ones', () => {
  let state = setTags(addVideo(LOCAL_DEFAULTS, 'a', meta), 'a', ['Music'])
  state = addVideo(state, 'b', meta, 'Live')
  expect(state.videos.b?.tags).toEqual(['Live', 'Music'])
  expect(addVideo(state, 'a', meta, 'Live').videos.a?.tags).toEqual(['Music', 'Live'])
})

test('reorder', () => {
  expect(reorder(order, 'a', 'c')).toEqual(['b', 'c', 'a'])
  expect(reorder(order, 'c', 'a')).toEqual(['c', 'a', 'b'])
  expect(reorder(order, 'x', 'a')).toBe(order)
})

test('next video stops at the end', () => {
  expect(nextVideo(order, 'a')).toBe('b')
  expect(nextVideo(order, 'c')).toBeNull()
  expect(nextVideo(order, 'x')).toBeNull()
})

test('autoplay carries on after the playing video, then its successor, is removed', () => {
  let playback = playbackAfterRemoval(order, { id: 'a' }, 'a')
  expect(nextForPlayback(['b', 'c'], playback)).toBe('b')
  playback = playbackAfterRemoval(['b', 'c'], playback, 'b')
  expect(nextForPlayback(['c'], playback)).toBe('c')
})

test('progress, watched and resume', () => {
  let state = setProgress(addVideo(LOCAL_DEFAULTS, 'a', meta), 'a', 50, 100)
  expect(resumePosition(state.videos.a!)).toBe(50)
  state = setProgress(state, 'a', 96, 100)
  expect(state.videos.a?.watched).toBe(true)
  expect(resumePosition(state.videos.a!)).toBe(0)
  expect(setProgress(state, 'a', 10, 100).videos.a?.watched).toBe(true)
  expect(setProgress(state, 'nope', 1, 2)).toBe(state)
})

test('remove', () => {
  const state = removeVideo(addVideo(LOCAL_DEFAULTS, 'a', meta), 'a')
  expect(state.order).toEqual([])
  expect(state.videos).toEqual({})
})
