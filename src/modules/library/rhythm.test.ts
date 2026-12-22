import { expect, it } from 'vitest'
import type { Session } from './repository'
import { monday, rhythm, speed } from './rhythm'

function session(
  start: string,
  minutes: number,
  pages = 10,
  zone = 'UTC',
): Session {
  const a = Date.parse(start)
  const end = a + minutes * 60000
  return {
    id: start,
    created: start,
    updated: start,
    date: start.slice(0, 10),
    bookId: 'one',
    from: 0,
    to: pages,
    pages,
    chapters: [],
    minutes,
    timing: { start: a, end, intervals: [[a, end]], zone },
  }
}

it('splits local hours at midnight and optionally assigns early hours to the previous weekday', () => {
  const row = session('2026-12-06T18:15:00Z', 45, 12, 'Asia/Kolkata')
  const data = rhythm([row])
  expect(data.grid[6][23]).toBe(15)
  expect(data.grid[0][0]).toBe(30)
  expect(rhythm([row], 4).grid[6][0]).toBe(30)
  expect(data.longest).toBe(45)
  expect(monday(row.date)).toBe('2026-11-30')
  expect(speed(data.bands[3])).toBe(16)
})
it('counts repeated hours and skips missing local hours across daylight saving changes', () => {
  const fall = session('2026-11-01T05:00:00Z', 120, 10, 'America/New_York')
  expect(rhythm([fall]).grid[6][1]).toBe(120)
  const spring = session('2026-03-08T06:30:00Z', 60, 10, 'America/New_York')
  expect(rhythm([spring]).grid[6].slice(1, 4)).toEqual([30, 0, 30])
})
it('distinguishes corrections, date-only time and missing pages without estimating clock hours', () => {
  const a = session('2026-12-07T08:00:00Z', 20)
  const b = { ...a, timing: undefined, minutes: 40 }
  const c = { ...a, minutes: 15, pagesRecorded: false }
  const result = rhythm([a, b, c])
  expect(result.manual).toBe(40)
  expect(result.measured).toBe(35)
  expect(result.median).toBe(20)
  expect(result.corrected).toBe(1)
  expect(result.grid[0][8]).toBe(20)
  expect(speed(result.books.get('one')!)).toBe(20)
  expect(result.fastest).toBeUndefined()
})
it('compares weighted speed only when two time periods have enough observations', () => {
  const a = session('2026-12-07T08:00:00Z', 30, 15)
  const b = session('2026-12-07T22:00:00Z', 60, 20)
  expect(rhythm([a, a, a, b, b]).fastest).toBeUndefined()
  expect(rhythm([a, a, a, b, b, b]).fastest).toBe('Morning')
})
