import type { ReactNode } from 'react'
import type { Art, Leaf } from '../../core/keepsake-schema'
import { cream, gold, H, Hill, ink, leaf, night, range, ridge, rust, sea, Sky, Sun, trace, W } from './lines'

/**
 * Engravings that vary. A subject is drawn from a season, a light, a phase of the moon and a number, so the same
 * four always give the same picture. Nothing is fetched or generated: every line is worked out here.
 * They are decorations. A rainy drawing does not say that it rained.
 *
 * The middle band of the canvas (y 230 to 590) is what a full page still shows, so each subject stands there.
 */
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const mix = (a: string, b: string, t: number) => { const to = channels(b); return '#' + channels(a).map((v, i) => Math.round(v + (to[i] - v) * t).toString(16).padStart(2, '0')).join('') }
/** Numbers that look random and are always the same for one seed. */
function numbers(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
type Pair = { fill: string; line: string }
type Look = {
  art: Art
  next: () => number
  between: (a: number, b: number) => number
  pick: <T>(list: readonly T[]) => T
  dark: boolean
  /** Windows are lit. */
  lit: boolean
  edge: string
  far: Pair
  mid: Pair
  near: Pair
  water: string
  crown: string
}
const dusk = '#16232f'
const land: Record<Art['season'], [string, string, string]> = {
  Winter: ['#c9d5d9', '#e3e7e3', '#f1ede1'], Spring: ['#b9cbc0', '#a9bf84', '#cdc98f'], Summer: ['#b9cbc0', '#8fa886', '#d8a564'],
  Monsoon: ['#9fb6b8', '#5f8a72', '#83a76c'], Autumn: ['#c6bfa9', '#c99a55', '#b5673a'],
}
const crowns: Record<Art['season'], string> = { Winter: '#8a7a68', Spring: '#dc9d94', Summer: '#5f7f52', Monsoon: '#3f6f52', Autumn: '#c0672f' }
const tints: Record<Art['light'], [string, number]> = { Dawn: ['#eda98c', 0.16], Day: ['#ffffff', 0], Dusk: ['#a9482f', 0.22], Night: [dusk, 0.75] }
function lookOf(art: Art, turn = 0): Look {
  const next = numbers(art.seed * 7 + turn), dark = art.light === 'Night', [tint, much] = tints[art.light]
  const [far, mid, near] = land[art.season].map((c): Pair => { const fill = mix(c, tint, much); return { fill, line: dark ? mix(fill, '#a9c0cf', 0.34) : mix(fill, ink, 0.45) } })
  return {
    art, next, dark, lit: dark || art.light === 'Dusk', edge: dark ? '#0d161e' : ink, far, mid, near,
    between: (a, b) => a + (b - a) * next(), pick: (list) => list[Math.floor(next() * list.length)],
    water: mix(art.season === 'Monsoon' ? '#4b7479' : sea, tint, much * 0.8), crown: mix(crowns[art.season], tint, much * 0.9),
  }
}
const shade = (k: Look, colour: string, much: number) => (k.dark ? mix(colour, dusk, much) : colour)
const n = (v: number) => v.toFixed(0)

/* Things that appear in more than one picture. */
/** Eight phases, as seen from the northern half of the world: 0 is new, 2 is the first quarter, 4 is full. */
function Moon({ x, y, r, phase }: { x: number; y: number; r: number; phase: number }) {
  const half = Math.abs(Math.cos((phase * Math.PI) / 4)) * r, growing = phase <= 4, p = growing ? phase : 8 - phase
  return (
    <g transform={`translate(${n(x)} ${y}) rotate(18)${growing ? '' : ' scale(-1 1)'}`}>
      <circle r={r} fill="#2b3d4d" stroke="#6d8ba0" strokeWidth="2" />
      {phase === 4 ? <circle r={r} fill={gold} stroke={cream} strokeWidth="3" /> : p > 0 && <path d={`M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${half.toFixed(1)} ${r} 0 0 ${p > 2 ? 1 : 0} 0 ${-r}Z`} fill={gold} stroke={cream} strokeWidth="3" strokeLinejoin="round" />}
    </g>
  )
}
const Cloud = ({ x, y, s, fill, line }: { x: number; y: number; s: number; fill: string; line: string }) => (
  <g transform={`translate(${n(x)} ${n(y)}) scale(${s.toFixed(2)})`} stroke={line} strokeWidth="3.2" strokeLinecap="round">
    <path d="M-110 0q-12 -36 30 -38q12 -46 64 -34q42 -30 72 14q50 -6 48 58z" fill={fill} strokeLinejoin="round" />
    <path d="M-84 -12h110M-40 -28h96M-12 -46h46" fill="none" strokeWidth="2" opacity="0.5" />
  </g>
)
function Air({ k, horizon = 460, sun }: { k: Look; horizon?: number; sun?: number }) {
  const { light, season, moon } = k.art, x = sun ?? k.between(330, 1110), wet = season === 'Monsoon', low = light === 'Dawn' || light === 'Dusk'
  const sky = k.dark ? night : light === 'Dusk' ? '#efc59c' : light === 'Dawn' ? '#f8ddc9' : wet ? '#dfe3da' : season === 'Winter' ? '#e8ebe4' : cream
  const line = k.dark ? '#49647a' : light === 'Dusk' ? '#c77d56' : light === 'Dawn' ? '#dba38c' : '#9dbcc0'
  const cloud = mix(sky, k.dark ? '#6d8ba0' : wet ? '#7f9699' : '#ffffff', 0.45)
  return (
    <>
      <Sky fill={sky} line={line} to={horizon - 60} />
      {k.dark ? (
        <>
          {range(64).map((i) => {
            const sx = k.between(0, W), sy = k.between(20, horizon - 70), r = 1.8 + (i % 4) * 1.2
            return i % 9 ? <circle key={i} cx={n(sx)} cy={n(sy)} r={r} fill={cream} /> : <path key={i} d={`M${n(sx)} ${n(sy - 13)}l3 10 10 3 -10 3 -3 10 -3 -10 -10 -3 10 -3z`} fill={gold} />
          })}
          <Moon x={x} y={300} r={64} phase={moon} />
        </>
      ) : (
        <Sun x={Math.round(x)} y={low ? horizon - 70 : 300} r={low ? 112 : 76} fill={light === 'Dusk' ? '#c4542f' : light === 'Dawn' ? '#e58f5c' : wet ? '#e6c98b' : gold} />
      )}
      {range(wet ? 5 : k.pick([0, 1, 2])).map((i) => <Cloud key={i} x={wet ? 90 + i * 310 + k.between(-60, 60) : k.between(120, 1320)} y={k.between(wet ? 250 : 180, 330)} s={k.between(0.7, 1.35)} fill={cloud} line={k.dark ? '#49647a' : mix(cloud, ink, 0.6)} />)}
    </>
  )
}
/** What falls through the air in that season. Drawn last, over everything outdoors. */
function Falling({ k }: { k: Look }) {
  const { season } = k.art
  if (season === 'Summer') return null
  if (season === 'Monsoon') return (
    <g stroke={k.dark ? '#8fa9b8' : '#4f7780'} strokeLinecap="round" opacity="0.62">
      {range(100).map((i) => { const l = k.between(24, 52); return <path key={i} d={`M${n(k.between(0, W + 60))} ${n(k.between(120, H))}l${n(-l * 0.28)} ${n(l)}`} strokeWidth={i % 3 ? 2 : 3.2} /> })}
    </g>
  )
  if (season === 'Winter') return (
    <g fill={k.dark ? cream : '#ffffff'} stroke={k.dark ? 'none' : '#9fb4ba'} strokeWidth="1.2">
      {range(60).map((i) => <circle key={i} cx={n(k.between(0, W))} cy={n(k.between(120, H))} r={2.5 + (i % 4) * 1.5} />)}
    </g>
  )
  return (
    <g fill={k.crown} stroke={k.edge} strokeWidth="1.4">
      {range(16).map((i) => <path key={i} transform={`translate(${n(k.between(0, W))} ${n(k.between(230, 780))}) rotate(${n(k.between(0, 360))})`} d="M-9 0q9 -9 18 0q-9 9 -18 0z" />)}
    </g>
  )
}
function Birds({ k, x = k.between(250, 1150), y = k.between(235, 300) }: { k: Look; x?: number; y?: number }) {
  if (k.dark) return null
  return <>{range(k.pick([3, 4, 5, 7])).map((i) => <path key={i} d={`M${n(x + i * 44 + (i % 2) * 12)} ${n(y + ((i * 41) % 62))}q11 -13 22 0q11 -13 22 0`} fill="none" stroke={ink} strokeWidth="4.2" strokeLinecap="round" />)}</>
}
function Tree({ x, y, s, k, pine }: { x: number; y: number; s: number; k: Look; pine: boolean }) {
  const at = `translate(${n(x)} ${n(y)}) scale(${s.toFixed(2)})`, trunk = k.dark ? k.edge : '#5c4130', winter = k.art.season === 'Winter'
  if (pine) return (
    <g transform={at} stroke={k.edge} strokeWidth="3.4" strokeLinejoin="round">
      <path d="M0 0v-30" strokeWidth="7" /><path d="M0 -128l-24 50h12l-20 46h64l-20 -46h12z" fill={k.dark ? '#142029' : winter ? '#58747a' : '#2f5148'} />
      {winter && <path d="M0 -128l-13 27q13 9 26 0z" fill={cream} />}
    </g>
  )
  if (winter) return <path transform={at} d="M0 0v-68M0 -40l-26 -36M0 -52l24 -34M-14 -60l-4 -26M12 -70l14 -8M0 -68l-9 -34M0 -68l11 -30" fill="none" stroke={trunk} strokeWidth="5.5" strokeLinecap="round" />
  return (
    <g transform={at} stroke={k.edge} strokeWidth="3.4">
      <path d="M0 4v-56M0 -30l15 -20" stroke={trunk} strokeWidth="7" strokeLinecap="round" />
      <path d="M-42 -62q-12 -34 18 -44q10 -34 42 -20q34 2 26 38q14 32 -20 36q-34 14 -66 -10z" fill={k.crown} />
      <path d="M-22 -72q10 10 24 4M0 -96q12 8 24 0M-12 -108q8 4 14 0" fill="none" strokeWidth="2.4" opacity="0.6" strokeLinecap="round" />
    </g>
  )
}
/** Trees standing along a line of the land. */
function Grove({ k, y, from, count, s, pine }: { k: Look; y: (x: number) => number; from: number; count: number; s: number; pine: boolean }) {
  const places = range(count).reduce<number[]>((list) => [...list, (list.at(-1) ?? from) + k.between(26, 46) * s * (pine ? 1 : 1.7)], [])
  return <>{places.map((x, i) => <Tree key={i} x={x} y={y(x) + 10} s={s * k.between(0.8, 1.15)} k={k} pine={pine} />)}</>
}
const Pane = ({ x, y, w, h, lit }: { x: number; y: number; w: number; h: number; lit: boolean }) => (
  <><path d={`M${n(x)} ${n(y)}h${w}v${h}h${-w}z`} fill={lit ? '#f0b95a' : '#bcd3d3'} /><path d={`M${n(x + w / 2)} ${n(y)}v${h}M${n(x)} ${n(y + h / 2)}h${w}`} strokeWidth="2" /></>
)
function House({ x, y, s, k }: { x: number; y: number; s: number; k: Look }) {
  return (
    <g transform={`translate(${n(x)} ${n(y)}) scale(${s})`} stroke={k.dark ? '#93a9b8' : ink} strokeWidth="3.4" strokeLinejoin="round">
      <path d="M38 -126v-44h20v60" fill={shade(k, rust, 0.5)} /><path d="M-66 0v-86h132v86z" fill={shade(k, k.pick(['#f3e4c6', '#e7c9a4', '#d9ddd0', '#e6b79c']), 0.6)} />
      <path d="M-80 -82l80 -68 80 68z" fill={shade(k, k.pick([rust, sea, '#8a4b3a']), 0.45)} />
      {range(3).map((i) => <path key={i} d={`M${-54 + i * 16} ${-98 - i * 14}h${108 - i * 32}`} strokeWidth="1.8" opacity="0.6" />)}
      <path d="M-12 0v-50h28v50z" fill={k.dark ? '#2b1d18' : '#7a4a30'} /><Pane x={-52} y={-62} w={28} h={28} lit={k.lit} /><Pane x={28} y={-62} w={28} h={28} lit={k.lit} />
      {range(3).map((i) => <path key={i} d={`M${48 + i * 5} ${-178 - i * 30}q13 -14 0 -28`} fill="none" stroke={k.dark ? cream : '#8d9a98'} strokeWidth="3" opacity={0.8 - i * 0.2} strokeLinecap="round" />)}
    </g>
  )
}

/* Places. */
type Place = { k: Look; home?: boolean }
function Hills({ k, home }: Place) {
  const far = ridge(k.between(415, 445), k.between(60, 96), k.between(170, 230), k.between(0, 6)), mid = ridge(555, k.between(40, 74), k.between(220, 290), k.between(0, 6)), near = ridge(690, 48, 330, k.between(0, 6))
  const left = k.next() < 0.5, x = left ? k.between(250, 520) : k.between(900, 1180), house = home || k.next() < 0.45, pines = k.next() < 0.5
  return (
    <>
      <Air k={k} sun={left ? k.between(820, 1120) : k.between(320, 620)} />
      <Hill y={far} {...k.far} gap={19} rows={9} edge={k.edge} />
      <Hill y={mid} {...k.mid} gap={21} rows={8} edge={k.edge} />
      {house && <House x={x} y={mid(x) + 14} s={1.05} k={k} />}
      <Grove k={k} y={mid} from={house ? x + (left ? 90 : -330) : x - 130} count={house ? 4 : 7} s={0.9} pine={pines} />
      <Hill y={near} {...k.near} gap={20} rows={6} edge={k.edge} />
      <Grove k={k} y={near} from={left ? 900 : 60} count={5} s={1.35} pine={!pines} />
      <Birds k={k} />
      <Falling k={k} />
    </>
  )
}
function Boat({ x, y, s, k }: { x: number; y: number; s: number; k: Look }) {
  const sail = shade(k, k.pick([cream, '#e9c98e', '#e2b0a0']), 0.35)
  return (
    <g transform={`translate(${n(x)} ${n(y)}) scale(${s})`} stroke={k.edge} strokeWidth="4" strokeLinejoin="round">
      <path d="M-92 0h190l-34 44h-124z" fill={shade(k, k.pick([rust, gold, '#f3e4c6']), 0.4)} /><path d="M-2 -8v-212l92 196z" fill={sail} /><path d="M-14 -8v-176l-74 160z" fill={mix(sail, gold, 0.3)} />
      {range(5).map((i) => <path key={i} d={`M4 ${-168 + i * 27}l${14 + i * 13} ${i * 3}`} strokeWidth="2" />)}
    </g>
  )
}
function Sea({ k }: Place) {
  const sun = k.between(380, 620), left = k.next() < 0.5, x = left ? sun : W - sun, other = Math.round(left ? k.between(930, 1120) : k.between(320, 510)), tower = k.next() < 0.45, rough = k.art.season === 'Monsoon'
  const foam = mix(cream, k.water, k.dark ? 0.45 : 0.1)
  return (
    <>
      <Air k={k} horizon={450} sun={x} />
      {!tower && <Hill y={ridge(436, 26, 150, k.between(0, 6))} {...k.far} gap={12} rows={2} edge={k.edge} />}
      <rect y="440" width={W} height={H - 440} fill={k.water} /><path d={`M0 440H${W}`} stroke={k.edge} strokeWidth="3" />
      {range(17).map((i) => <path key={i} d={trace((px) => 456 + i * i * 1.15 + i * 4 + Math.sin(px / (40 + i * 7) + i * 1.7) * (2 + i * (rough ? 1.3 : 0.8)), 0, W, 16)} fill="none" stroke={foam} strokeWidth={1.4 + i * 0.2} strokeDasharray={`${60 + i * 17} ${16 + (i % 4) * 12} ${26 + i * 5} 18`} opacity="0.8" />)}
      {!rough && range(8).map((i) => <path key={i} d={`M${n(x - 84 + i * 8)} ${464 + i * 24}h${168 - i * 16}`} stroke={k.dark ? '#d9b865' : '#f0b060'} strokeWidth="6.5" strokeLinecap="round" />)}
      {tower ? (
        <g stroke={k.edge} strokeWidth="4" strokeLinejoin="round">
          {k.lit && <path d={`M${other} 273l${left ? -620 : 620} -70v140z`} fill="#f6d98a" opacity="0.32" stroke="none" />}
          <path d={`M${other - 190} 520q60 -70 150 -78q110 -6 190 78z`} fill={k.mid.fill} /><path d={`M${other - 32} 446l9 -156h46l9 156z`} fill={shade(k, cream, 0.35)} />
          <path d={`M${other - 29} 400h58l-3 -34h-52zM${other - 26} 342h52l-2 -26h-48z`} fill={shade(k, rust, 0.2)} /><path d={`M${other - 20} 290v-34h40v34z`} fill={k.lit ? '#ffd675' : '#bcd3d3'} /><path d={`M${other - 28} 256l28 -26 28 26z`} fill={shade(k, rust, 0.2)} />
        </g>
      ) : <Boat x={other} y={512} s={0.95} k={k} />}
      {range(k.pick([0, 1, 2])).map((i) => <Boat key={i} x={x + (i ? 190 : -210)} y={468 + i * 8} s={0.3 + i * 0.08} k={k} />)}
      <Birds k={k} x={other - 110} y={tower ? 180 : 232} />
      <Falling k={k} />
    </>
  )
}
function Peak({ x, top, wide, k, snow }: { x: number; top: number; wide: number; k: Look; snow: boolean }) {
  const h = 716 - top, at = (t: number, side: number) => n(x + side * wide * t) + ' ' + n(top + h * t)
  return (
    <g stroke={k.edge} strokeWidth="3.6" strokeLinejoin="round">
      <path d={`M${n(x)} ${n(top)}L${at(1, -1)}L${at(1, 1)}z`} fill={mix(k.far.fill, '#f3e4c6', k.dark ? 0.06 : 0.35)} />
      <path d={`M${n(x)} ${n(top)}L${at(1, 1)}H${n(x - wide * 0.2)}l34 ${n(-h * 0.34)}l-40 ${n(-h * 0.24)}z`} fill={mix(k.far.fill, ink, 0.42)} />
      {range(9).map((i) => { const t = 0.2 + i * 0.085; return <path key={i} d={`M${at(t, 0.92)}L${n(x + wide * t * 0.2)} ${n(top + h * (t + 0.07))}`} stroke={k.far.line} strokeWidth="2" opacity="0.75" /> })}
      {range(5).map((i) => <path key={i} d={`M${at(0.36 + i * 0.12, -0.82)}l${n(wide * 0.16)} ${n(h * 0.06)}`} stroke={k.far.line} strokeWidth="2" />)}
      {snow && <path d={`M${n(x)} ${n(top)}L${at(0.24, -1)}l${n(wide * 0.1)} ${n(-h * 0.05)}l${n(wide * 0.07)} ${n(h * 0.08)}l${n(wide * 0.09)} ${n(-h * 0.07)}l${n(wide * 0.1)} ${n(h * 0.07)}L${at(0.22, 1)}z`} fill={k.dark ? '#8ea3b1' : '#fffaf0'} />}
    </g>
  )
}
function Summit({ k }: Place) {
  const x = Math.round(k.between(560, 880)), front = ridge(650, 44, 280, k.between(0, 6)), trail = k.next() < 0.75, winter = k.art.season === 'Winter'
  return (
    <>
      <Air k={k} sun={x > 720 ? k.between(300, 440) : k.between(1000, 1140)} />
      <Peak x={x - k.between(330, 420)} top={k.between(370, 420)} wide={340} k={k} snow={winter} />
      <Peak x={x + k.between(320, 430)} top={k.between(350, 410)} wide={370} k={k} snow={winter || k.next() < 0.5} />
      <Peak x={x} top={284} wide={460} k={k} snow={k.art.season !== 'Summer'} />
      <g stroke={k.edge} strokeLinecap="round" strokeLinejoin="round"><path d={`M${x} 288v-58`} strokeWidth="5" /><path d={`M${x} 232l44 13 -44 15z`} fill={rust} strokeWidth="3" /></g>
      {trail && <path d={`M${x - 130} 640q70 -40 20 -78t40 -70t10 -64t40 -56t14 -60`} fill="none" stroke={k.dark ? '#d9b865' : rust} strokeWidth="5" strokeDasharray="3 15" strokeLinecap="round" />}
      <Hill y={front} {...k.mid} gap={20} rows={7} edge={k.edge} />
      <Grove k={k} y={front} from={40} count={6} s={1.15} pine /><Grove k={k} y={front} from={1010} count={7} s={1.05} pine />
      <Birds k={k} /><Falling k={k} />
    </>
  )
}
const plaster = ['#f3e4c6', '#e7c9a4', '#d9ddd0', '#e6b79c', '#cfd9d3'] as const
function Village({ k }: Place) {
  const back = ridge(440, 64, 210, k.between(0, 6)), base = 596, tower = k.pick([1, 2, 4, 5])
  return (
    <>
      <Air k={k} />
      <Hill y={back} {...k.far} gap={19} rows={8} edge={k.edge} />
      <Grove k={k} y={() => 560} from={-20} count={18} s={0.95} pine={k.next() < 0.4} />
      <path d={`M0 ${base - 8}H${W}V${H}H0z`} fill={k.near.fill} stroke={k.edge} strokeWidth="3.5" />
      {range(8).map((i) => <path key={i} d={trace((x) => base + 26 + i * 25 + Math.sin(x / 130 + i) * 5, (i * 97) % 200, W - ((i * 61) % 160))} fill="none" stroke={k.near.line} strokeWidth="2.2" strokeDasharray={i % 2 ? '130 30' : '70 22 180 40'} />)}
      {range(7).map((i) => {
        const tall = i === tower, w = Math.round(k.between(62, 84)), h = tall ? 268 : Math.round(k.between(112, 188)), roof = shade(k, k.pick([rust, sea, '#8a4b3a', gold]), 0.42), flat = k.next() < 0.3
        return (
          <g key={i} transform={`translate(${n(110 + i * 203 + k.between(-18, 18))} ${base})`} stroke={k.dark ? '#93a9b8' : ink} strokeWidth="3.4" strokeLinejoin="round">
            <path d={`M${-w} 0v${-h}h${w * 2}V0z`} fill={shade(k, k.pick(plaster), 0.58)} />
            <path d={tall ? `M${-w - 8} ${-h}L0 ${-h - 100}L${w + 8} ${-h}z` : flat ? `M${-w - 9} ${-h}v-17h${w * 2 + 18}v17z` : `M${-w - 14} ${-h}L${-w * 0.5} ${-h - 56}H${w * 0.5}L${w + 14} ${-h}z`} fill={roof} />
            {tall && <><circle cy={-h + 52} r="29" fill={k.lit ? '#f6d98a' : cream} /><path d={`M0 ${-h + 52}v-19M0 ${-h + 52}l13 8`} strokeLinecap="round" /></>}
            {range(Math.floor((h - (tall ? 100 : 30)) / 54)).map((row) => [-1, 1].map((side) => <Pane key={row + '' + side} x={side * w * 0.5 - 13} y={-h + (tall ? 100 : 22) + row * 54} w={26} h={30} lit={k.lit && k.next() < 0.75} />))}
            <path d="M-13 0v-38q13 -14 26 0V0z" fill={k.dark ? '#2b1d18' : '#7a4a30'} />
          </g>
        )
      })}
      {k.lit && range(3).map((s) => (
        <g key={s}>
          <path d={`M${30 + s * 460} 470q230 74 460 0`} fill="none" stroke={k.edge} strokeWidth="2.5" />
          {range(9).map((i) => { const t = (i + 0.5) / 9; return <circle key={i} cx={n(30 + s * 460 + 460 * t)} cy={n(477 + 148 * t * (1 - t))} r="7" fill="#ffd675" stroke={rust} strokeWidth="1.6" /> })}
        </g>
      ))}
      <Falling k={k} />
    </>
  )
}
const Car = ({ k }: { k: Look }) => <><path d="M-40 -8v-26l9 -5 9 -24h44l9 24 9 5v26z" fill={k.pick([rust, sea, gold])} /><path d="M-17 -39l6 -17h22l6 17z" fill="#bcd3d3" /></>
const Bus = ({ k }: { k: Look }) => <><path d="M-44 -8v-92q0 -10 10 -10h68q10 0 10 10v92z" fill={k.pick([rust, sea])} /><path d="M-34 -56v-40h68v40z" fill="#bcd3d3" /><path d="M-44 -46h88" strokeWidth="3" /></>
function Road({ k }: Place) {
  const bend = k.pick([-1, 1]) * k.between(200, 330), twist = k.between(3.6, 5), horizon = 446, down = H + 20 - horizon
  // Near the viewer the road is wide and low. It narrows as it climbs to the horizon.
  const at = (t: number) => { const z = 1 - Math.pow(1 - t, 2.1); return { y: H + 20 - down * z, x: 720 + Math.sin(t * twist) * bend * (1 - z * 0.55), w: 6 + 240 * Math.pow(1 - z, 1.15) } }
  const side = (by: -1 | 1) => range(41).map((i) => { const p = at(i / 40); return n(p.x + by * p.w) + ' ' + n(p.y) })
  const ride = k.pick(['car', 'bus', 'none']), spot = at(0.5), mark = at(0.31), markX = mark.x - Math.sign(bend) * (mark.w + 96), stone = k.next() < 0.66
  return (
    <>
      <Air k={k} horizon={horizon} />
      <Hill y={ridge(405, 58, 170, k.between(0, 6))} {...k.far} gap={17} rows={4} edge={k.edge} />
      <path d={`M0 ${horizon}H${W}V${H}H0z`} fill={k.mid.fill} stroke={k.edge} strokeWidth="3.5" />
      {range(15).map((i) => <path key={i} d={trace((x) => horizon + 10 + i * i * 1.75 + Math.sin(x / (90 + i * 9) + i) * (1.5 + i * 0.35), (i * 53) % 120)} fill="none" stroke={k.mid.line} strokeWidth={1.3 + i * 0.11} strokeDasharray={`${60 + i * 12} ${20 + i * 4}`} />)}
      <path d={`M${side(-1).join('L')}L${side(1).reverse().join('L')}z`} fill={k.dark ? '#333e48' : '#c9b898'} stroke={k.edge} strokeWidth="3.5" strokeLinejoin="round" />
      {range(13).map((i) => { const a = at(i / 13), b = at((i + 0.48) / 13); return <path key={i} d={`M${n(a.x - a.w * 0.035)} ${n(a.y)}H${n(a.x + a.w * 0.035)}L${n(b.x + b.w * 0.035)} ${n(b.y)}H${n(b.x - b.w * 0.035)}z`} fill={cream} /> })}
      {[0.78, 0.62, 0.5, 0.36, 0.24].map((t, i) => [-1, 1].map((by) => { const p = at(t), s = Math.min(1.9, 0.3 + p.w / 130); return k.next() < 0.8 && (i < 2 || by === Math.sign(bend)) && <Tree key={i + '' + by} x={p.x + by * (p.w + 56 + 110 * s)} y={p.y + 4} s={s} k={k} pine={i % 2 === 0} /> }))}
      {ride !== 'none' && (
        <g transform={`translate(${n(spot.x + spot.w * 0.45)} ${n(spot.y)}) scale(${(spot.w / 96).toFixed(2)})`} stroke={k.edge} strokeWidth="4" strokeLinejoin="round">
          {ride === 'car' ? <Car k={k} /> : <Bus k={k} />}<path d="M-36 -8v10h14v-10M36 -8v10h-14v-10" fill={ink} /><path d="M-36 -24h12M24 -24h12" stroke={k.lit ? '#ff9c6b' : '#e9c98e'} strokeWidth="7" />
        </g>
      )}
      <g transform={`translate(${n(markX)} ${n(mark.y)})`} stroke={k.edge} strokeWidth="4" strokeLinejoin="round">
        {stone ? <><path d="M-34 8v-64a34 34 0 0 1 68 0v64z" fill={shade(k, cream, 0.3)} /><path d="M-34 -52a34 36 0 0 1 68 0z" fill={gold} /><path d="M-16 -32h32M-16 -18h32" strokeWidth="3" /></>
          : <><path d="M0 8v-150" strokeWidth="9" /><path d="M-8 -138h84l22 17 -22 17h-84z" fill={shade(k, gold, 0.3)} /><path d="M8 -94h-78l-22 17 22 17h78z" fill={shade(k, cream, 0.3)} /></>}
      </g>
      <Birds k={k} /><Falling k={k} />
    </>
  )
}

/* Rooms. Each has a window or a picture in it, so the season and the light reach indoors as well. */
const outside = [Hills, Sea, Village, Summit]
type Box = { x: number; y: number; w: number; h: number }
/** A landscape inside a frame, with numbers of its own. */
function View({ k, x, y, w, h, box = '230 120 980 660' }: Box & { k: Look; box?: string }) {
  const Place = k.pick(outside)
  return <svg x={x} y={y} width={w} height={h} viewBox={box} preserveAspectRatio="xMidYMid slice"><Place k={lookOf(k.art, 1 + Math.floor(k.next() * 1000))} /></svg>
}
function Frame({ x, y, w, h, panes }: Box & { panes?: boolean }) {
  const bars = `M${x + w / 2} ${y}v${h}M${x} ${n(y + h * 0.44)}h${w}`
  return <g fill="none">{panes && <><path d={bars} stroke={ink} strokeWidth="15" /><path d={bars} stroke={cream} strokeWidth="8" /></>}<rect x={x} y={y} width={w} height={h} stroke={ink} strokeWidth="20" /><rect x={x} y={y} width={w} height={h} stroke={cream} strokeWidth="11" /></g>
}
const spines = [rust, sea, gold, leaf, '#7c3f3a', '#d9c7a4', '#44606b', '#a8764a']
/** A row of books standing on a shelf. */
function Books({ k, from, to, y }: { k: Look; from: number; to: number; y: number }) {
  const list: ReactNode[] = []
  for (let x = from; x < to - 20; ) {
    const i = list.length, w = Math.min(Math.round(k.between(24, 50)), to - x), h = Math.round(k.between(116, 176)), lean = i > 2 && x + w + 44 < to && k.next() < 0.09
    list.push(<g key={i} transform={lean ? `rotate(9 ${x} ${y})` : undefined}><path d={`M${x} ${y}v${-h}h${w}v${h}z`} fill={k.pick(spines)} /><path d={`M${x} ${n(y - h * 0.8)}h${w}M${x} ${n(y - h * 0.72)}h${w}M${x} ${y - 18}h${w}`} stroke={i % 2 ? cream : gold} strokeWidth="2.2" opacity="0.8" /></g>)
    x += w + (lean ? 34 : 0)
  }
  return <g stroke={ink} strokeWidth="3" strokeLinejoin="round">{list}</g>
}
type Thing = { x: number; y: number; k: Look }
function Plant({ x, y, k }: Thing) {
  const green = k.pick([leaf, '#3f6f52', '#7d9457'])
  return (
    <g transform={`translate(${x} ${y})`} stroke={ink} strokeWidth="3.4" strokeLinejoin="round">
      {[-62, -38, -14, 12, 36, 60].map((a, i) => { const l = 84 + (i % 3) * 12; return <path key={a} transform={`translate(0 -50) rotate(${a})`} d={`M0 0q-20 ${-l / 2} 0 ${-l}q20 ${l / 2} 0 ${l}z`} fill={i % 2 ? green : mix(green, cream, 0.25)} /> })}
      <path d="M-36 -54h72l-10 54h-52z" fill={k.pick([rust, gold, '#e7c9a4'])} />
    </g>
  )
}
const Globe = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} stroke={ink} strokeWidth="3.6" strokeLinejoin="round"><path d="M-34 0h68l-14 -18h-40zM0 -18v-18" fill={gold} /><circle cy="-88" r="50" fill={sea} /><path d="M-30 -118q24 -10 34 8t-8 30t-34 -2zM10 -80q24 -8 30 8t-18 26z" fill={gold} strokeWidth="2.4" /><path d="M0 -144a56 56 0 0 1 0 112" fill="none" strokeWidth="5" /></g>
)
const Cup = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} stroke={ink} strokeWidth="3.6" strokeLinejoin="round"><path d="M-42 -66h84v48q-42 34 -84 0z" fill={cream} /><path d="M42 -54q38 4 30 26t-36 16" fill="none" strokeWidth="8" /><path d="M-16 -78q-12 -20 2 -36M14 -78q-12 -20 2 -36" fill="none" strokeLinecap="round" /></g>
)
function Cat({ x, y, k }: Thing) {
  const coat = k.pick(['#4a5a64', '#c98246', '#e9dcc0', '#7a6656']), tail = 'M44 -6q52 4 44 -44q-4 -20 -20 -16'
  return (
    <g transform={`translate(${x} ${y})`} stroke={ink} strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round">
      <path d={tail} fill="none" strokeWidth="16" /><path d={tail} fill="none" stroke={coat} strokeWidth="9" />
      <path d="M-48 0q-10 -78 24 -104h48q36 26 26 104z" fill={coat} /><path d="M-32 -100q-10 -22 -4 -56l20 17h32l20 -17q6 34 -4 56q-32 22 -64 0z" fill={coat} /><path d="M-10 -20v-26M12 -20v-26" strokeWidth="2.4" opacity="0.6" />
    </g>
  )
}
const Stack = ({ x, y, k }: Thing) => (
  <g stroke={ink} strokeWidth="3.6" strokeLinejoin="round">{range(k.pick([2, 3, 4])).map((i) => { const w = Math.round(k.between(170, 236)); return <path key={i} d={`M${n(x - w / 2)} ${y - i * 31}h${w}v-31h${-w}z`} fill={k.pick(spines)} /> })}</g>
)
const Lantern = ({ x, y, k }: Thing) => (
  <g transform={`translate(${x} ${y})`} stroke={ink} strokeWidth="3.6" strokeLinejoin="round">
    {k.lit && <circle cy="-56" r="86" fill="#ffd675" opacity="0.35" stroke="none" />}
    <path d="M-34 0h68v-14h-68zM-26 -14v-72h52v72z" fill={k.lit ? '#ffd675' : '#d5dccf'} /><path d="M-34 -86h68l-18 -24h-32z" fill={rust} /><path d="M-16 -110q16 -30 32 0" fill="none" /><path d="M0 -22q-13 -18 0 -38q13 20 0 38z" fill={k.lit ? rust : cream} strokeWidth="2.4" />
  </g>
)
const Lamp = ({ x, y, k, flip }: Thing & { flip: boolean }) => (
  <g transform={`translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}`} stroke={ink} strokeLinejoin="round" strokeLinecap="round">
    {k.lit && <path d="M62 -218l-78 218h300l-96 -190z" fill="#f6d98a" stroke="none" opacity="0.42" />}
    <path d="M-46 0h92l-12 -16h-68z" fill={rust} strokeWidth="3.6" /><path d="M0 -16l-34 -118 108 -96" fill="none" strokeWidth="9" /><circle cx="-34" cy="-134" r="9" fill={gold} strokeWidth="3.6" /><path d="M44 -226q22 -60 86 -42l26 66 -90 36z" fill={k.pick([sea, rust, leaf])} strokeWidth="3.6" />
  </g>
)
function Wall({ k }: Place) {
  const paper = k.dark ? mix(k.pick(['#ead9b8', '#d5dccf', '#e5cbb4', '#cfd8d6']), '#33404a', 0.5) : k.pick(['#ead9b8', '#d5dccf', '#e5cbb4', '#cfd8d6']), line = mix(paper, '#7a5a2f', 0.35)
  return (
    <>
      <rect width={W} height={H} fill={paper} />
      {k.next() < 0.4 ? range(14).map((r) => <path key={r} d={`M${r % 2 ? 30 : 0} ${r * 54 + 20}H${W}`} stroke={line} strokeWidth="9" strokeLinecap="round" strokeDasharray="0.1 60" />) : range(48).map((i) => <path key={i} d={`M${i * 30 + 15} 0V${H}`} stroke={line} strokeWidth={i % 2 ? 1.6 : 3.6} opacity="0.6" />)}
    </>
  )
}
function Table({ y, k }: { y: number; k: Look }) {
  const wood = shade(k, '#9b6a3f', 0.35)
  return <><rect y={y} width={W} height={H - y} fill={wood} /><path d={`M0 ${y}H${W}`} stroke={ink} strokeWidth="5" />{range(Math.ceil((H - y) / 22)).map((i) => <path key={i} d={trace((x) => y + 20 + i * 22 + Math.sin(x / 120 + i * 2) * 4)} fill="none" stroke={mix(wood, '#2a1608', 0.45)} strokeWidth="2.4" opacity="0.7" />)}</>
}
function Window({ k }: Place) {
  const cloth = shade(k, k.pick([rust, sea, '#7d9457', '#c08a4a', '#8a4b56']), 0.3), first = k.pick([0, 1, 2, 3, 4]), step = k.pick([1, 2]), things = [Stack, Cup, Plant, Cat, Lantern]
  return (
    <>
      <Wall k={k} /><View k={k} x={430} y={84} w={580} h={540} /><Frame x={430} y={84} w={580} h={540} panes />
      {[0, 1].map((s) => <g key={s} transform={s ? `translate(${W} 0) scale(-1 1)` : undefined}><path d="M250 0H470C450 250 380 430 286 640H230z" fill={cloth} stroke={ink} strokeWidth="4" />{range(7).map((i) => <path key={i} d={`M${280 + i * 27} 0C${274 + i * 22} 240 ${262 + i * 12} 440 ${246 + i * 6} 632`} fill="none" stroke={mix(cloth, ink, 0.45)} strokeWidth="2.6" />)}</g>)}
      <Table k={k} y={650} />
      {[530, 730, 920].map((x, i) => { const Thing = things[(first + i * step) % 5]; return <Thing key={x} x={x} y={692} k={k} /> })}
    </>
  )
}
function Reading({ k }: Place) {
  const wood = shade(k, '#8a5c38', 0.4), deep = mix(wood, '#1a0f08', 0.45), x = k.next() < 0.5 ? 800 : 340, shelves = [215, 425, 640]
  return (
    <>
      <rect width={W} height={H} fill={deep} />
      {[[40, x - 26], [x + 326, 1400]].map(([a, b], part) => shelves.map((y, row) => {
        const spare = b - a > 400 && k.next() < 0.8, first = k.next() < 0.5, at = first ? a + 76 : b - 76
        return <g key={part + '' + row}><Books k={k} from={spare && first ? a + 160 : a} to={spare && !first ? b - 160 : b} y={y} />{spare && (row === 1 ? <Plant x={at} y={y} k={k} /> : <Globe x={at} y={y} />)}</g>
      }))}
      {shelves.map((y) => <path key={y} d={`M20 ${y}h1400v20H20z`} fill={wood} stroke={ink} strokeWidth="3.6" />)}
      <path d="M0 0h40v820H0zM1400 0h40v820h-40z" fill={wood} stroke={ink} strokeWidth="3.6" />
      <View k={k} x={x} y={130} w={300} h={420} box="420 120 600 840" /><Frame x={x} y={130} w={300} h={420} panes />
      <path d={`M${x - 30} 556h360v26h-360z`} fill={wood} stroke={ink} strokeWidth="3.6" />
      <g transform={`translate(${x + 150} 556)`} stroke={ink} strokeWidth="3.6" strokeLinejoin="round"><path d="M0 -12q-50 -34 -118 -14v-58q68 -20 118 14q50 -34 118 -14v58q-68 -20 -118 14z" fill={cream} /><path d="M0 -12v-58" /><path d="M-100 -44q44 -10 84 8M-100 -60q44 -10 84 8M100 -44q-44 -10 -84 8M100 -60q-44 -10 -84 8" fill="none" strokeWidth="2.2" opacity="0.7" /></g>
      <path d="M0 660h1440v160H0z" fill={wood} stroke={ink} strokeWidth="3.6" />{range(6).map((i) => <path key={i} d={trace((px) => 684 + i * 24 + Math.sin(px / 150 + i) * 4)} fill="none" stroke={deep} strokeWidth="2.4" opacity="0.7" />)}
    </>
  )
}
function Cinema({ k }: Place) {
  const cloth = k.pick(['#8f2f2a', '#235460', '#7a3f58', '#2f5a48']), dim = mix(cloth, '#140b0d', 0.5)
  return (
    <>
      <rect width={W} height={H} fill="#2a1d22" /><path d="M330 170L0 820H1440L1110 170z" fill="#f6d98a" opacity="0.12" />
      <View k={k} x={330} y={180} w={780} h={372} box="150 200 1140 544" /><rect x="330" y="180" width="780" height="372" fill="none" stroke={ink} strokeWidth="20" /><rect x="330" y="180" width="780" height="372" fill="none" stroke={gold} strokeWidth="9" />
      {[0, 1].map((s) => <g key={s} transform={s ? `translate(${W} 0) scale(-1 1)` : undefined}><path d="M0 0H300q26 180 -8 330t20 490H0z" fill={cloth} stroke={ink} strokeWidth="4" />{range(8).map((i) => <path key={i} d={`M${22 + i * 36} 0q22 190 -6 340t${8 + i} 480`} fill="none" stroke={dim} strokeWidth={i % 2 ? 7 : 3} />)}</g>)}
      <path d={`M0 0H${W}V96${'q-72 62 -144 0'.repeat(10)}z`} fill={cloth} stroke={ink} strokeWidth="4" />
      {range(23).map((i) => <circle key={i} cx={346 + i * 34} cy="156" r="7" fill={i % 3 === k.art.seed % 3 ? '#fff1c4' : '#ffd675'} stroke={rust} strokeWidth="1.6" />)}
      {[0, 1].map((row) => range(10).map((i) => (
        <g key={row + '' + i} transform={`translate(${n((row ? 80 : 0) + i * 160 + k.between(-8, 8))} ${640 + row * 104}) scale(${1 + row * 0.24})`} stroke={dim} strokeWidth="3">
          {k.next() < 0.7 && <><circle cy="-58" r="28" fill="#181116" />{i % 3 === 1 && <circle cx="18" cy="-84" r="13" fill="#181116" />}</>}
          <path d="M-62 60v-70q0 -24 24 -24h76q24 0 24 24v70z" fill={mix(cloth, '#140b0d', 0.3 + row * 0.15)} />
        </g>
      )))}
    </>
  )
}
function Study({ k }: Place) {
  const flip = k.next() < 0.5, board = k.pick(['#2f4a45', '#2b3f52', '#3d3a36'])
  // A small tree of points. Each is joined to an earlier one, as ideas are.
  const points = range(k.pick([8, 9, 10, 11])).map((i) => ({ x: Math.round(450 + (i % 4) * 180 + k.between(-40, 40)), y: Math.round(258 + Math.floor(i / 4) * 106 + k.between(-22, 22)), to: i ? Math.max(0, i - k.pick([1, 1, 4])) : -1 }))
  return (
    <>
      <Wall k={k} />
      <rect x="360" y="196" width="720" height="360" fill={board} stroke={ink} strokeWidth="22" /><rect x="360" y="196" width="720" height="360" fill="none" stroke="#b98a54" strokeWidth="13" />
      <g stroke={cream} fill="none" strokeWidth="3.4" strokeLinecap="round">
        {points.map((p, i) => p.to >= 0 && <path key={i} d={`M${p.x} ${p.y}L${points[p.to].x} ${points[p.to].y}`} strokeDasharray={i % 4 === 3 ? '10 10' : undefined} />)}
        {points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={14 + (i % 3) * 5} fill={i % 3 ? board : k.pick([gold, '#d9755a', '#8fb7ae'])} />)}
      </g>
      <Table k={k} y={610} />
      <Lamp k={k} x={flip ? 1210 : 230} y={650} flip={flip} /><Stack x={flip ? 250 : 1190} y={664} k={k} />
      <g transform="translate(720 690)" stroke={ink} strokeWidth="3.6" strokeLinejoin="round"><path d="M0 -10q-70 -30 -190 -8l26 -70q96 -18 164 10q68 -28 164 -10l26 70q-120 -22 -190 8z" fill={cream} /><path d="M0 -10v-68" /><path d="M-160 -38q70 -14 140 6M-152 -56q66 -12 130 6M160 -38q-70 -14 -140 6M152 -56q-66 -12 -130 6" fill="none" strokeWidth="2.2" opacity="0.6" /><path d="M96 -112l78 70 -18 6 -70 -64z" fill={gold} /></g>
      <Cup x={flip ? 440 : 1000} y={690} />
    </>
  )
}
function Making({ k }: Place) {
  const flip = k.next() < 0.5, at = flip ? 910 : 530, other = flip ? 380 : 1060, legs = 'M-40 160L-170 700M40 160L170 700M0 150V640'
  return (
    <>
      <Wall k={k} />
      <g transform={`translate(${at} 0)`} strokeLinejoin="round"><path d={legs} stroke={ink} strokeWidth="19" /><path d={legs} stroke="#b98a54" strokeWidth="12" /></g>
      <View k={k} x={at - 250} y={210} w={500} h={320} box="200 160 1040 666" /><Frame x={at - 250} y={210} w={500} h={320} />
      <path d={`M${at - 210} 540h420v22h-420z`} fill="#b98a54" stroke={ink} strokeWidth="3.6" />
      <Table k={k} y={624} />
      <g transform={`translate(${other} 662) rotate(${flip ? -9 : 9})`} stroke={ink} strokeWidth="4" strokeLinejoin="round">
        <path d="M-12 -226v-200h24v200zM-18 -426l-4 -54h44l-4 54z" fill="#5c4130" />{range(7).map((i) => <path key={i} d={`M-12 ${-252 - i * 24}h24`} strokeWidth="2" stroke={cream} />)}
        <path d="M0 0c-96 0 -112 -96 -62 -128c-34 -34 -16 -112 62 -112s96 78 62 112c50 32 34 128 -62 128z" fill={k.pick(['#c98246', '#a8552f', '#d9a03f'])} /><circle cy="-134" r="27" fill={ink} /><path d="M-30 -46h60" strokeWidth="9" /><path d="M-5 -46V-470M5 -46V-470" stroke={cream} strokeWidth="1.8" />
      </g>
      <g transform={`translate(${(at + other) / 2 + (flip ? -44 : 44)} 704)`} stroke={ink} strokeWidth="3.6" strokeLinejoin="round">
        {[-30, -12, 8, 28].map((a) => <g key={a} transform={`translate(${a * 0.6} -70) rotate(${a})`}><path d="M0 0v-92" stroke="#b98a54" strokeWidth="7" /><path d="M-8 -92q-4 -34 8 -50q12 16 8 50z" fill={k.pick([rust, sea, gold, leaf])} /></g>)}
        <path d="M-42 -76h84l-8 76h-68z" fill="#d5dccf" /><path d="M-38 -44h76" strokeWidth="2.4" />
      </g>
      <g transform={`translate(${at} 752)`} stroke={ink} strokeWidth="3.6"><path d="M-130 0q-10 -54 96 -58q120 -4 136 40q8 42 -62 34q-30 -4 -44 14q-110 20 -126 -30z" fill="#d9b07c" />{[rust, gold, leaf, sea, cream].map((c, i) => <ellipse key={c} cx={-84 + i * 38} cy={-26 + (i % 2) * 12} rx="17" ry="10" fill={c} strokeWidth="2.4" />)}</g>
    </>
  )
}
const stitches = ['M0 -50L50 0L0 50L-50 0z', 'M0 -50Q50 0 0 50Q-50 0 0 -50z', 'M-50 50L0 -50L50 50z', 'M-50 0A50 50 0 0 1 50 0L0 50z', 'M0 -50L16 -16L50 0L16 16L0 50L-16 16L-50 0L-16 -16z']
/**
 * A woven cloth with one band for each figure printed on the page. A figure of 60 or less gives exactly that many
 * stitches. It is made from what the page shows, so a figure left out of a shared copy is not woven into it.
 */
