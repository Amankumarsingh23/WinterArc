import type { Art } from '../../core/keepsake-schema'
import type { BookStyle } from '../../core/yearbook-schema'
import { mix, numbers } from '../keepsakes/lines'
import type { ChapterId } from './line'

/**
 * The look of a retrospective. Colours are stated once and then corrected: words always reach a contrast of 4.5 and
 * the line reaches 3 against everything they stand on. `style.test.ts` checks every edition, palette, paper and light.
 */
export const editions = [
  { id: 'almanac', name: 'Almanac', about: 'Archival paper, engraved lines and an astronomer’s dial' },
  { id: 'exhibition', name: 'Exhibition', about: 'White walls, large photographs, small captions and much air' },
  { id: 'night', name: 'Night Sky', about: 'Deep indigo, fine pale lines and a little gold' },
  { id: 'monsoon', name: 'Monsoon', about: 'Ink washes in wet greens and slates' },
  { id: 'matchbox', name: 'Matchbox', about: 'Flat colour and printed borders, like a matchbox label' },
  { id: 'cinema', name: 'Cinema', about: 'A dark house, marquee light and poster lettering' },
] as const
export type EditionId = (typeof editions)[number]['id']
export const isEdition = (v: string | null): v is EditionId => editions.some((e) => e.id === v)
export const palettes = [
  { id: 'own', name: 'The edition’s own' }, { id: 'madder', name: 'Madder' }, { id: 'indigo', name: 'Indigo' }, { id: 'neem', name: 'Neem' }, { id: 'turmeric', name: 'Turmeric' },
  { id: 'jamun', name: 'Jamun' }, { id: 'peacock', name: 'Peacock' }, { id: 'clay', name: 'Clay' }, { id: 'graphite', name: 'Graphite' }, { id: 'photo', name: 'From a photograph' },
] as const
export type PaletteId = (typeof palettes)[number]['id']
export const pens = [{ id: 'ink', name: 'Engraver’s ink' }, { id: 'brush', name: 'Brush' }, { id: 'thread', name: 'Thread' }, { id: 'chalk', name: 'Chalk' }] as const
export const letterings = [{ id: 'book', name: 'Book serif' }, { id: 'label', name: 'Museum label' }, { id: 'italic', name: 'Italic hand' }, { id: 'poster', name: 'Poster' }] as const
export const papers = [{ id: 'smooth', name: 'Smooth' }, { id: 'laid', name: 'Laid' }, { id: 'cotton', name: 'Cotton' }, { id: 'dark', name: 'Dark' }] as const
export const covers = [
  { id: 'wheel', name: 'The wheel' }, { id: 'photo', name: 'A photograph' }, { id: 'house', name: 'The house' }, { id: 'road', name: 'The road' },
  { id: 'letters', name: 'Lettering only' }, { id: 'cloth', name: 'Plain cloth' },
] as const
export type Style = BookStyle
/** The ways each chapter can be drawn. The first is what an edition uses unless the owner chooses. */
export const renditions: Record<ChapterId, readonly { id: string; name: string }[]> = {
  opening: [{ id: 'auto', name: 'As the edition draws it' }, { id: 'dial', name: 'An engraved dial' }, { id: 'halo', name: 'Only the days' }],
  mind: [{ id: 'auto', name: 'A shelf' }, { id: 'stack', name: 'Stacks' }, { id: 'covers', name: 'A spread of covers' }],
  culture: [{ id: 'auto', name: 'The marquee' }, { id: 'stubs', name: 'Ticket stubs' }, { id: 'posters', name: 'A wall of posters' }],
  made: [{ id: 'auto', name: 'The loom' }, { id: 'quilt', name: 'A quilt' }],
  world: [{ id: 'auto', name: 'Map and stamps' }, { id: 'stamps', name: 'Stamps only' }],
  moments: [{ id: 'auto', name: 'As the edition draws it' }, { id: 'house', name: 'A house at dusk' }, { id: 'wall', name: 'A wall of photographs' }],
  motion: [{ id: 'auto', name: 'Rows of frames' }, { id: 'strip', name: 'One long strip' }],
  road: [{ id: 'auto', name: 'As the edition draws it' }, { id: 'land', name: 'A painted panorama' }, { id: 'strip', name: 'A drawn strip' }],
  letter: [{ id: 'auto', name: 'A sheet under a lamp' }, { id: 'page', name: 'Only the words' }],
}
const traits: Record<EditionId, { plain: boolean; inked: boolean; pen: Style['pen']; letters: Style['letters']; paper: Style['paper']; cover: Style['cover'] }> = {
  almanac: { plain: false, inked: true, pen: 'ink', letters: 'book', paper: 'laid', cover: 'wheel' },
  exhibition: { plain: true, inked: false, pen: 'ink', letters: 'label', paper: 'smooth', cover: 'letters' },
  night: { plain: true, inked: false, pen: 'chalk', letters: 'book', paper: 'smooth', cover: 'wheel' },
  monsoon: { plain: false, inked: true, pen: 'brush', letters: 'italic', paper: 'cotton', cover: 'road' },
  matchbox: { plain: false, inked: true, pen: 'ink', letters: 'poster', paper: 'smooth', cover: 'house' },
  cinema: { plain: false, inked: false, pen: 'ink', letters: 'poster', paper: 'smooth', cover: 'road' },
}
/** An edition as it is meant to be seen, before the owner changes anything. */
export const styleOf = (edition: EditionId): Style => { const { pen, letters, paper, cover } = traits[edition]; return { edition, palette: 'own', pen, letters, paper, cover, renditions: {} } }
export const isInked = (s: Style) => traits[s.edition].inked

