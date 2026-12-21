import { it, expect, vi } from 'vitest'
import { destinations } from './destinations'
import { composition, editions, initial, loadDesign } from './world-scenes'
it('gives each world three named illustrations and a deterministic rotation without repeated days', () => {
  expect(Object.keys(editions).sort()).toEqual(
    destinations.map((d) => d.id).sort(),
  )
  for (const { id } of destinations) {
    expect(new Set(editions[id].slice(1)).size).toBe(3)
    for (let day = 21500; day < 21600; day++) {
      const plan = composition(id, day, initial)
      expect(composition(id, day, initial)).toEqual(plan)
      expect(composition(id, day + 1, initial).edition).not.toBe(plan.edition)
      expect(composition(id, day, { ...initial, edition: 1 }).edition).toBe(1)
    }
  }
})
it('keeps choices independent and recovers from invalid device settings', () => {
  const store = new Map([
    [
      'atlas.mural.library',
      JSON.stringify({ ...initial, edition: 2, tone: 1 }),
    ],
    ['atlas.mural.cinema', 'bad'],
  ])
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) })
  try {
    expect(loadDesign('library')).toMatchObject({ edition: 2, tone: 1 })
    expect(loadDesign('cinema')).toEqual(initial)
    expect(loadDesign('skills')).toEqual(initial)
  } finally {
    vi.unstubAllGlobals()
  }
})