function Pattern({ k, figures }: { k: Look; figures: Leaf['figures'] }) {
  const values = figures.map((f) => Math.abs(Math.round(f.value))), bands = values.length >= 3 ? values : [...values, ...values, ...values].slice(0, 3)
  const high = H / (bands.length + 1), threads = k.dark ? ['#f0b95a', '#8fb7ae', '#d9755a', cream] : [rust, sea, gold, leaf]
  return (
    <>
      <rect width={W} height={H} fill={k.dark ? night : cream} />
      {range(52).map((i) => <path key={i} d={`M0 ${i * 16 + 8}H${W}`} stroke={k.dark ? '#34495a' : '#e0cda6'} strokeWidth="2" strokeDasharray={i % 2 ? '7 5' : '5 7'} />)}
      {bands.map((v, b) => {
        const count = Math.max(1, v <= 60 ? v : 16 + (v % 41)), step = W / count, y = high * (b + 1), half = high * 0.36, across = Math.min(step * 0.46, half * 1.6)
        return (
          <g key={b} stroke={k.edge} strokeWidth={Math.min(2.6, across * 0.14).toFixed(1)} strokeLinejoin="round">
            <path d={`M0 ${n(y - high * 0.45)}H${W}M0 ${n(y + high * 0.45)}H${W}`} stroke={threads[b % 4]} strokeWidth="6" />
            {range(count).map((i) => <path key={i} transform={`translate(${n((i + 0.5) * step)} ${n(y)}) scale(${(across / 50).toFixed(3)} ${(half / 50).toFixed(3)})`} fill={threads[i % 2 ? b % 4 : (b + 2) % 4]} vectorEffect="non-scaling-stroke" d={stitches[(b + k.art.seed) % 5]} />)}
          </g>
        )
      })}
    </>
  )
}

const places = { Hills, Sea, Summit, Village, Road, Window, Reading, Cinema, Study, Making }
export type Drawing = keyof typeof places | 'Night' | 'Pattern'
/** One engraving with its own season, light and numbers. */
export function Varied({ name, art, figures }: { name: Drawing; art: Art; figures: Leaf['figures'] }) {
  if (name === 'Pattern') return <Pattern k={lookOf(art)} figures={figures} />
  if (name === 'Night') return <Hills k={lookOf({ ...art, light: 'Night' })} home />
  const Place = places[name]
  return <Place k={lookOf(art)} />
}
