import { seasonOf } from '../keepsakes/subjects'
import type { ChapterId, Wing } from './line'
import { quietRoad, type Landmark, type Retrospective } from './model'
import type { Season } from './style'

/** How long each chapter's wall is, known before the chapter itself has been opened, so that nothing moves when it is. */
export type Plot = { width: number; parts: { x: number; w: number; season: Season }[]; marks: { l: Landmark; x: number }[] }
/** More than this is listed and not drawn, and the chapter says so. A printed page holds less than a wall. */
export const most = { books: 120, stars: 60, films: 48, works: 18, visits: 24, movements: 96, landmarks: 90 } as const
const printed = { books: 90, stars: 45, films: 21, works: 9, visits: 12, movements: 72, landmarks: 24 } as const
const chapterOf = { books: 'mind', stars: 'mind', films: 'culture', works: 'made', visits: 'world', movements: 'motion', landmarks: 'road' } as const
export const airy = 12
export const atMost = (r: Pick<Retrospective, 'few'>, id: keyof typeof most, page?: boolean): number => Math.min((page ? printed : most)[id], r.few?.includes(chapterOf[id]) ? airy : Infinity)
/** A landmark needs this much road, so that its words never meet the next one's. */
const room = 236
/** How much road each part takes. One with more landmarks takes more, so that none hides another. A book gives it whole pairs of pages. */
export function plot(r: Pick<Retrospective, 'stretches' | 'span' | 'few'>, view: number, calm: boolean, page = false): Plot {
  const phone = view < 700, gap = Math.min(room, view * 0.56), lead = view * (phone ? 0.92 : page ? 0.5 : 0.36), tail = view * 0.14
  const span = view * (phone ? (calm ? 2 : 3) : calm ? 0.9 : 1.8), base = Math.max(58, span / r.stretches.length)
  let left = atMost(r, 'landmarks', page)
  const shown = r.stretches.map((s) => { const own = s.landmarks.slice(0, left); left -= own.length; return own })
  const natural = r.stretches.map((_, i) => Math.max(base, shown[i].length * gap)), sum = natural.reduce((a, b) => a + b, 0)
  const least = shown.reduce((a, s) => a + s.length * gap, 0), width = page ? Math.max(1, Math.ceil((lead + tail + least) / (view * 2))) * view * 2 : Math.round(lead + sum + tail)
  // In a book the empty parts give way first, and the rest is shared out.
  const free = width - lead - tail - least, spare = natural.map((v, i) => v - shown[i].length * gap + 12), all = spare.reduce((a, b) => a + b, 0)
  let x = lead
  const marks: Plot['marks'] = []
  const parts = r.stretches.map(({ part }, k) => {
    const w = page ? shown[k].length * gap + (free * spare[k]) / all : natural[k], from = x
    shown[k].forEach((l, i) => marks.push({ l, x: from + (w * (i + 0.5)) / shown[k].length }))
    x += w
    return { x: from, w, season: seasonOf(part.from) }
  })
  return { width, parts, marks }
}

/**
 * The panels of a chapter, each with its width. In the Journey a wall may be longer than the window, so that nothing
 * on it becomes too small to touch. In a book every panel is one page.
 */
export function panels(id: Wing, r: Retrospective, w: number, h: number, page = false, rendition = 'auto'): number[] {
  const tall = w <= h * 1.05, { books, stars, films, works, cloth, visits, movements } = r.rooms
  const walls = (count: number, each: number) => (page ? w : w * Math.max(1, Math.ceil(count / each)))
  switch (id) {
    case 'road': return [plot(r, w, quietRoad(r), page).width]
    case 'mind': return [...(books.length ? [walls(Math.min(books.length, atMost(r, 'books', page)), tall ? (rendition === 'auto' ? 40 : 9) : rendition === 'auto' ? 70 : 18)] : []), ...(stars.length ? [w] : [])]
    case 'culture': return [walls(Math.min(films.length, atMost(r, 'films', page)), rendition === 'posters' ? (tall ? 4 : 10) : tall ? 10 : 24)]
    case 'made': {
      const many = Math.min(works.length, atMost(r, 'works', page)), cols = many > 3 ? Math.ceil(many / 2) : many, woven = !!cloth.threads.length
      return [...(woven ? [w] : []), ...(many ? [page ? w : Math.round(tall ? w * Math.max(1, cols / 2) : Math.max(woven ? 0 : w, cols * h * 0.31 + w * (woven ? 0.08 : 0.4)))] : [])]
    }
    case 'world': {
      const mapped = rendition !== 'stamps' && visits.some((v) => v.latitude !== undefined), many = Math.min(visits.length, atMost(r, 'visits', page))
      return tall && mapped ? [w, walls(many, 9)] : [tall ? walls(many, 9) : w]
    }
    case 'motion': return [walls(Math.min(movements.length, atMost(r, 'movements', page)), tall ? 24 : 72)]
    default: return [w]
  }
}
export const widthOf = (id: Wing, r: Retrospective, w: number, h: number, page = false, rendition?: string) => panels(id, r, w, h, page, rendition).reduce((a, b) => a + b, 0)

