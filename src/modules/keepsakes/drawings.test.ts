import { createHash } from 'node:crypto'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { lights, scenes, seasons, type Composition } from '../../core/keepsake-schema'
import { anotherPath, blank } from './compose'
import { inkPixels } from './ink'
import { Scene } from './Scenes'
import { shareable, type Part } from './share'
import { drawingFor, moonOn, subjectsOf, surprise } from './subjects'

const day = (date: string, ...worlds: Composition['leaves'][number]['items'][number]['world'][]): Composition => {
  const c = blank('Portrait', { type: 'day' }, [date])
  return { ...c, title: 'A day', leaves: [{ ...c.leaves[0], items: worlds.map((world, i) => ({ key: 'k' + i, table: 'books', id: 'b' + i, world, kind: 'Entry ' + i })) }] }
}
const figures = [{ metric: 'library.pages@1', label: 'Pages read', value: 20 }]
const markup = (name: Composition['scene'], art?: Composition['art'], shown = figures) => renderToStaticMarkup(createElement(Scene, { name, art, figures: shown }))

describe('which drawing a page begins with', () => {
  it('follows what is on the page, and otherwise the date', () => {
    expect(subjectsOf(day('2026-12-17', 'Library', 'Cinema', 'Library', 'Journal'))).toEqual(['Reading', 'Cinema'])
    expect(drawingFor(day('2026-12-17', 'Cinema')).scene).toBe('Cinema')
    // Personal worlds suggest nothing.
    expect(subjectsOf(day('2026-12-17', 'Journal', 'Career', 'Inner Circle', 'Vitality'))).toEqual([])
    const quiet = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'].map((d) => drawingFor(day(d)).scene)
    expect(new Set(quiet).size).toBe(6)
  })
  it('is the same every time for one day, and another one for another page of that day', () => {
    const c = day('2026-12-17', 'Library'), turns = [[], ['Reading'], ['Reading', 'Sea'], ['Reading', 'Sea', 'Night']].map((kept) => drawingFor(c, kept as Composition['scene'][]))
    expect(drawingFor(c)).toEqual(turns[0])
    expect(new Set(turns.map((t) => JSON.stringify(t))).size).toBe(4)
    expect(turns[0].scene).toBe('Reading')
    expect(turns[1].scene).not.toBe('Reading')
    // A film added after a first portrait was kept still gets its cinema, and so does a day whose first page showed a photograph.
    for (const kept of [['Window'], ['Reading'], [undefined]] as const) expect(drawingFor(day('2026-12-17', 'Cinema'), kept).scene).toBe('Cinema')
    expect(drawingFor(day('2026-12-17', 'Library', 'Cinema'), ['Reading']).scene).toBe('Cinema')
    for (const date of ['1969-12-31', '1998-03', '1998', '']) expect(scenes).toContain(drawingFor(day(date)).scene)
  })
  it('knows the season by month and the real moon by date', () => {
    expect(['2026-01-10', '2026-04-10', '2026-06-10', '2026-08-10', '2026-11-10'].map((d) => drawingFor(day(d)).art.season)).toEqual(['Winter', 'Spring', 'Summer', 'Monsoon', 'Autumn'])
    // Solar eclipses happen at a new moon and lunar eclipses at a full one.
    expect(['2009-07-22', '2017-08-21', '2024-04-08'].map(moonOn)).toEqual([0, 0, 0])
    expect(['1968-04-13', '2018-07-27', '2025-03-14'].map(moonOn)).toEqual([4, 4, 4])
  })
  it('surprises only with what suits the page, and weaves a pattern only from figures', () => {
    let n = 0
    const random = () => ((n += 0.0371) % 1), c = day('2026-12-17', 'Cinema')
    const seen = new Set(Array.from({ length: 300 }, () => surprise({ ...c, scene: 'Hills' }, random).scene))
    expect(seen).toContain('Cinema')
    for (const scene of ['Hills', 'Pattern', 'Reading', 'None']) expect(seen).not.toContain(scene)
    const withFigures = { ...c, leaves: [{ ...c.leaves[0], figures }] }
    expect(new Set(Array.from({ length: 300 }, () => surprise(withFigures, random).scene))).toContain('Pattern')
  })
})

