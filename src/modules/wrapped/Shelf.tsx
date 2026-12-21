import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { WinterDB } from '../../core/database'
import { clothOf } from './cloth'
import { bookPath, draftPath } from './paths'
import { shelf, type Spine } from './repository'
import { contrast, readable, tonesOf } from './style'
import { lang } from './words'
import './shelf.css'

/**
 * Kept yearbooks as cloth-bound spines. A spine says its period and nothing about what is inside. Loaded by the
 * Keepsake Cabinet and by the threshold of Life Wrapped, and by nothing else.
 */
function Book({ s }: { s: Spine }) {
  const t = tonesOf(s.style, 'Dusk'), cloth = clothOf(t, s.seed), gold = readable(t.lamp, [cloth], 4.5), days = s.span.days
  const tall = days > 300 ? 226 : days > 80 ? 198 : 172, wide = days > 300 ? 46 : 36, long = [...s.title].length > 26
  return (
    <li>
      <Link to={bookPath(s.id)} className="wr-spine" title={s.title} style={{ height: tall, width: long ? wide + 14 : wide, background: cloth, color: contrast('#fff6e0', cloth) > 4.5 ? gold : '#fff6e0' }}>
        <span lang={lang(s.title)}>{s.title}</span>{s.favorite && <i role="img" aria-label="Favourite">★</i>}
      </Link>
    </li>
  )
}
const Row = ({ name, list }: { name: string; list: readonly Spine[] }) => (list.length ? <section aria-label={name}><h3>{name}</h3><ul className="wr-spines">{list.map((s) => <Book key={s.id} s={s} />)}</ul></section> : null)
export default function Shelf({ db, drafts = true, empty }: { db: WinterDB; drafts?: boolean; empty?: string }) {
  const found = useLiveQuery(() => shelf(db), [db])
  if (!found) return null
  const years = found.kept.filter((s) => s.span.days > 300), rest = found.kept.filter((s) => s.span.days <= 300)
  if (!found.kept.length && !(drafts && found.drafts.length)) return empty ? <p>{empty}</p> : null
  return (
    <div className="wr-shelf">
      {!!found.kept.length && <h2>Yearbooks</h2>}
      <Row name="Years and longer" list={years} /><Row name="Months and shorter times" list={rest} />
      {drafts && !!found.drafts.length && <section aria-label="Unfinished yearbooks"><h3>Unfinished</h3><ul className="wr-unfinished">{found.drafts.map((s) => <li key={s.id}><Link to={draftPath(s.id)} lang={lang(s.title)}>{s.title}</Link>{s.revises && <small> a revised copy</small>}</li>)}</ul></section>}
    </div>
  )
}
