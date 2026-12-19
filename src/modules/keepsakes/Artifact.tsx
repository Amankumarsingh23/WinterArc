import type { ReactNode } from 'react'
import '@fontsource/fraunces/latin-400.css'
import '@fontsource/fraunces/latin-600.css'
import '@fontsource/fraunces/latin-400-italic.css'
import type { Composition, Leaf } from '../../core/keepsake-schema'
import { formatDay } from '../../core/date-label'
import type { Plate, Plates } from '../press/photos'
import { dateText, isHindi, papers, periodText } from './compose'
import type { PhotoState } from './repository'
import { Frame, Postmark, Scene, Stamp, Tape } from './Scenes'
import './artifact.css'

/**
 * The printed keepsake, renderer 1. It draws exactly what its composition holds and reads nothing else, so a
 * copy made for sharing cannot contain something that was left out. Everything written is rendered as text.
 */
export type Shown = { plates: Plates; states: ReadonlyMap<string, PhotoState> }
type Photo = Leaf['photos'][number]

const gone: Record<Exclude<PhotoState, 'ready'>, string> = {
  deleted: 'This photograph was deleted from Memory Lane.',
  hidden: 'This photograph is hidden in Memory Lane.',
  replaced: 'A different picture was stored in place of this photograph.',
}
const lang = (text: string) => (isHindi(text) ? 'hi' : undefined)
const Prose = ({ text, className }: { text: string; className: string }) => (
  <div className={className}>{text.split(/\r?\n[ \t]*\r?\n+/).filter((p) => p.trim()).map((p, i) => <p key={i} lang={lang(p)}>{p.trim()}</p>)}</div>
)
/** Longer titles step down in size, and never below a readable one. */
const Title = ({ text }: { text: string }) => <h2 className={'ka-title' + (text.length > 110 ? ' ka-title-s' : text.length > 44 ? ' ka-title-m' : '')} lang={lang(text)}>{text}</h2>
const ratioOf = (plate: Plate | undefined) => plate?.ratio ?? 3 / 2

function Picture({ photo, shown, caption = true, tape }: { photo: Photo; shown: Shown; caption?: boolean; tape?: number }) {
  const state = shown.states.get(photo.id), plate = shown.plates.get(photo.id)
  return (
    <figure className="ka-photo" style={{ flex: ratioOf(plate) + ' 1 0%' }}>
      {tape !== undefined && <Tape turn={tape} />}
      {state === 'ready' && plate ? <img src={plate.url} alt={photo.caption || 'Photograph of ' + dateText(photo.date)} style={{ aspectRatio: String(plate.ratio) }} /> : <p className="ka-gone">{state && state !== 'ready' ? gone[state] : 'Opening photograph…'}</p>}
      {caption && photo.caption && <figcaption lang={lang(photo.caption)}>{photo.caption}</figcaption>}
    </figure>
  )
}
/** Rows of whole photographs. Each keeps its proportions, and those in a row share a height. */
function Gallery({ photos, shown, tall, wide, tape }: { photos: Photo[]; shown: Shown; tall: number; wide: number; tape?: boolean }) {
  if (!photos.length) return null
  const size = photos.length === 1 ? 1 : photos.length <= 4 ? 2 : 3
  const rows = Array.from({ length: Math.ceil(photos.length / size) }, (_, i) => photos.slice(i * size, i * size + size))
  return rows.map((row, r) => {
    const sum = row.reduce((s, p) => s + ratioOf(shown.plates.get(p.id)), 0)
    return <div key={r} className="ka-row" style={{ maxWidth: Math.min(wide, Math.round(sum * tall)) + 'mm' }}>{row.map((p, i) => <Picture key={p.id} photo={p} shown={shown} tape={tape ? ((r + i) % 3) * 3 - 3 : undefined} />)}</div>
  })
}
const Items = ({ leaf }: { leaf: Leaf }) => leaf.items.length ? (
  <ul className={'ka-items' + (leaf.items.length > 7 ? ' ka-items-many' : '')}>{leaf.items.map((i) => <li key={i.key}><span className="ka-kind">{i.kind}</span>{i.text && <span className="ka-text" lang={lang(i.text)}>{i.text}</span>}</li>)}</ul>
) : null
const Figures = ({ leaf }: { leaf: Leaf }) => leaf.figures.length ? (
  <dl className="ka-figures">{leaf.figures.map((f) => <div key={f.metric}><dt>{f.label}</dt><dd>{f.value.toLocaleString('en-IN')}</dd></div>)}</dl>
) : null
const Quote = ({ c }: { c: Composition }) => c.quote ? (
  <blockquote className="ka-quote"><Prose className="ka-quote-text" text={c.quote.text} />{c.quote.credit && <footer lang={lang(c.quote.credit)}>{c.quote.credit}</footer>}</blockquote>
) : null
const Words = ({ c }: { c: Composition }) => c.reflection.trim() ? <Prose className="ka-words" text={c.reflection} /> : null

