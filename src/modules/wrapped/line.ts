/**
 * The unbroken line. Each chapter draws its own part of it across its own wall, from the left edge to the right.
 * The line enters a chapter at the height where the one before let it go, whatever the order, so the chapters
 * side by side make one drawing. It is decoration and carries no quantity.
 */
export const chapterIds = ['opening', 'mind', 'culture', 'made', 'world', 'moments', 'motion', 'road', 'letter'] as const
export type ChapterId = (typeof chapterIds)[number]
/** Every place along the wall: the nine chapters, and the private drawer once the owner has opened it. */
export type Wing = ChapterId | 'drawer'
export type Ends = { enter: number; leave: number }
export type Wall = { w: number; h: number }
/** Where each chapter likes to let the line go, as a share of the wall's height. */
const leaves: Record<Wing, number> = { drawer: 0.8, opening: 0.74, mind: 0.66, culture: 0.3, made: 0.58, world: 0.7, moments: 0.9, motion: 0.72, road: 0.62, letter: 0.62 }
export function endsOf(order: readonly Wing[]): Ends[] {
  return order.map((id, i) => ({ enter: i ? leaves[order[i - 1]] : 0.74, leave: leaves[id] }))
}
export const n = (v: number) => (Math.round(v * 10) / 10).toString()
/** An S-curve that begins and ends level, so two of them join without a corner. */
export const glide = (x0: number, y0: number, x1: number, y1: number, pull = 0.5) => `C${n(x0 + (x1 - x0) * pull)} ${n(y0)} ${n(x1 - (x1 - x0) * pull)} ${n(y1)} ${n(x1)} ${n(y1)}`

/** Along the floor, once around the wheel, and on. */
export function wheelLine({ w, h }: Wall, { enter, leave }: Ends, { x, y, r }: { x: number; y: number; r: number }) {
  return `M0 ${n(enter * h)}${glide(0, enter * h, x, y + r)}A${n(r)} ${n(r)} 0 1 0 ${n(x)} ${n(y - r)}A${n(r)} ${n(r)} 0 1 0 ${n(x)} ${n(y + r)}${glide(x, y + r, w, leave * h)}`
}
/**
 * In at the top storey, under its windows as a sill, down the wall and back under the next row, and out along the
 * ground. `sills` are the heights of the rows, `left` and `right` the walls.
 */
export function houseLine({ w, h }: Wall, { enter, leave }: Ends, { left, right, sills, ground, bend }: { left: number; right: number; sills: number[]; ground: number; bend: number }) {
  let d = `M0 ${n(enter * h)}${glide(0, enter * h, left + bend, sills[0])}`
  sills.forEach((y, i) => {
    const east = i % 2 === 0, end = east ? right : left, way = east ? 1 : -1, next = sills[i + 1] ?? ground
    d += `H${n(end - way * bend)}Q${n(end)} ${n(y)} ${n(end)} ${n(y + bend)}V${n(next - bend)}`
    // Under the last row it turns towards the way out, and otherwise back under the next.
    d += `Q${n(end)} ${n(next)} ${n(i === sills.length - 1 ? end + bend : end - way * bend)} ${n(next)}`
  })
  // With an even number of rows it comes down on the near side, and follows the foot of the wall to the far one.
  return d + (sills.length % 2 ? '' : `H${n(right + bend)}`) + glide(right + bend, ground, w, leave * h)
}
/** A road over `points`, smooth through every one. The first and last are on the edges of the wall. */
export function roadLine(points: readonly { x: number; y: number }[]) {
  return points.map((p, i) => (i ? glide(points[i - 1].x, points[i - 1].y, p.x, p.y) : `M${n(p.x)} ${n(p.y)}`)).join('')
}
/** The height of that road at any x. */
export function heightAt(points: readonly { x: number; y: number }[], x: number) {
  const i = Math.max(1, points.findIndex((p) => p.x >= x)), a = points[i - 1], b = points[i] ?? a
  if (b.x === a.x) return a.y
  // With a pull of one half, x runs evenly enough to solve by halving.
  let low = 0, high = 1
  for (let k = 0; k < 24; k++) { const t = (low + high) / 2, at = a.x + (b.x - a.x) * (1.5 * t * (1 - t) + t * t * t); if (at < x) low = t; else high = t }
  const t = (low + high) / 2
  return a.y + (b.y - a.y) * (3 * t * t - 2 * t * t * t)
}
