/** The pen strokes shared by every engraving. */
export const W = 1440, H = 820
export const ink = '#233642', rust = '#b1542f', gold = '#d9a03f', cream = '#f6ecd6', sea = '#2f6672', leaf = '#58734f', night = '#1d2b3a'
export const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export const mix = (a: string, b: string, t: number) => { const to = channels(b); return '#' + channels(a).map((v, i) => Math.round(v + (to[i] - v) * t).toString(16).padStart(2, '0')).join('') }
/** Numbers that look random and are always the same for one seed. */
export function numbers(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** A rolling line, and the same line closed along the bottom. */
export const ridge = (base: number, high: number, wave: number, phase: number) => (x: number) => base - high * (Math.sin(x / wave + phase) * 0.6 + Math.sin(x / (wave * 0.43) + phase * 2) * 0.4)
export const trace = (y: (x: number) => number, from = 0, to = W, step = 24) => range(Math.floor((to - from) / step) + 1).map((i) => (i ? 'L' : 'M') + (from + i * step) + ' ' + y(from + i * step).toFixed(1)).join('')
const closed = (y: (x: number) => number) => trace(y) + `L${W} ${H}L0 ${H}Z`

export function Hill({ y, fill, line, gap, rows, edge = ink }: { y: (x: number) => number; fill: string; line: string; gap: number; rows: number; edge?: string }) {
  return (
    <>
      <path d={closed(y)} fill={fill} />
      {range(rows).map((i) => <path key={i} d={trace((x) => y(x) + gap * (i + 0.6) * (1 + i * 0.07), (i * 53) % 90, W - ((i * 37) % 110))} fill="none" stroke={line} strokeWidth={Math.max(1.2, 3 - i * 0.14)} strokeDasharray={i % 3 === 1 ? '150 16 60 22' : undefined} opacity="0.62" />)}
      <path d={trace(y)} fill="none" stroke={edge} strokeWidth="3.5" />
    </>
  )
}
export const Sun = ({ x, y, r, fill = gold }: { x: number; y: number; r: number; fill?: string }) => (
  <g>
    {range(44).map((i) => { const a = (i * Math.PI * 2) / 44, long = i % 2 ? 1.5 : 1.9; return <path key={i} d={`M${x + Math.cos(a) * r * 1.16} ${y + Math.sin(a) * r * 1.16}L${x + Math.cos(a) * r * long} ${y + Math.sin(a) * r * long}`} stroke={fill} strokeWidth="5" strokeLinecap="round" /> })}
    <circle cx={x} cy={y} r={r} fill={fill} stroke={ink} strokeWidth="3.5" />
  </g>
)
export const Sky = ({ fill, line, to }: { fill: string; line: string; to: number }) => (
  <>
    <rect width={W} height={H} fill={fill} />
    {range(Math.floor(to / 22)).map((i) => <path key={i} d={`M0 ${i * 22 + 11}H${W}`} stroke={line} strokeWidth={Math.max(0.8, 3 - i * 0.16)} opacity="0.5" />)}
  </>
)
