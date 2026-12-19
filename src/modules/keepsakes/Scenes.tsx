import type { ReactNode } from 'react'
import type { Composition } from '../../core/keepsake-schema'

/** Original engravings, drawn from lines. They are decorations and describe nothing that happened. */
const W = 1440, H = 820
const ink = '#233642', rust = '#b1542f', gold = '#d9a03f', cream = '#f6ecd6', sea = '#2f6672', leaf = '#58734f', night = '#1d2b3a'
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
/** A rolling line, and the same line closed along the bottom. */
const ridge = (base: number, high: number, wave: number, phase: number) => (x: number) => base - high * (Math.sin(x / wave + phase) * 0.6 + Math.sin(x / (wave * 0.43) + phase * 2) * 0.4)
const trace = (y: (x: number) => number, from = 0, to = W, step = 24) => range(Math.floor((to - from) / step) + 1).map((i) => (i ? 'L' : 'M') + (from + i * step) + ' ' + y(from + i * step).toFixed(1)).join('')
const closed = (y: (x: number) => number) => trace(y) + `L${W} ${H}L0 ${H}Z`

function Hill({ y, fill, line, gap, rows }: { y: (x: number) => number; fill: string; line: string; gap: number; rows: number }) {
  return (
    <>
      <path d={closed(y)} fill={fill} />
      {range(rows).map((i) => <path key={i} d={trace((x) => y(x) + gap * (i + 0.6) * (1 + i * 0.07), (i * 53) % 90, W - ((i * 37) % 110))} fill="none" stroke={line} strokeWidth={Math.max(1.2, 3 - i * 0.14)} strokeDasharray={i % 3 === 1 ? '150 16 60 22' : undefined} opacity="0.62" />)}
      <path d={trace(y)} fill="none" stroke={ink} strokeWidth="3.5" />
    </>
  )
}
const Sun = ({ x, y, r, fill = gold }: { x: number; y: number; r: number; fill?: string }) => (
  <g>
    {range(44).map((i) => { const a = (i * Math.PI * 2) / 44, long = i % 2 ? 1.5 : 1.9; return <path key={i} d={`M${x + Math.cos(a) * r * 1.16} ${y + Math.sin(a) * r * 1.16}L${x + Math.cos(a) * r * long} ${y + Math.sin(a) * r * long}`} stroke={fill} strokeWidth="5" strokeLinecap="round" /> })}
    <circle cx={x} cy={y} r={r} fill={fill} stroke={ink} strokeWidth="3.5" />
  </g>
)
const Sky = ({ fill, line, to }: { fill: string; line: string; to: number }) => (
  <>
    <rect width={W} height={H} fill={fill} />
    {range(Math.floor(to / 22)).map((i) => <path key={i} d={`M0 ${i * 22 + 11}H${W}`} stroke={line} strokeWidth={Math.max(0.8, 3 - i * 0.16)} opacity="0.5" />)}
  </>
)
const scenes: Record<Composition['scene'], () => ReactNode> = {
  Hills: () => (
    <>
      <Sky fill={cream} line="#9dbcc0" to={330} />
      <Sun x={1010} y={270} r={92} />
      <Hill y={ridge(430, 92, 190, 0.4)} fill="#b9cbc0" line={sea} gap={19} rows={10} />
      <Hill y={ridge(560, 74, 250, 2.1)} fill="#8fa886" line={leaf} gap={21} rows={10} />
      <Hill y={ridge(690, 52, 330, 4)} fill="#d8a564" line={rust} gap={20} rows={7} />
      {range(13).map((i) => { const x = 130 + i * 31 + (i % 3) * 9, y = ridge(690, 52, 330, 4)(x) + 12; return <path key={i} d={`M${x} ${y}l0 -30M${x} ${y - 94}l-19 72h38z`} fill={ink} stroke={ink} strokeWidth="5" strokeLinejoin="round" /> })}
      {range(5).map((i) => <path key={i} d={`M${420 + i * 58} ${140 + ((i * 41) % 70)}q13 -15 25 0q13 -15 25 0`} fill="none" stroke={ink} strokeWidth="4.5" strokeLinecap="round" />)}
    </>
  ),
  Sea: () => (
    <>
      <Sky fill="#f7e3c4" line="#e0a878" to={420} />
      <Sun x={460} y={400} r={128} fill="#cf6a3c" />
      <rect y="430" width={W} height={H - 430} fill={sea} />
      {range(17).map((i) => <path key={i} d={trace((x) => 448 + i * i * 1.15 + i * 4 + Math.sin(x / (40 + i * 7) + i * 1.7) * (2 + i * 0.8), 0, W, 12)} fill="none" stroke={cream} strokeWidth={1.4 + i * 0.22} strokeDasharray={`${60 + i * 17} ${16 + (i % 4) * 12}`} opacity="0.75" />)}
      {range(9).map((i) => <path key={i} d={`M${460 - 96 + i * 7} ${452 + i * 27}h${192 - i * 14}`} stroke="#f0b060" strokeWidth="7" strokeLinecap="round" />)}
      <g stroke={ink} strokeWidth="4" strokeLinejoin="round">
        <path d="M940 520h190l-34 44h-124z" fill={rust} /><path d="M1030 512V300l92 196z" fill={cream} /><path d="M1018 512V336l-74 160z" fill="#e9c98e" />
        {range(6).map((i) => <path key={i} d={`M1036 ${350 + i * 25}l${14 + i * 12} ${i * 3}`} strokeWidth="2" />)}
      </g>
    </>
  ),
  Window: () => (
    <>
      <rect width={W} height={H} fill="#ead9b8" />
      {range(48).map((i) => <path key={i} d={`M${i * 30 + 15} 0V${H}`} stroke="#c9ab77" strokeWidth={i % 2 ? 1.6 : 3.6} opacity="0.6" />)}
      <rect x="430" y="64" width="580" height="560" fill="#bcd3d3" stroke={ink} strokeWidth="5" />
      <svg x="450" y="84" width="540" height="520" viewBox="230 60 760 732" preserveAspectRatio="xMidYMid slice">{scenes.Hills()}</svg>
      <path d="M720 64v560M430 330h580" stroke={ink} strokeWidth="17" /><path d="M720 66v556M432 330h576" stroke={cream} strokeWidth="9" />
      <rect x="430" y="64" width="580" height="560" fill="none" stroke={ink} strokeWidth="20" /><rect x="430" y="64" width="580" height="560" fill="none" stroke={cream} strokeWidth="11" />
      {[0, 1].map((s) => <g key={s} transform={s ? `translate(${W} 0) scale(-1 1)` : undefined}><path d="M250 36H470C450 250 380 430 286 640H230z" fill={rust} stroke={ink} strokeWidth="4" />{range(7).map((i) => <path key={i} d={`M${280 + i * 27} 42C${274 + i * 22} 260 ${262 + i * 13} 440 ${250 + i * 6} 630`} fill="none" stroke="#7d3419" strokeWidth="3" />)}</g>)}
      <rect y="650" width={W} height="170" fill="#9b6a3f" /><path d={`M0 650H${W}`} stroke={ink} strokeWidth="5" />
      {range(7).map((i) => <path key={i} d={trace((x) => 672 + i * 22 + Math.sin(x / 120 + i * 2) * 4)} fill="none" stroke="#6b4325" strokeWidth="2.4" opacity="0.7" />)}
      <g stroke={ink} strokeWidth="4" strokeLinejoin="round">
        <path d="M560 662h250v34H560z" fill={sea} /><path d="M584 628h214v34H584z" fill={gold} /><path d="M572 596h196v32H572z" fill={cream} />
        <path d="M880 606h96v66q-48 34 -96 0z" fill={cream} /><path d="M976 618q42 4 34 28t-40 18" fill="none" strokeWidth="9" />
        <path d="M908 590q-13 -22 2 -42t0 -40M940 590q-13 -22 2 -42t0 -40" fill="none" strokeWidth="3.5" strokeLinecap="round" />
      </g>
    </>
  ),
  None: () => null,
  Night: () => (
    <>
      <Sky fill={night} line="#49647a" to={560} />
      {range(70).map((i) => { const x = (i * 197 + 61) % W, y = (i * 113 + 29) % 430, r = 2 + (i % 4) * 1.3; return i % 9 ? <circle key={i} cx={x} cy={y} r={r} fill={cream} /> : <path key={i} d={`M${x} ${y - 13}l3 10 10 3 -10 3 -3 10 -3 -10 -10 -3 10 -3z`} fill={gold} /> })}
      <path d="M1120 96a98 98 0 1 0 62 172a82 82 0 1 1 -62 -172z" fill={gold} stroke={cream} strokeWidth="3" />
      <Hill y={ridge(600, 70, 220, 1)} fill="#2c4356" line="#6d8ba0" gap={20} rows={8} />
      <Hill y={ridge(700, 40, 300, 3.2)} fill="#152029" line="#4d6678" gap={18} rows={5} />
      <g stroke={cream} strokeWidth="3" strokeLinejoin="round"><path d="M330 590l72 -60 72 60v98H330z" fill="#31485a" /><path d="M318 594l84 -70 84 70" fill="none" strokeWidth="6" /><path d="M384 618h38v44h-38z" fill={gold} /><path d="M403 618v44M384 640h38" /></g>
      {range(4).map((i) => <path key={i} d={`M${452 + i * 5} ${536 - i * 34}q16 -16 0 -32`} fill="none" stroke={cream} strokeWidth="3" opacity={0.8 - i * 0.16} />)}
    </>
  ),
}
export const Scene = ({ name }: { name: Composition['scene'] }) => (
  <svg className="ka-scene" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio={name === 'Window' ? 'xMidYMax slice' : 'xMidYMid slice'} role="img" aria-label={'Engraving: ' + name.toLowerCase()}>{scenes[name]()}</svg>
)

