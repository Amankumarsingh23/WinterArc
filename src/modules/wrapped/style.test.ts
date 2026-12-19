import { describe, expect, it } from 'vitest'
import { chapterIds, endsOf, glide, heightAt, houseLine, roadLine, wheelLine, type ChapterId } from './line'
import { contrast, editions, lightAt, lights, readable, tonesOf } from './style'

describe('the unbroken line', () => {
  const shuffles = (list: readonly ChapterId[]) => Array.from({ length: 300 }, (_, k) => [...list].map((id, i) => ({ id, at: Math.sin((i + 1) * (k + 1) * 12.9898) })).sort((a, b) => a.at - b.at).map((x) => x.id).slice(0, 2 + (k % 8)))
  it('enters every chapter where the one before let it go, in any order', () => {
    for (const order of [chapterIds, ...shuffles(chapterIds)]) {
      const ends = endsOf(order)
      ends.slice(1).forEach((e, i) => expect(e.enter).toBe(ends[i].leave))
    }
  })
  it('is drawn from one edge of the wall to the other at exactly those heights', () => {
    const wall = { w: 1000, h: 800 }, ends = { enter: 0.3, leave: 0.65 }
    const house = (sills: number[]) => houseLine(wall, ends, { left: 300, right: 900, sills, ground: 720, bend: 10 })
    for (const d of [wheelLine(wall, ends, { x: 600, y: 400, r: 300 }), house([300, 450, 600]), house([300, 400, 500, 600]), roadLine([{ x: 0, y: 240 }, { x: 400, y: 500 }, { x: 1000, y: 520 }])]) {
      expect(d.startsWith('M0 240C')).toBe(true)
      expect(d.endsWith(' 1000 520')).toBe(true)
      // One stroke: the pen is put down once and never lifted.
      expect(d.match(/M/g)).toHaveLength(1)
    }
  })
  it('knows how high the road is, so that landmarks stand on it', () => {
    const road = [{ x: 0, y: 100 }, { x: 200, y: 300 }, { x: 600, y: 100 }]
    expect(glide(0, 100, 200, 300)).toBe('C100 100 100 300 200 300')
    expect([0, 100, 200, 400, 600].map((x) => Math.round(heightAt(road, x)))).toEqual([100, 200, 300, 200, 100])
  })
})

describe('every edition in every light', () => {
  it('can be read', () => {
    for (const { id } of editions) for (const light of lights) {
      const t = tonesOf(id, light)
      expect(contrast(t.ink, t.ground), id + light).toBeGreaterThanOrEqual(7)
      expect(contrast(t.quiet, t.ground), id + light).toBeGreaterThanOrEqual(4.5)
      for (const c of [t.line, ...Object.values(t.seasons)]) expect(contrast(c, t.ground), id + light + c).toBeGreaterThanOrEqual(3)
    }
  })
  it('corrects a colour that cannot be read and leaves one that can', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21)
    expect(readable('#222222', ['#ffffff'], 4.5)).toBe('#222222')
    expect(contrast(readable('#eeeeaa', ['#ffffff'], 4.5), '#ffffff')).toBeGreaterThanOrEqual(4.5)
    expect(contrast(readable('#333333', ['#101010'], 4.5), '#101010')).toBeGreaterThanOrEqual(4.5)
  })
  it('goes from dawn to first light, truly dark at night and truly light by day', () => {
    expect(chapterIds.map((_, i) => lightAt(i, 9))).toEqual(['Dawn', 'Noon', 'Noon', 'Noon', 'Dusk', 'Dusk', 'Midnight', 'Midnight', 'First light'])
    for (const { id } of editions) {
      expect(contrast(tonesOf(id, 'Midnight').ground, '#ffffff')).toBeGreaterThan(14)
      for (const light of ['Dawn', 'Noon', 'First light'] as const) expect(contrast(tonesOf(id, light).ground, '#ffffff')).toBeLessThan(1.3)
    }
  })
})
