import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { WinterDB } from '../../core/database'
import { mix, range } from '../keepsakes/lines'
import { arrange, choicesOf, type Content } from './content'
import { Cloth, Cover } from './Cover'
import { Culture } from './Culture'
import { Drawer, Letter } from './Letter'
import { endsOf } from './line'
import { Made } from './Made'
import { Mind } from './Mind'
import { Motion } from './Motion'
import { Opening } from './Opening'
import { planOf, sheet, wingName, type Leaf, type Note, type Plan } from './pages'
import { lang, Paper, TheLine } from './parts'
import { Road } from './Road'
import { lightAt, tonesOf } from './style'
import { Room, tonesFor, useHung, type Cast } from './Wall'
import { widthOf } from './walls'
import { Windows } from './Windows'
import { World } from './World'

/** The Yearbook: A4 pages with a cover, openings, folios and notes. It is the same model as the Journey, laid out for paper. */
const { w: W, h: H } = sheet
const cast: Cast = { rooms: { opening: Opening, mind: Mind, culture: Culture, made: Made, world: World, motion: Motion, road: Road }, Windows, Letter, Drawer }
const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

export type Bound = { plan: Plan; page: (leaf: Leaf) => ReactNode; ready: boolean }
/** Everything a book needs to draw any of its pages. `allowed` leaves out photographs that may not be shown. */
export function useBook(db: WinterDB, content: Content, { allowed, notes = true, shared = false }: { allowed?: ReadonlySet<string>; notes?: boolean; shared?: boolean } = {}): Bound {
  const r = useMemo(() => arrange(content.snapshot, content), [content]), c = useMemo(() => choicesOf(content), [content])
  const plan = useMemo(() => planOf(content, r, { notes, shared }), [content, r, notes, shared]), ends = useMemo(() => endsOf(plan.order), [plan.order])
  const hung = useHung(db, r, c.style, allowed, c.coverPhoto)
  const light = (i: number) => lightAt(i, plan.order.length), day = tonesOf({ ...c.style, paper: c.style.paper === 'dark' ? 'smooth' : c.style.paper }, 'Noon')
  const page = (leaf: Leaf): ReactNode => {
    if (leaf.kind === 'cover') return <Cover r={r} c={c} hung={hung} cast={cast} />
    if (leaf.kind === 'back') return <svg className="wr-art" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">{c.style.cover === 'cloth' ? <Cloth t={tonesOf(c.style, 'Dusk')} seed={r.seed} /> : <rect width={W} height={H} fill={tonesOf(c.style, 'First light').ground} />}</svg>
    if (leaf.kind === 'letter') return <Room id="letter" r={r} choices={c} light={light(leaf.place)} w={W} h={H} ends={ends[leaf.place]} hung={hung} page part={{ of: leaf.of, at: leaf.at }} letter={leaf.text} cast={cast} />
    if (leaf.kind === 'chapter') {
      const rendition = leaf.id === 'drawer' ? undefined : c.style.renditions[leaf.id], whole = widthOf(leaf.id, r, W, H, true, rendition)
      return <div className="wr-window" aria-hidden={leaf.at ? true : undefined}><div style={{ width: whole, transform: `translateX(${-leaf.at * W}px)` }}><Room id={leaf.id} r={r} choices={c} light={light(leaf.place)} w={W} h={H} ends={ends[leaf.place]} hung={hung} page cast={cast} /></div></div>
    }
    if (leaf.kind === 'numeral') {
      const t = tonesFor(c.style, leaf.id, light(leaf.place)), y = ends[leaf.place].enter * H
      return (
        <div className={'wr-numeral wr-letters-' + t.letters} style={{ color: t.ink }}>
          <svg className="wr-art" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><rect width={W} height={H} fill={t.ground} /><Paper w={W} h={H} colour={t.faint} kind={t.paper} seed={r.seed} /><TheLine t={t} d={`M0 ${y}H${W}`} /></svg>
          <b>{numerals[leaf.place]}</b><span lang={lang(wingName(leaf.id, c, r))}>{wingName(leaf.id, c, r)}</span>
        </div>
      )
    }
    const t = day, paper = <svg className="wr-art" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><rect width={W} height={H} fill={leaf.kind === 'inside' ? mix(t.ground, t.line, 0.13) : t.ground} />{leaf.kind === 'inside' ? <Endpaper colour={mix(t.ground, t.line, 0.42)} seed={r.seed} /> : <Paper w={W} h={H} colour={t.faint} kind={t.paper} seed={r.seed} />}</svg>
    const look = { color: t.ink, '--quiet': t.quiet, '--line': t.line, '--faint': t.faint, '--ink': t.ink } as React.CSSProperties
    return (
      <div className={'wr-text wr-text-' + leaf.kind + ' wr-letters-' + t.letters} style={look}>
        {paper}
        {leaf.kind === 'title' && <><h2 lang={lang(c.title)} style={{ fontSize: Math.max(38, Math.min(96, 900 / Math.max(6, [...c.title].length) + 20)) }}>{c.title}</h2>{c.title !== r.span.dates && <p className="wr-text-dates">{r.span.dates}</p>}<svg width="634" height="30" viewBox="0 0 634 30" aria-hidden="true"><TheLine t={t} d="M0 15C160 15 190 27 317 15S500 4 634 15" /></svg><Words text={leaf.text} /></>}
        {leaf.kind === 'words' && <Words text={leaf.text} />}
        {leaf.kind === 'contents' && <><h2>Contents</h2><ol>{plan.order.map((id, i) => <li key={id}><i>{numerals[i]}</i><span lang={lang(wingName(id, c, r))}>{wingName(id, c, r)}</span><b>{plan.folios[id]}</b></li>)}{plan.notes && <li><i /><span>Notes: every record and figure in these pages</span><b>{plan.notes}</b></li>}</ol><p>In each picture one thing stands for one record: a spine for a book, a stub for a title, a stamp for a place. The red line is only a line. It begins on the first page and ends in the letter.</p></>}
        {leaf.kind === 'notes' && <>{leaf.first && <h2>Notes</h2>}<div className="wr-columns" data-first={leaf.first || undefined}>{leaf.columns.map((list, i) => <div key={i}>{list.map((x, k) => <NoteLine key={k} note={x} />)}</div>)}</div></>}
      </div>
    )
  }
  return { plan, page, ready: !!hung.large && !!hung.plates }
}
const Words = ({ text }: { text: string }) => <div className="wr-text-words">{text && text.split(/\n{2,}/).map((p, i) => <p key={i} lang={lang(p)}>{p}</p>)}</div>
const NoteLine = ({ note }: { note: Note }) => ('head' in note ? <h3 lang={lang(note.head)}>{note.head}</h3> : <p lang={note.hindi ? 'hi' : undefined}>{note.lead && <b>{note.lead} </b>}{note.text}</p>)
/** Marbled endpapers would be a photograph. This is a comb drawn once through ruled colour. */
const Endpaper = ({ colour, seed }: { colour: string; seed: number }) => <path d={range(Math.ceil(H / 22) + 4).map((i) => `M-10 ${i * 22 - 40}` + range(10).map((k) => `q22 ${(seed % 2 ? 34 : 26) * (k % 2 ? -1 : 1)} 44 0t44 0`).join('')).join('')} fill="none" stroke={colour} strokeWidth="1.3" />