/** Decorative stamp for the back of a card. It has no value and imitates no postal service. */
export const Stamp = () => (
  <svg className="ka-stamp" viewBox="0 0 120 144" aria-hidden="true">
    <rect x="4" y="4" width="112" height="136" fill="#fffaf0" stroke={ink} strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" />
    <rect x="13" y="13" width="94" height="118" fill="#dfe8e2" stroke={rust} strokeWidth="2" />
    <circle cx="60" cy="60" r="27" fill="none" stroke={ink} strokeWidth="2.4" /><circle cx="60" cy="60" r="21" fill="none" stroke={ink} strokeWidth="1" />
    <path d="M60 36l7 24 -7 24 -7 -24z" fill={rust} /><path d="M36 60l24 -7 24 7 -24 7z" fill={ink} /><circle cx="60" cy="60" r="3.4" fill="#fffaf0" />
    {range(4).map((i) => <path key={i} d={`M22 ${97 + i * 5}q9.5 -4 19 0t19 0t19 0t19 0`} fill="none" stroke={sea} strokeWidth="1.5" />)}
    <text x="60" y="126" textAnchor="middle" fontSize="9" letterSpacing="1.8" fill={ink} fontFamily="'DM Sans Variable', sans-serif">KEEPSAKE</text>
  </svg>
)
/** A cancellation mark carrying the date of the card. */
export function Postmark({ day, year }: { day: string; year: string }) {
  return (
    <svg className="ka-postmark" viewBox="0 0 210 100" aria-hidden="true" fill="none" stroke={ink}>
      <circle cx="50" cy="50" r="44" strokeWidth="2.6" /><circle cx="50" cy="50" r="31" strokeWidth="1.3" />
      {range(5).map((i) => <path key={i} d={`M97 ${22 + i * 14}q14 -8 28 0t28 0t28 0t26 0`} strokeWidth="2.4" />)}
      <g fill={ink} stroke="none" textAnchor="middle" fontFamily="'DM Sans Variable', sans-serif"><text x="50" y="50" fontSize={day.length > 6 ? 11 : 14} fontWeight="700">{day}</text><text x="50" y="64" fontSize="12">{year}</text></g>
    </svg>
  )
}
/** The border of a lettered card. */
export const Frame = () => (
  <svg className="ka-frame" viewBox="0 0 1480 1050" preserveAspectRatio="none" aria-hidden="true" fill="none">
    <rect x="46" y="46" width="1388" height="958" stroke={rust} strokeWidth="9" /><rect x="66" y="66" width="1348" height="918" stroke={ink} strokeWidth="2.5" />
    {[[66, 66, 1, 1], [1414, 66, -1, 1], [66, 984, 1, -1], [1414, 984, -1, -1]].map(([x, y, a, b]) => (
      <g key={x + '' + y} transform={`translate(${x} ${y}) scale(${a} ${b})`}>{range(6).map((i) => <path key={i} d={`M0 ${150 - i * 21}Q${92 - i * 10} ${92 - i * 10} ${150 - i * 21} 0`} stroke={i % 2 ? gold : sea} strokeWidth="6" />)}</g>
    ))}
  </svg>
)
/** A strip of tape, drawn so that it prints with or without background graphics. */
export const Tape = ({ turn = 0 }: { turn?: number }) => (
  <svg className="ka-tape" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true" style={{ transform: `translateX(-50%) rotate(${turn}deg)` }}><path d="M2 3l96 -2 -2 5 3 5 -3 6 3 5 -2 6 -95 1 3 -6 -3 -5 3 -6 -3 -5z" fill="#e6cf95" opacity="0.86" /><path d="M14 2v26M86 2v26" stroke="#cbb071" opacity="0.6" /></svg>
)
