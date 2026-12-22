import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { it, expect, vi } from 'vitest'
import { arrange, defaults, readStudy, saveStudy } from './study'
import { windowLight } from './local-sky'
import { moonOn } from '../core/moon'
import { signals, permitted } from './desk-signals'

it('rotates without repeats across years and honors pins', () => {
  const combos = new Set<string>()
  for (let n = 21000; n < 22600; n++) {
    const a = arrange(n, defaults),
      b = arrange(n + 1, defaults)
    expect(a.view).not.toBe(b.view)
    expect(a.room).not.toBe(b.room)
    combos.add([a.room, a.view, a.layout].join())
    expect(arrange(n, { ...defaults, view: 4, room: 2 })).toMatchObject({
      view: 4,
      room: 2,
    })
  }
  expect(combos.size).toBeGreaterThan(90)
})
it('keeps the same landscape for all hours and the evening moon past midnight', () => {
  const at = (h: number, m = 0) => windowLight(new Date(2031, 0, 12, h, m))
  for (let h = 0; h < 24; h++) {
    expect(at(h).day).toBe(at(0).day)
    expect(at(h).dark).toBeGreaterThanOrEqual(0)
    expect(at(h).dark).toBeLessThanOrEqual(1)
  }
  expect(at(12).dark).toBe(0)
  expect(at(0).dark).toBe(1)
  expect(at(23, 59).moon).toBe(at(24).moon)
  expect(Math.abs(at(23, 59).x - at(24).x)).toBeLessThan(1)
  expect(moonOn('2000-01-06')).toBe(0)
  expect(moonOn('2000-01-21')).toBe(4)
})
it('stores only device choices and ignores malformed values', () => {
  const values = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => values.get(k),
    setItem: (k: string, v: string) => values.set(k, v),
  })
  try {
    const choices = {
      ...defaults,
      photo: 'fiction',
      room: 2,
      shape: 1,
      motion: false,
    }
    expect(saveStudy(choices)).toBe(true)
    expect(readStudy()).toEqual(choices)
    values.set('winter-arc-demo', '1')
    expect(readStudy()).toEqual(defaults)
    values.set('atlas.window.v1.demo', '{"view":88,"shape":-1}')
    expect(readStudy()).toEqual(defaults)
  } finally {
    vi.unstubAllGlobals()
  }
})
it('limits the desk to visible recent activity and returns only world keys', async () => {
  const db = new Dexie('imaginary-study')
  db.version(1).stores({
    reading: 'id,date',
    watch: 'id,date',
    memories: 'id,date',
    photoCollections: 'id',
    journeys: 'id,start',
    hobbySessions: 'id,date',
  })
  const today = '2031-05-01',
    day = Date.parse(today) / 86400000
  const row = { date: today, id: 'fiction', title: 'never display' }
  try {
    await db.table('reading').put(row)
    await db.table('watch').put({ ...row, date: '2030-01-01' })
    await db.table('memories').put(row)
    await db
      .table('photoCollections')
      .put({ id: 'fictional album', hidden: true, photos: [row.id] })
    const allowed = [
      'library',
      'memories',
      'cinema',
      'journal',
      'people',
      'health',
      'money',
      'career',
      'letters',
    ]
    expect(permitted(allowed)).toEqual(['library', 'cinema', 'memories'])
    expect(await signals(db, allowed, day)).toEqual(['library'])
    expect(await signals(db, allowed.slice(1), day)).toEqual([])
    await db.table('photoCollections').clear()
    await db.table('watch').put(row)
    await db.table('journeys').put({ ...row, start: today })
    expect(await signals(db, [...allowed, 'explorer'], day)).toEqual([
      'library',
      'cinema',
      'memories',
    ])
  } finally {
    await db.delete()
  }
})
