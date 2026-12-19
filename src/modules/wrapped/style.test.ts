import { describe, expect, it } from 'vitest'
import { bookStyle } from '../../core/yearbook-schema'
import { chapterIds, endsOf, glide, heightAt, houseLine, roadLine, wheelLine, type ChapterId } from './line'
import { contrast, editions, lightAt, lights, locks, palettes, papers, readable, renditions, styleOf, surprise, tonesOf, washOf, type Style } from './style'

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

describe('every combination in every light', () => {
  const every = editions.flatMap(({ id }) => palettes.filter((p) => p.id !== 'photo').flatMap((palette) => papers.map((paper): Style => ({ ...styleOf(id), palette: palette.id, paper: paper.id }))))
  const check = (style: Style, name: string) => {
    for (const light of lights) {
      const t = tonesOf(style, light), at = [name, style.edition, style.palette, style.paper, light].join(' ')
      expect(contrast(t.ink, t.ground), at).toBeGreaterThanOrEqual(7)
      expect(contrast(t.quiet, t.ground), at).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.onSheet, t.sheet), at).toBeGreaterThanOrEqual(7)
      expect(contrast(t.onEarth, t.earth), at).toBeGreaterThanOrEqual(4.5)
      for (const c of [t.line, ...Object.values(t.seasons)]) expect(contrast(c, t.ground), at + c).toBeGreaterThanOrEqual(3)
    }
  }
  it('can be read: six editions, nine palettes, four papers and five lights', () => {
    expect(every).toHaveLength(6 * 9 * 4)
    every.forEach((s) => check(s, ''))
  })
  it('can be read with colours from any photograph', () => {
    // Pictures of one colour, of two, and of noise: the hardest ones for a palette.
    const pictures = [[[250, 250, 250]], [[4, 4, 6]], [[128, 128, 128]], [[250, 240, 60], [255, 255, 255]], [[10, 20, 200], [20, 10, 30]], [[120, 130, 40], [200, 40, 60], [30, 160, 170]]]
    for (const colours of pictures) {
      const data = new Uint8ClampedArray(colours.flatMap((c) => Array.from({ length: 400 }, () => [...c, 255]).flat())), photo = washOf(data)
      expect(washOf(data)).toEqual(photo)
      for (const { id } of editions) check({ ...styleOf(id), palette: 'photo', photo }, JSON.stringify(colours))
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
    for (const { id } of editions) expect(contrast(tonesOf(styleOf(id), 'Midnight').ground, '#ffffff'), id).toBeGreaterThan(12)
    // Night Sky and Cinema are dark houses on purpose. The other four have real days.
    for (const id of ['almanac', 'exhibition', 'monsoon', 'matchbox'] as const) for (const light of ['Dawn', 'Noon', 'First light'] as const) expect(contrast(tonesOf(styleOf(id), light).ground, '#ffffff'), id + light).toBeLessThan(1.5)
  })
  it('keeps the two approved editions exactly as they were approved', () => {
    const a = tonesOf(styleOf('almanac'), 'Dusk'), b = tonesOf(styleOf('exhibition'), 'Dawn')
    expect([a.ground, a.sheet, a.ink, a.line, a.lamp, a.far, a.near, a.earth, a.ruled]).toEqual(['#e3a273', '#f1dcc0', '#2b1a1c', '#8a1f17', '#ffd277', '#8d5560', '#6c4350', '#4a2f35', '#6d3247'])
    expect([b.ground, b.sheet, b.ink, b.line]).toEqual(['#faf5f2', '#ffffff', '#191919', '#e0371f'])
  })
})

describe('surprise me', () => {
  it('changes the style, gives the same answer for the same seed, and never leaves the list of choices', () => {
    for (let seed = 0; seed < 300; seed++) {
      const s = surprise(styleOf('almanac'), new Set(), seed)
      expect(bookStyle.parse(s)).toEqual(s)
      expect(s).toEqual(surprise(styleOf('almanac'), new Set(), seed))
      expect(s.edition).not.toBe('almanac')
      for (const [k, v] of Object.entries(s.renditions)) expect(renditions[k as ChapterId].map((x) => x.id)).toContain(v)
    }
  })
  it('leaves every locked part alone, one at a time and all together', () => {
    const own: Style = { edition: 'monsoon', palette: 'photo', photo: { wash: '#ffffff', deep: '#000000', line: '#aa0000', lamp: '#ffdd88' }, pen: 'thread', letters: 'label', paper: 'cotton', cover: 'cloth', renditions: { mind: 'stack' } }
    for (const lock of locks) for (let seed = 0; seed < 40; seed++) expect(surprise(own, new Set([lock]), seed)[lock]).toEqual(own[lock])
    expect(surprise(own, new Set(locks), 5)).toEqual(own)
    // A palette from a photograph keeps its colours with it.
    expect(surprise(own, new Set(['palette']), 9).photo).toEqual(own.photo)
  })
})
