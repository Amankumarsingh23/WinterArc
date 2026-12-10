import { describe, expect, it } from 'vitest'
import { localSky } from './local-sky'

describe('local observatory sky', () => {
  it.each([
    [4, 'night'],
    [5, 'dawn'],
    [7, 'dawn'],
    [8, 'daylight'],
    [16, 'daylight'],
    [17, 'dusk'],
    [19, 'dusk'],
    [20, 'night'],
  ])('classifies local hour %s as %s', (hour, phase) => {
    expect(localSky(new Date(2026, 11, 10, hour)).phase).toBe(phase)
  })
  it.each([
    [0, 'winter'],
    [2, 'spring'],
    [6, 'summer'],
    [10, 'autumn'],
    [11, 'winter'],
  ])('changes the seasonal landscape for month %s', (month, season) => {
    expect(localSky(new Date(2026, month, 10, 12)).season).toBe(season)
  })
})
