import { isDemoWorkspace } from '../core/workspace-identity'
export const rooms = [
  "Cartographer's Study",
  "Poet's Room",
  "Astronomer's Observatory",
  'Minimal Studio',
]
export const views = [
  'Snow mountains',
  'Fishing harbour',
  'Tea garden',
  'Old city',
  'River ghats',
  'Pine lake',
  'Desert dunes',
  'Hill railway',
]
export const palettes = [
  ['#263a31', '#825632', '#143e32', '#bf985e'],
  ['#854e43', '#ac704d', '#974637', '#e6bb89'],
  ['#192741', '#554048', '#284264', '#bfa271'],
  ['#b7ae95', '#c29567', '#597561', '#f0d5a0'],
]
export const defaults = {
  room: -1,
  view: -1,
  shape: 0,
  tint: -1,
  objects: true,
  motion: true,
  offset: 0,
  photo: '',
  ink: false,
  lamp: -1,
}
export type Choices = typeof defaults
const key = () => 'atlas.window.v1.' + (isDemoWorkspace() ? 'demo' : 'local')
export function readStudy() {
  const result = { ...defaults }
  try {
    const value = JSON.parse(localStorage.getItem(key()) || '{}')
    for (const field of ['motion', 'objects', 'ink'] as const)
      if (typeof value[field] === 'boolean') result[field] = value[field]
    for (const field of [
      'room',
      'view',
      'shape',
      'tint',
      'lamp',
      'offset',
    ] as const) {
      const n = value[field]
      if (
        Number.isSafeInteger(n) &&
        n >= (field === 'shape' || field === 'offset' ? 0 : -1) &&
        n <
          { room: 4, view: 8, shape: 3, tint: 4, lamp: 2, offset: 1000000 }[
            field
          ]
      )
        result[field] = n
    }
    if (typeof value.photo === 'string') result.photo = value.photo
  } catch {
    /* Storage is optional. */
  }
  return result
}
export function saveStudy(value: Choices) {
  try {
    localStorage.setItem(key(), JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function arrange(day: number, c: Choices) {
  const seed = day + c.offset
  const mod = (n: number, m: number) => ((n % m) + m) % m
  // Adjacent eight-day cycles shift by two, keeping their boundary distinct.
  const view = c.view < 0 ? mod(seed * 5 + 2 * Math.floor(seed / 8), 8) : c.view
  const room = c.room < 0 ? mod(seed + Math.floor(seed / 5), 4) : c.room
  const layout = mod(seed * 3 + Math.floor(seed / 7), 6)
  const tone = c.tint < 0 ? room : c.tint
  return {
    seed,
    lamp: c.lamp,
    room,
    view,
    layout,
    palette: palettes[tone],
    flip: layout % 2 === 1,
    variant: Math.floor(layout / 2),
  }
}
export type Study = ReturnType<typeof arrange>
export const shapes = [
  'M72 263V147C72 73 182 20 315 20s243 53 243 127v116Z',
  'M85 263V32H545V263Z',
  'M315 16a166 126 0 1 1 0 252a166 126 0 1 1 0-252',
]