function Portrait({ c, shown }: { c: Composition; shown: Shown }) {
  const leaf = c.leaves[0], small = c.size === 'Compact', scrap = c.design === 'Scrapbook'
  const wide = small ? 122 : 174
  const tall = (small ? 70 : 100) * (c.design === 'Minimal' ? 1.1 : 1) * (leaf.photos.length > 4 ? 0.5 : leaf.photos.length > 1 ? 0.72 : 1)
  return (
    <>
      <header className="ka-head"><p className="ka-kicker">A daily portrait</p><p className="ka-date">{dateText(leaf.date, true)}</p></header>
      <Title text={c.title} />
      {c.subtitle && <p className="ka-subtitle" lang={lang(c.subtitle)}>{c.subtitle}</p>}
      <Gallery photos={leaf.photos} shown={shown} tall={tall} wide={scrap ? wide - 14 : wide} tape={scrap} />
      {!leaf.photos.length && c.scene !== 'None' && <div className="ka-engraving"><Scene name={c.scene} art={c.art} figures={leaf.figures} /></div>}
      <div className={'ka-body' + (leaf.figures.length && leaf.items.length ? ' ka-two' : '')}><Items leaf={leaf} /><Figures leaf={leaf} /></div>
      <Quote c={c} />
      <Words c={c} />
    </>
  )
}
function Comparison({ c, shown }: { c: Composition; shown: Shown }) {
  const small = c.size === 'Compact'
  return (
    <>
      <header className="ka-head"><p className="ka-kicker">Then &amp; Now</p><p className="ka-date">{c.leaves[0].date.slice(4) === c.leaves[1].date.slice(4) ? formatDay(c.leaves[0].date, { day: 'numeric', month: 'long' }) : ''}</p></header>
      <Title text={c.title} />
      {c.subtitle && <p className="ka-subtitle" lang={lang(c.subtitle)}>{c.subtitle}</p>}
      <div className="ka-pair">
        {c.leaves.map((leaf) => (
          <section key={leaf.date}>
            <h3 className="ka-year">{leaf.date.slice(0, 4)}</h3><p className="ka-date">{dateText(leaf.date, true)}</p>
            {leaf.photos.map((p, i) => <div key={p.id} className="ka-row" style={{ maxWidth: Math.round(ratioOf(shown.plates.get(p.id)) * (small ? 50 : 72)) + 'mm' }}><Picture photo={p} shown={shown} tape={c.design === 'Scrapbook' ? (i % 2 ? 3 : -2) : undefined} /></div>)}
            <Items leaf={leaf} /><Figures leaf={leaf} />
            {!leaf.photos.length && !leaf.items.length && !leaf.figures.length && <p className="ka-none">Nothing was chosen for this day.</p>}
          </section>
        ))}
      </div>
      <Quote c={c} />
      <Words c={c} />
    </>
  )
}
function Front({ c, shown }: { c: Composition; shown: Shown }) {
  const leaf = c.leaves[0], photo = leaf.photos[0], when = periodText(leaf)
  const label = <div className="ka-strip"><Title text={c.title} />{c.subtitle && <p className="ka-subtitle" lang={lang(c.subtitle)}>{c.subtitle}</p>}{(c.place || when) && <p className="ka-date" lang={lang(c.place)}>{[c.place, when].filter(Boolean).join(' · ')}</p>}</div>
  if (c.design === 'Lettering') return <><Frame /><div className="ka-lettering">{label}</div></>
  if (c.design === 'Engraving' || !photo) return <div className="ka-front"><div className="ka-plate"><Scene name={c.scene} art={c.art} /></div>{label}</div>
  const state = shown.states.get(photo.id), plate = shown.plates.get(photo.id)
  return (
    <div className={'ka-front' + (ratioOf(plate) < 1.12 ? ' ka-upright' : '')}>
      <div className="ka-plate">{state === 'ready' && plate ? <img src={plate.url} alt={photo.caption || 'Photograph'} /> : <p className="ka-gone">{state && state !== 'ready' ? gone[state] : 'Opening photograph…'}</p>}</div>
      {label}
    </div>
  )
}
function Back({ c }: { c: Composition }) {
  const leaf = c.leaves[0], day = leaf.date.length === 10 ? formatDay(leaf.date, { day: 'numeric', month: 'short' }).toUpperCase() : leaf.date.length === 7 ? formatDay(leaf.date + '-01', { month: 'short' }).toUpperCase() : ''
  const caption = c.design === 'Photograph' ? leaf.photos[0]?.caption : ''
  return (
    <div className="ka-back">
      <div className="ka-message">
        {c.message.trim() && <Prose className="ka-words" text={c.message} />}
        <Quote c={c} />
        {c.reflection.trim() && <Prose className="ka-words ka-aside" text={c.reflection} />}
        {caption && <p className="ka-credit" lang={lang(caption)}>{caption}</p>}
      </div>
      <div className="ka-address"><div className="ka-post">{leaf.date && <Postmark day={day || '·'} year={leaf.date.slice(0, 4)} />}<Stamp /></div><div className="ka-lines" aria-hidden="true"><i /><i /><i /><i /></div></div>
    </div>
  )
}

