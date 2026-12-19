import type { Art } from '../../core/keepsake-schema'
import { mix } from '../keepsakes/lines'

/**
 * The look of an edition in each light. Colours are stated once and then corrected: words always reach a contrast
 * of 4.5 and the line reaches 3 against the wall they are on. `style.test.ts` checks every combination.
 */
export const editions = [
  { id: 'almanac', name: 'Almanac', about: 'Archival paper, engraved lines and an astronomer’s dial' },
  { id: 'exhibition', name: 'Exhibition', about: 'White walls, large photographs, small captions and much air' },
] as const
export type EditionId = (typeof editions)[number]['id']
export const isEdition = (v: string | null): v is EditionId => editions.some((e) => e.id === v)
export const lights = ['Dawn', 'Noon', 'Dusk', 'Midnight', 'First light'] as const
export type Light = (typeof lights)[number]
export type Season = Art['season']
export type Tones = {
  edition: EditionId
  light: Light
  dark: boolean
  /** The wall, and a second surface on it. */
  ground: string
  sheet: string
  ink: string
  quiet: string
  faint: string
  line: string
  lamp: string
  seasons: Record<Season, string>
}
const channel = (hex: string, i: number) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
const luminance = (hex: string) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5)
export const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
/** The colour itself when it can be read on every one of these surfaces, and otherwise the nearest darker or lighter one that can. */
export function readable(colour: string, on: readonly string[], least: number) {
  const worst = (c: string) => Math.min(...on.map((g) => contrast(c, g)))
  const end = worst('#000000') > worst('#ffffff') ? '#000000' : '#ffffff'
  for (let t = 0; t < 1; t += 0.05) { const c = mix(colour, end, t); if (worst(c) >= least) return c }
  return end
}
type Raw = Pick<Tones, 'ground' | 'sheet' | 'ink' | 'quiet' | 'faint' | 'line' | 'lamp'>
const walls: Record<EditionId, Record<Light, Raw>> = {
  almanac: {
    Dawn: { ground: '#f5e4cf', sheet: '#fbf1e1', ink: '#2b2622', quiet: '#655546', faint: '#d3b893', line: '#a8391f', lamp: '#e2a53a' },
    Noon: { ground: '#f6efdd', sheet: '#fdf8ec', ink: '#26282b', quiet: '#5d564a', faint: '#d5c8a8', line: '#a8391f', lamp: '#e2a53a' },
    Dusk: { ground: '#e3a273', sheet: '#f1dcc0', ink: '#2b1a1c', quiet: '#4b2b28', faint: '#a85f4b', line: '#8a1f17', lamp: '#ffd277' },
    Midnight: { ground: '#17212f', sheet: '#22303f', ink: '#f2e8d3', quiet: '#c2bba9', faint: '#3d5068', line: '#f0714f', lamp: '#f3c969' },
    'First light': { ground: '#e8ebe6', sheet: '#f6f6f0', ink: '#26303a', quiet: '#56616a', faint: '#c0c9c6', line: '#a8391f', lamp: '#e2a53a' },
  },
  exhibition: {
    Dawn: { ground: '#faf5f2', sheet: '#ffffff', ink: '#191919', quiet: '#6a6461', faint: '#dcd3ce', line: '#e0371f', lamp: '#ffe9c2' },
    Noon: { ground: '#fcfcfa', sheet: '#ffffff', ink: '#191919', quiet: '#666666', faint: '#d8d8d4', line: '#e0371f', lamp: '#fff3d6' },
    Dusk: { ground: '#ebe3dc', sheet: '#f6f1ec', ink: '#1d1918', quiet: '#625954', faint: '#c9bcb2', line: '#d8321c', lamp: '#ffdc9c' },
    Midnight: { ground: '#1a1a1c', sheet: '#f3efe6', ink: '#f4f2ee', quiet: '#aaa7a2', faint: '#3b3b3f', line: '#ff5b43', lamp: '#ffdc9c' },
    'First light': { ground: '#f1f4f5', sheet: '#ffffff', ink: '#191c1e', quiet: '#62686c', faint: '#d0d6d9', line: '#e0371f', lamp: '#ffe9c2' },
  },
}
const seasons: Record<Season, string> = { Winter: '#5d7f92', Spring: '#c56f70', Summer: '#c9922e', Monsoon: '#3c7466', Autumn: '#b2542b' }
export function tonesOf(edition: EditionId, light: Light): Tones {
  const raw = walls[edition][light], dark = light === 'Midnight', on = [raw.ground]
  return {
    ...raw, edition, light, dark, ink: readable(raw.ink, on, 7), quiet: readable(raw.quiet, on, 4.5), line: readable(raw.line, on, 3),
    seasons: Object.fromEntries(Object.entries(seasons).map(([k, c]) => [k, readable(c, on, 3)])) as Tones['seasons'],
  }
}
/**
 * The light belongs to a place in the walk and not to a chapter: dawn at the start, then noon, dusk and midnight,
 * and first light for the last. Two neighbours may share a light. Their materials still differ.
 */
export const lightAt = (i: number, count: number): Light => (i === 0 ? 'Dawn' : i === count - 1 ? 'First light' : lights[1 + Math.min(2, Math.floor(((i - 1) / Math.max(1, count - 2)) * 3))])