/** One page at its printed size. */
export function Sheet({ leaf, children, label }: { leaf: Leaf; children: ReactNode; label: string }) {
  const bare = leaf.kind === 'cover' || leaf.kind === 'back' || leaf.kind === 'inside'
  return <article className={'wr-leaf wr-leaf-' + leaf.kind} data-page={leaf.folio} data-side={leaf.folio % 2 ? 'right' : 'left'} aria-label={label}>{children}{!bare && <span className="wr-folio" aria-hidden="true">{leaf.folio}</span>}</article>
}
export const nameOfLeaf = (leaf: Leaf, c: Content) => 'Page ' + leaf.folio + (leaf.kind === 'chapter' || leaf.kind === 'numeral' ? ': ' + wingName(leaf.id, c, c.snapshot) : leaf.kind === 'letter' ? ': the letter' : leaf.kind === 'cover' ? ': the cover' : leaf.kind === 'back' ? ': the back cover' : leaf.kind === 'contents' ? ': contents' : leaf.kind === 'notes' ? ': notes' : leaf.kind === 'title' ? ': title page' : '')

/**
 * A book on the screen: two facing pages, or one on a phone. The whole of it is laid out only while it is printed.
 * `at` is the page to open, by its folio.
 */
export function BookView({ book, content, at, turn, single = false, tools, name }: { book: Bound; content: Content; at: number; turn: (folio: number) => void; single?: boolean; tools?: ReactNode; /** The name a printed file begins with. */ name: string }) {
  const box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0), [printing, print] = useState(false), { plan, page, ready } = book
  useEffect(() => {
    const el = box.current
    if (!el) return
    const watch = new ResizeObserver(() => setWidth(el.clientWidth))
    watch.observe(el)
    setWidth(el.clientWidth)
    return () => watch.disconnect()
  }, [])
  // Also when the print dialog is opened from the browser's own menu.
  useEffect(() => {
    const before = () => flushSync(() => print(true)), after = () => print(false)
    addEventListener('beforeprint', before)
    addEventListener('afterprint', after)
    return () => { removeEventListener('beforeprint', before); removeEventListener('afterprint', after) }
  }, [])
  const last = plan.leaves.length, here = Math.max(1, Math.min(last, at)), one = single || width < 640
  const left = one ? here : here === 1 ? 1 : here - (here % 2), pair = one ? [here] : left === 1 ? [1] : left === last ? [last] : [left, left + 1]
  const scale = width ? Math.min(1, width / (W * (one ? 1 : 2))) : 0, step = (way: number) => turn(Math.max(1, Math.min(last, one ? here + way : way < 0 ? left - 1 : (pair.at(-1) ?? left) + 1)))
  return (
    <div className="wr-book">
      <div className="wr-book-bar">
        <button type="button" className="wr-button" disabled={here <= 1} onClick={() => step(-1)}>Previous</button>
        <label><span className="wr-hidden">Go to page</span><select value={pair[0]} onChange={(e) => turn(Number(e.target.value))}>{plan.leaves.filter((l) => one || l.folio === 1 || l.folio % 2 === 0).map((l) => <option key={l.key} value={l.folio}>{nameOfLeaf(one || l.folio === 1 ? l : best(plan.leaves[l.folio - 1], plan.leaves[l.folio]), content)}</option>)}</select></label>
        <button type="button" className="wr-button" disabled={pair.at(-1)! >= last} onClick={() => step(1)}>Next</button>
        {tools}
      </div>
      <div ref={box} className="wr-spread" style={{ height: H * scale, justifyContent: 'center' }}>
        {!ready && <p role="status" className="wr-hidden">Opening photographs…</p>}
        {scale > 0 && pair.map((folio) => { const leaf = plan.leaves[folio - 1]; return leaf && <div key={leaf.key} className="wr-scaled" style={{ width: W * scale, height: H * scale }}><div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: W, height: H }}><Sheet leaf={leaf} label={nameOfLeaf(leaf, content)}>{page(leaf)}</Sheet></div></div> })}
      </div>
      {printing && <div className="wr-printing" data-name={name}>{plan.leaves.map((leaf) => <Sheet key={leaf.key} leaf={leaf} label={nameOfLeaf(leaf, content)}>{page(leaf)}</Sheet>)}</div>}
    </div>
  )
}
/** The more telling of two facing pages. */
const best = (a: Leaf, b: Leaf | undefined) => (b && (a.kind === 'inside' || (a.kind === 'contents' && b.kind === 'chapter')) ? b : a)

/** Opens the print dialog once every letter form is there. The title of the window becomes the name of the file. */
export async function printBook(name: string) {
  const old = document.title
  await document.fonts.ready
  document.title = name
  try { window.print() } finally { setTimeout(() => { document.title = old }, 500) }
}