/** A chapter with nothing in it is left out. The opening and the letter are always there. */
export function present(id: ChapterId, r: Retrospective): boolean {
  const { books, stars, films, works, cloth, visits, movements } = r.rooms
  switch (id) {
    case 'mind': return !!(books.length + stars.length)
    case 'culture': return !!films.length
    case 'made': return !!(works.length + cloth.threads.length)
    case 'world': return !!visits.length
    case 'moments': return r.panes.some((p) => p.moment)
    case 'motion': return !!movements.length
    case 'road': return r.undated.length > 0 || r.stretches.some((s) => s.landmarks.length)
    default: return true
  }
}
/** The chapters in the owner's order. The line ends in the letter, so the letter is always the last. */
export const walk = (order: readonly ChapterId[], r: Retrospective): ChapterId[] => [...order.filter((id) => id !== 'letter'), ...order.filter((id) => id === 'letter')].filter((id) => present(id, r))
/** The private drawer stands just before the letter. */
export const withDrawer = (list: Wing[], drawer: boolean): Wing[] => (drawer ? [...list.filter((id) => id !== 'letter'), 'drawer', ...list.filter((id) => id === 'letter')] : list)
export const chapterNames: Record<Wing, string> = {
  opening: 'Opening', mind: 'The Intellectual Life', culture: 'A Year in Culture', made: 'The Things I Made', world: 'The World I Explored', moments: 'The Moments I Kept',
  motion: 'A Life in Motion', road: 'The Chapters I Lived', letter: 'A Letter to the Year', drawer: 'The Private Drawer',
}
export const shortNames: Record<Wing, string> = { opening: 'Opening', mind: 'Mind', culture: 'Culture', made: 'Made', world: 'World', moments: 'Moments', motion: 'Motion', road: 'Road', letter: 'Letter', drawer: 'Drawer' }
/** "Year" in a title is only true of a year. */
export const titleOf = (id: Wing, r: Pick<Retrospective, 'span'>) => {
  const year = r.span.days > 360 && r.span.days < 370, word = r.span.kind === 'month' ? 'Month' : r.span.kind === 'arc' ? 'Arc' : r.span.kind === 'chapter' ? 'Chapter' : 'Time'
  return year ? chapterNames[id] : id === 'culture' ? 'The Nights I Watched' : id === 'letter' ? 'A Letter to This ' + word : chapterNames[id]
}

export type Rect = { x: number; y: number; w: number; h: number }
/** The largest equal boxes that fit an area, with `ratio` the width of one over its height. The last row stays at the left. */
export function pack(count: number, area: Rect, ratio: number, gap: number, biggest = Infinity): { boxes: Rect[]; cols: number; rows: number } {
  let best = { cols: 1, w: 0 }
  for (let cols = 1; cols <= Math.max(1, count); cols++) {
    const rows = Math.ceil(count / cols), w = Math.min(biggest, (area.w - gap * (cols - 1)) / cols, ((area.h - gap * (rows - 1)) / rows) * ratio)
    if (w > best.w + 0.01) best = { cols, w }
  }
  const { cols } = best, w = Math.max(2, best.w), h = w / ratio, rows = Math.ceil(count / cols)
  // What is left over goes between the boxes, up to a point.
  const across = cols > 1 ? Math.min(gap * 2.2, (area.w - w * cols) / (cols - 1)) : 0, down = rows > 1 ? Math.min(gap * 2.2, (area.h - h * rows) / (rows - 1)) : 0
  return { cols, rows, boxes: Array.from({ length: count }, (_, i) => ({ x: area.x + (i % cols) * (w + across), y: area.y + Math.floor(i / cols) * (h + down), w, h })) }
}