export const lights = ['Dawn', 'Noon', 'Dusk', 'Midnight', 'First light'] as const
export type Light = (typeof lights)[number]
export type Season = Art['season']
export type Tones = {
  edition: EditionId
  light: Light
  dark: boolean
  /** Hairlines and air instead of an engraved scene. */
  plain: boolean
  /** The owner chose another palette. */
  tuned: boolean
  pen: Style['pen']
  letters: Style['letters']
  paper: Style['paper']
  /** The wall, and a second surface on it. */
  ground: string
  sheet: string
  ink: string
  quiet: string
  faint: string
  line: string
  lamp: string
  /** Words on `sheet`. */
  onSheet: string
  seasons: Record<Season, string>
  /** Land in a drawn scene from far to near, the ruled sky, and the words that stand on that land. */
  far: string
  near: string
  earth: string
  ruled: string
  onEarth: string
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
const raw = (ground: string, sheet: string, ink: string, quiet: string, faint: string, line: string, lamp: string): Raw => ({ ground, sheet, ink, quiet, faint, line, lamp })
const walls: Record<EditionId, Record<Light, Raw>> = {
  almanac: {
    Dawn: raw('#f5e4cf', '#fbf1e1', '#2b2622', '#655546', '#d3b893', '#a8391f', '#e2a53a'),
    Noon: raw('#f6efdd', '#fdf8ec', '#26282b', '#5d564a', '#d5c8a8', '#a8391f', '#e2a53a'),
    Dusk: raw('#e3a273', '#f1dcc0', '#2b1a1c', '#4b2b28', '#a85f4b', '#8a1f17', '#ffd277'),
    Midnight: raw('#17212f', '#22303f', '#f2e8d3', '#c2bba9', '#3d5068', '#f0714f', '#f3c969'),
    'First light': raw('#e8ebe6', '#f6f6f0', '#26303a', '#56616a', '#c0c9c6', '#a8391f', '#e2a53a'),
  },
  exhibition: {
    Dawn: raw('#faf5f2', '#ffffff', '#191919', '#6a6461', '#dcd3ce', '#e0371f', '#ffe9c2'),
    Noon: raw('#fcfcfa', '#ffffff', '#191919', '#666666', '#d8d8d4', '#e0371f', '#fff3d6'),
    Dusk: raw('#ebe3dc', '#f6f1ec', '#1d1918', '#625954', '#c9bcb2', '#d8321c', '#ffdc9c'),
    Midnight: raw('#1a1a1c', '#f3efe6', '#f4f2ee', '#aaa7a2', '#3b3b3f', '#ff5b43', '#ffdc9c'),
    'First light': raw('#f1f4f5', '#ffffff', '#191c1e', '#62686c', '#d0d6d9', '#e0371f', '#ffe9c2'),
  },
  // The sky pales and deepens, and is always a sky.
  night: {
    Dawn: raw('#343a6b', '#424a80', '#f1eefb', '#cfcbe6', '#5d659c', '#f2b88a', '#f0cd86'),
    Noon: raw('#2a3a72', '#38498a', '#eef1fb', '#c8d0ea', '#53659f', '#f0cd86', '#f0cd86'),
    Dusk: raw('#2c2450', '#3b3168', '#f3ecfa', '#cfc3e0', '#5b4f88', '#f0a58f', '#f0cd86'),
    Midnight: raw('#0d1230', '#181f47', '#eceffc', '#b7bddb', '#333d70', '#f0cd86', '#f0cd86'),
    'First light': raw('#49578c', '#59689e', '#f8f7ff', '#e2e3f5', '#7683b4', '#f7d7a0', '#f7dca0'),
  },
  monsoon: {
    Dawn: raw('#d9e3de', '#eaf0ea', '#1d3034', '#40565a', '#a6bab4', '#9c3f2e', '#e7c36c'),
    Noon: raw('#e6ece4', '#f3f6ee', '#1c3030', '#41574f', '#b3c5b6', '#9c3f2e', '#e7c36c'),
    Dusk: raw('#9fb5b4', '#cfdcd6', '#14282e', '#233d43', '#6e8c8e', '#7d2418', '#f2cf7c'),
    Midnight: raw('#14292f', '#1f3a40', '#e5efe8', '#b0c5bf', '#35565b', '#ee8463', '#f0cd7a'),
    'First light': raw('#e2e9ea', '#f2f6f5', '#1e3138', '#4a5e65', '#b7c7ca', '#9c3f2e', '#e7c36c'),
  },
  matchbox: {
    Dawn: raw('#ffd98a', '#fff3d2', '#2a1620', '#5b2a2a', '#e89b3c', '#c01f2d', '#ffb21f'),
    Noon: raw('#fff0c4', '#fffaea', '#231a2b', '#5a3a36', '#f0bd55', '#c01f2d', '#ffb21f'),
    Dusk: raw('#f0734a', '#ffe3b0', '#2a0d18', '#3c1119', '#b9322f', '#7a0f2b', '#ffd23f'),
    Midnight: raw('#1d2464', '#2d3690', '#fff3d2', '#e8d5ae', '#4d57b8', '#ff6b57', '#ffc52e'),
    'First light': raw('#bfe3dc', '#f0fbf5', '#132a3a', '#2c4a52', '#7dbdb4', '#c01f2d', '#ffb21f'),
  },
  cinema: {
    Dawn: raw('#2b1a1c', '#3d2527', '#fbeedb', '#d9c3ae', '#6b4242', '#ff6a4d', '#ffc861'),
    Noon: raw('#34221d', '#4a312a', '#fdf0dc', '#dcc6b0', '#745044', '#ff6a4d', '#ffc861'),
    Dusk: raw('#24131c', '#3a1f2c', '#fbe9dc', '#d4b9ae', '#643a4b', '#ff7058', '#ffc861'),
    Midnight: raw('#0e0d10', '#1d1b20', '#f7efe2', '#bfb6a9', '#3c3840', '#ff5f45', '#ffc861'),
    'First light': raw('#3b3230', '#51453f', '#fff4e4', '#e0d0bd', '#7c6a60', '#ff8567', '#ffd27c'),
  },
}
/** A wash for day, a depth for night, the line and the lamp. */
type Wash = { wash: string; deep: string; line: string; lamp: string }
const washes: Record<Exclude<PaletteId, 'own' | 'photo'>, Wash> = {
  madder: { wash: '#f2d3c6', deep: '#3a1519', line: '#9e2b25', lamp: '#f0b35a' }, indigo: { wash: '#d3dcea', deep: '#131d3f', line: '#2b4a8f', lamp: '#f0c96e' },
  neem: { wash: '#dbe5c9', deep: '#142a1e', line: '#3f6b2f', lamp: '#ecc65c' }, turmeric: { wash: '#f8e2a6', deep: '#33230c', line: '#b0590f', lamp: '#ffc23d' },
  jamun: { wash: '#e6d3e2', deep: '#2a1336', line: '#7a2d72', lamp: '#f1bd74' }, peacock: { wash: '#c8e4e2', deep: '#0b2b35', line: '#0f6f78', lamp: '#f2c55c' },
  clay: { wash: '#ecd2b8', deep: '#2e1d15', line: '#8c4a25', lamp: '#eab35e' }, graphite: { wash: '#e2e2df', deep: '#191a1c', line: '#3f4247', lamp: '#e9d6a4' },
}
export const swatch = (id: PaletteId) => (id === 'own' || id === 'photo' ? undefined : washes[id])
const seasons: Record<Season, string> = { Winter: '#5d7f92', Spring: '#c56f70', Summer: '#c9922e', Monsoon: '#3c7466', Autumn: '#b2542b' }
/** Between light and dark there is a band on which nothing reads well. A wall that falls into it is moved out, the shorter way. */
function settled(colour: string) {
  const l = luminance(colour), end = l < 0.18 ? '#000000' : '#ffffff'
  for (let t = 0; t <= 1; t += 0.03) { const c = mix(colour, end, t), v = luminance(c); if (v <= 0.099 || v >= 0.305) return c }
  return end
}
const night = (colour: string) => luminance(colour) < 0.18

export function tonesOf(style: Style, light: Light): Tones {
  const { edition } = style, own = walls[edition][light], wash = style.palette === 'photo' ? style.photo : style.palette === 'own' ? undefined : washes[style.palette]
  let base = own
  if (wash) {
    const late = night(own.ground)
    base = {
      ...own, ground: mix(own.ground, late ? wash.deep : wash.wash, 0.62), sheet: mix(own.sheet, night(own.sheet) ? wash.deep : wash.wash, 0.3), lamp: wash.lamp,
      line: late ? mix(wash.line, '#ffffff', 0.35) : wash.line, faint: mix(own.faint, late ? mix(wash.deep, '#ffffff', 0.28) : mix(wash.wash, wash.line, 0.35), 0.7),
    }
  }
  // Dark paper holds the same colours on a nearly black sheet.
  if (style.paper === 'dark' && !night(base.ground))
    base = { ...base, ground: mix(base.ground, '#0f1218', 0.88), sheet: mix(base.ground, '#171b23', 0.8), faint: mix(base.faint, '#0f1218', 0.62), ink: '#f3ece0', quiet: '#c4bcae' }
  base = { ...base, ground: settled(base.ground), sheet: settled(base.sheet) }
  const dark = night(base.ground), { plain } = traits[edition], near = contrast(base.ground, base.sheet) < 3, both = near ? [base.ground, base.sheet] : [base.ground]
  // The two approved editions keep their season colours measured against the wall alone.
  const ink = readable(base.ink, [base.ground], 7), on = edition === 'almanac' || edition === 'exhibition' ? [base.ground] : both
  // The land of the Almanac's own evening was chosen by eye. Every other one follows its wall.
  const dusk = edition === 'almanac' && light === 'Dusk' && !wash && style.paper !== 'dark'
  const earth = dusk ? '#4a2f35' : mix(base.ground, dark ? '#000000' : base.ink, dark ? 0.45 : 0.74)
  return {
    ...base, edition, light, dark, plain, tuned: !!wash, pen: style.pen, letters: style.letters, paper: style.paper, ink, quiet: readable(base.quiet, [base.ground], 4.5), line: readable(base.line, [base.ground], 3),
    onSheet: readable(contrast(ink, base.sheet) >= 7 ? ink : '#1b1b1b', [base.sheet], 7),
    seasons: Object.fromEntries(Object.entries(seasons).map(([k, c]) => [k, readable(wash ? mix(c, wash.line, 0.3) : c, on, 3)])) as Tones['seasons'],
    far: dusk ? '#8d5560' : mix(base.ground, dark ? base.faint : base.ink, dark ? 0.6 : 0.34), near: dusk ? '#6c4350' : mix(base.ground, dark ? base.faint : base.ink, dark ? 0.3 : 0.52),
    earth, ruled: dusk ? '#6d3247' : mix(base.ground, dark ? '#000000' : base.line, 0.5), onEarth: readable('#f6ead2', [earth], 4.5),
  }
}
/**
 * The light belongs to a place in the walk and not to a chapter: dawn at the start, then noon, dusk and midnight,
 * and first light for the last. Two neighbours may share a light. Their materials still differ.
 */
export const lightAt = (i: number, count: number): Light => (i === 0 ? 'Dawn' : i === count - 1 ? 'First light' : lights[1 + Math.min(2, Math.floor(((i - 1) / Math.max(1, count - 2)) * 3))])

/** Every part of a style that can be locked while the rest is shuffled. */
export const locks = ['edition', 'palette', 'pen', 'letters', 'paper', 'cover', 'renditions'] as const
export type Lock = (typeof locks)[number]
/** A new combination. What is locked stays, and a palette or cover from a photograph is never invented. */
export function surprise(style: Style, locked: ReadonlySet<Lock>, seed: number): Style {
  const next = numbers(seed), pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)]
  const edition = locked.has('edition') ? style.edition : pick(editions.filter((e) => e.id !== style.edition)).id, fresh = styleOf(edition)
  const out: Style = {
    ...fresh, palette: next() < 0.4 ? 'own' : pick(palettes.slice(1, -1)).id, pen: pick(pens).id, letters: next() < 0.5 ? fresh.letters : pick(letterings).id, paper: next() < 0.6 ? fresh.paper : pick(papers).id,
    cover: pick(covers.filter((c) => c.id !== 'photo')).id, renditions: Object.fromEntries(Object.entries(renditions).map(([k, v]) => [k, pick(v).id])),
  }
  for (const l of locked) Object.assign(out, { [l]: style[l] })
  return locked.has('palette') && style.photo ? { ...out, photo: style.photo } : out
}
/** Four colours from a picture's own pixels: its commonest tone for the wall, its depth, its strongest colour and its light. */
export function washOf(data: Uint8ClampedArray): Wash {
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>()
  for (let i = 0; i < data.length; i += 4) {
    const key = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5), v = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 }
    v.n++; v.r += data[i]; v.g += data[i + 1]; v.b += data[i + 2]
    bins.set(key, v)
  }
  const hex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
  const all = [...bins.values()].map((v) => { const c = [v.r / v.n, v.g / v.n, v.b / v.n], high = Math.max(...c); return { n: v.n, hex: hex(c), chroma: high - Math.min(...c), bright: high } })
  const best = (score: (v: (typeof all)[number]) => number) => [...all].sort((a, b) => score(b) - score(a) || a.hex.localeCompare(b.hex))[0]?.hex ?? '#777777'
  const strong = best((v) => v.chroma * v.n ** 0.35), common = best((v) => v.n)
  return { wash: mix(mix(common, strong, 0.35), '#ffffff', 0.72), deep: mix(common, '#0c0f16', 0.74), line: mix(strong, '#1a1210', 0.18), lamp: mix(best((v) => v.bright * v.n ** 0.2 + v.chroma), '#ffd27a', 0.45) }
}
