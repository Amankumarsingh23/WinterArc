import type { Department, LayoutStyle } from './purposes'
import type { Edition } from './reporting'

/**
 * The layouts of The Aman Times (layout version 2). Each is a fixed design with a few choices that are
 * known to work together, not a free canvas. What an edition saves is the choice, and `resolve` turns
 * any stored choice into one the design can print. A change that would move an already published page
 * needs a new layout version, never an edit here.
 */
export type Layout = NonNullable<Edition['layout']>
export type Hero = Layout['hero']
type Design = { label: string; note: string; columns: readonly number[]; heroes: readonly Hero[]; defaults: Omit<Layout, 'breaks' | 'style'> }
export const designs: Record<LayoutStyle, Design> = {
  broadsheet: {
    label: 'Classic Broadsheet', note: 'A centred masthead, double rules and narrow columns. For news of a day, a week or a month.',
    columns: [2, 3], heroes: ['Beside', 'Above', 'None'], defaults: { columns: 3, density: 'Balanced', hero: 'Above', photos: 'Medium' },
  },
  journal: {
    label: 'Illustrated Journal', note: 'One large photograph, then the story. For journeys, birthdays and anything best seen.',
    columns: [1, 2], heroes: ['Plate', 'Above', 'None'], defaults: { columns: 2, density: 'Balanced', hero: 'Plate', photos: 'Large' },
  },
  literary: {
    label: 'Literary Review', note: 'One wide column with names in the margin. For long writing, with few pictures.',
    columns: [1], heroes: ['Above', 'None'], defaults: { columns: 1, density: 'Airy', hero: 'Above', photos: 'Small' },
  },
  collector: {
    label: 'Collector’s Edition', note: 'A cover, a contents list and a colophon that records how the edition was made.',
    columns: [1, 2], heroes: ['Plate', 'None'], defaults: { columns: 2, density: 'Balanced', hero: 'Plate', photos: 'Medium' },
  },
}
export const layoutFor = (style: LayoutStyle, breaks: Department[] = []): Layout => ({ style, ...designs[style].defaults, breaks })
/** The stored choice, with anything this design cannot print replaced by its default. */
export function resolve(layout: Layout): Layout {
  const design = designs[layout.style]
  return {
    ...layout,
    columns: design.columns.includes(layout.columns) ? layout.columns : design.defaults.columns,
    hero: design.heroes.includes(layout.hero) ? layout.hero : design.defaults.hero,
  }
}
/**
 * A front page that fits beside its picture stays in one block; a longer story runs on across pages.
 * The limit is in characters, so the same edition always gets the same answer.
 */
export const longFront = (text: string) => text.length > 1500

export type Crop = NonNullable<Edition['crops']>[string]
export const shapeRatio = { Whole: undefined, Landscape: 3 / 2, Wide: 2, Square: 1, Portrait: 4 / 5 } as const
export const wholePhoto: Crop = { shape: 'Whole', x: 50, y: 50 }
/**
 * Rows for a photo essay. Each row holds one to three pictures whose widths follow their proportions, so a row
 * has one height and nothing is cut. Wide pictures may stand alone; tall ones never do unless they are the last.
 */
export function essayRows(ratios: number[]): number[][] {
  // Two pictures share a row unless that would make both of them small.
  if (ratios.length === 2 && ratios[0] + ratios[1] <= 3.4) return [[0, 1]]
  const rows: number[][] = []
  let row: number[] = [], width = 0
  ratios.forEach((ratio, i) => {
    row.push(i)
    width += ratio
    const first = rows.length === 0
    if (width >= (first ? 1.3 : 2.4) || row.length === 3) {
      rows.push(row)
      row = []
      width = 0
    }
  })
  if (row.length) rows.push(row)
  // One upright picture alone would fill a page by itself, so the row before it gives it company.
  const last = rows[rows.length - 1], before = rows[rows.length - 2]
  if (last?.length === 1 && ratios[last[0]] < 1.1 && before?.length > 1) last.unshift(before.pop()!)
  return rows
}
/** Columns for one piece of writing. Short text in many columns leaves a line or two in each, which is hard to read. */
export const textColumns = (text: string, most: number) => Math.min(most, text.length < 520 ? 1 : text.length < 1500 ? 2 : 3)