/** Whether the page shows anything from the records. The owner's own words and a decoration do not count. */
const recorded = (c: Composition) => !!c.quote || c.leaves.some((l) => l.items.length || l.figures.length || l.photos.length)
export type Side = { name: string; node: ReactNode }
/** The sheets of one keepsake: one page, or the two sides of a card. */
export function sides(c: Composition, shown: Shown): Side[] {
  if (c.kind === 'Postcard') return [{ name: 'Front', node: <Front c={c} shown={shown} /> }, { name: 'Back', node: <Back c={c} /> }]
  return [{ name: 'Page', node: <>{c.kind === 'Portrait' ? <Portrait c={c} shown={shown} /> : <Comparison c={c} shown={shown} />}{recorded(c) && <footer className="ka-foot">A selection from what was recorded.</footer>}</> }]
}
/** A quiet day is set larger, so that a short page still looks composed. */
const calm = (c: Composition) => c.kind === 'Portrait' && c.leaves[0].items.length <= 4 && c.leaves[0].photos.length < 3 && c.reflection.length + (c.quote?.text.length ?? 0) < 400
export const sheetClass = (c: Composition) => `${calm(c) ? 'ka-calm ' : ''}ka ka-${c.kind === 'Then & Now' ? 'comparison' : c.kind.toLowerCase()} ka-${c.design.toLowerCase()} ka-${c.size.toLowerCase().replace(' ', '-')}` + (c.long ? ' ka-long' : '')
export const sheetSize = (c: Composition) => ({ width: papers[c.size].width + 'mm', minHeight: papers[c.size].height + 'mm' })
