export function localSky(date: Date) {
  const hour = date.getHours()
  const month = date.getMonth()
  const season = ['winter', 'spring', 'summer', 'autumn'][
    Math.floor(((month + 1) % 12) / 3)
  ]
  if (hour >= 5 && hour < 8)
    return { phase: 'dawn', greeting: 'Good morning', season }
  if (hour >= 8 && hour < 17)
    return {
      phase: 'daylight',
      greeting: hour < 12 ? 'Good morning' : 'Good afternoon',
      season,
    }
  if (hour >= 17 && hour < 20)
    return { phase: 'dusk', greeting: 'Good evening', season }
  return { phase: 'night', greeting: 'Good evening', season }
}

import { moonOn } from '../core/moon'

// Approximate local sunrise by month, with sunset mirrored around 12:20.
export function windowLight(date: Date) {
  const stamp = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  const day = stamp / 86400000
  const t = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
  const rise = [7, 6.8, 6.4, 5.9, 5.5, 5.4, 5.6, 5.8, 6, 6.2, 6.5, 6.9][
    date.getMonth()
  ]
  const set = 24 + 2 / 3 - rise
  const distance = Math.min(t - rise, set - t)
  const night = distance < 0
  const progress = night
    ? ((t - set + 24) % 24) / (24 - set + rise)
    : (t - rise) / (set - rise)
  const clamp = (n: number) => Math.min(1, Math.max(0, n))
  const dark = clamp(-distance / 1.4)
  const mix = (a: string, b: string) =>
    `color-mix(in srgb, color-mix(in srgb, ${a}, ${b} ${100 * clamp(distance / 2)}%), #101e39 ${dark * 100}%)`
  const phase = moonOn(
    new Date(stamp - (t < rise ? 86400000 : 0)).toISOString().slice(0, 10),
  )
  const cosine = Math.cos((phase * Math.PI) / 4)
  const sweep = phase <= 4 ? 1 : 0
  return {
    day,
    night,
    dark,
    visibility: clamp(Math.abs(distance) * 4) * (night && phase === 0 ? 0 : 1),
    x: 202 + 286 * progress,
    y: 131 - 65 * Math.sin(Math.PI * progress),
    moon: `M0 -22A22 22 0 0 ${sweep} 0 22 A${22 * Math.abs(cosine)} 22 0 0 ${cosine < 0 ? sweep : 1 - sweep} 0 -22Z`,
    colors: {
      '--sky-high': mix(t < 12 ? '#766688' : '#44436a', '#407b9a'),
      '--sky-low': `color-mix(in srgb, ${mix(t < 12 ? '#ffc89b' : '#ff9664', '#d3e6dc')}, #547791 ${dark * 70}%)`,
      '--sky-mountain': `color-mix(in srgb, ${mix('#856e83', '#7795a1')}, #526181 ${dark * 55}%)`,
      '--sky-hills': mix('#52465b', '#597673'),
    },
  }
}