describe('the drawings', () => {
  it('keeps the first four exactly as they were, for pages kept before drawings varied', () => {
    const marks = (['Hills', 'Sea', 'Window', 'Night'] as const).map((name) => createHash('sha256').update(markup(name)).digest('hex').slice(0, 16))
    expect(marks).toEqual(['7831580e4b44ae84', '13fccb4fb07ab68c', '80f925e5fdb1965a', '9a7d94ce2a4678da'])
  })
  it.each(scenes.filter((s) => s !== 'None'))('draws %s in every season and light without a fault, the same each time', (name) => {
      for (const season of seasons)
        for (const light of lights) {
          const art = { season, light, moon: (name.length + light.length) % 8, seed: name.length * 7919 + season.length * 104729 }
          const drawn = markup(name, art)
          expect(drawn).not.toMatch(/NaN|undefined|Infinity/)
          expect(drawn.length).toBeLessThan(90_000)
          // Drawing twice doubles the work, so one light in each season is enough.
          if (light === 'Dusk') expect(markup(name, art)).toBe(drawn)
        }
  })
  it('changes with its number', () => {
    const art = { season: 'Summer', light: 'Day', moon: 3, seed: 5 } as const
    expect(markup('Hills', { ...art, seed: 6 })).not.toBe(markup('Hills', art))
    expect(markup('None', art)).toBe('')
  })
  it('weaves a small figure as exactly that many stitches', () => {
    const art = { season: 'Summer', light: 'Day', moon: 3, seed: 5 } as const
    const stitches = (value: number) => markup('Pattern', art, [{ ...figures[0], value }]).split('vector-effect').length - 1
    // One figure fills three bands.
    expect([stitches(7), stitches(20), stitches(0)]).toEqual([21, 60, 3])
    expect(stitches(40_000)).toBeLessThan(180)
  })
})

it('prints a photograph in four inks: dark stays dark, light stays light, and colour is gone', () => {
  const size = 64, data = new Uint8ClampedArray(size * size * 4)
  for (let i = 0; i < size * size; i++) data.set(i % size < size / 2 ? [90, 10, 10, 255] : [210, 255, 210, 255], i * 4)
  inkPixels(data, size, size)
  const mean = (from: number) => { let sum = 0; for (let y = 0; y < size; y++) for (let x = from; x < from + 32; x++) sum += data[(y * size + x) * 4 + 1]; return sum / (size * 32) }
  expect(mean(0)).toBeLessThan(70)
  expect(mean(32)).toBeGreaterThan(225)
  expect([...data].filter((_, i) => i % 4 === 3).every((a) => a === 255)).toBe(true)
})

it('never lets the drawing on a shared copy tell what was left out of it', () => {
  const part = (id: string): Part => ({ id, group: 'Records', label: id, state: 'ready' })
  const row: Composition = { ...day('2026-12-17', 'Library', 'Cinema'), scene: 'Cinema', art: drawingFor(day('2026-12-17')).art }
  const parts = [part('item:0:k0'), part('item:0:k1'), part('title')]
  expect(shareable(row, parts, new Set(['item:0:k0', 'item:0:k1'])).scene).toBe('Cinema')
  // The film was left out, so the cinema goes too, also when the title stays.
  expect(shareable(row, parts, new Set(['item:0:k0', 'title'])).scene).toBe('Reading')
  expect(shareable(row, parts, new Set()).scene).toBe(drawingFor(day('2026-12-17')).scene)
  expect(shareable({ ...row, scene: 'Pattern' }, parts, new Set()).scene).not.toBe('Pattern')
  const card: Composition = { ...blank('Postcard', { type: 'film', table: 'media', id: 'm1' }, ['2026-12-17']), title: 'A film', scene: 'Cinema', art: row.art, design: 'Engraving' }
  expect([new Set(['title']), new Set<string>()].map((ticks) => shareable(card, [part('title')], ticks).scene === 'Cinema')).toEqual([true, false])
})

it('opens the studio again for the same day or the same thing', () => {
  expect(anotherPath(day('2026-12-17'))).toBe('/atlas/keepsakes/portrait?date=2026-12-17')
  expect(anotherPath(blank('Postcard', { type: 'journey', table: 'journeys', id: 'a b' }, ['2026-12-17']))).toBe('/atlas/keepsakes/postcard?from=journey&id=a%20b')
  expect(anotherPath(blank('Postcard', { type: 'day' }, ['2026-12-17']))).toBe('/atlas/keepsakes/postcard?date=2026-12-17')
})
