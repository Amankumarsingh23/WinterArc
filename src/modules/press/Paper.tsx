import { Fragment, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import '@fontsource/fraunces/latin-600.css'
import '@fontsource/fraunces/latin-400-italic.css'
import type { World } from '../../core/practice-ui'
import { localDay } from '../../core/date-label'
import { discardedWhenExcluded } from '../../core/press-schema'
import { evidenceHref } from './evidence-links'
import { deskKeys, overviewKeys, sectionFor } from './desks'
import { designs, essayRows, longFront, resolve, textColumns } from './layouts'
import { Framed, cropOf, printedRatio, usePlates } from './photos'
import { figuresOf, homeOf, photosUsed, printedNature, type Piece } from './pieces'
import { departmentTitle, editionLabel, longDate, periodText, plainDate, type Department } from './purposes'
import { departmentTitles, sourceHref, type Edition, type Metric, type Report, type Source } from './reporting'
import { comparisonHeading, publishableSources, reportFor, visibleFigures } from './repository'
import './paper.css'

/**
 * The Aman Times, layout version 2. One deterministic page from one edition: the same edition always prints
 * the same way. Everything the owner or an outside assistant wrote is rendered as text.
 */
type Props = Pick<World, 'db'> & { row: Edition; share: boolean; print?: boolean; paper?: string }

const devanagari = /[\u0900-\u097f]/
const hindi = (text: string) => (text.match(/[\u0900-\u097f]/g)?.length ?? 0) > (text.match(/[A-Za-z]/g)?.length ?? 0)
/** Plain paragraphs. A line that is mostly Devanagari is marked as Hindi, for its line height and for screen readers. */
export function Prose({ text, drop = false }: { text: string; drop?: boolean }) {
  return text.split(/\r?\n[ \t]*\r?\n+/).filter((p) => p.trim()).map((p, i) => (
    <p key={i} lang={hindi(p) ? 'hi' : undefined} className={'tat-prose' + (drop && i === 0 && /^[A-Za-zÀ-ɏ]/.test(p.trim()) && p.length > 180 ? ' tat-drop' : '') + (devanagari.test(p) ? ' tat-hindi' : '') + (p.length < 340 ? ' tat-short' : '')}>{p.trim()}</p>
  ))
}
const Line = ({ as: Tag = 'span', text, className }: { as?: 'h1' | 'h2' | 'h3' | 'p' | 'span'; text: string; className?: string }) => (
  <Tag className={className} lang={hindi(text) ? 'hi' : undefined}>{text}</Tag>
)
const count = (value: number | null) => (value === null ? 'Unrecorded' : new Intl.NumberFormat('en-IN').format(value))

/** One mark for each thing counted, so a small number can be seen as well as read. Larger numbers stay numerals. */
function Marks({ metric }: { metric: Metric }) {
  const n = metric.value
  if (n === null || n < 1 || n > 60 || !Number.isInteger(n) || /time|minutes/.test(metric.key)) return null
  const spine = metric.key === 'books', w = spine ? 7 : 8, per = 20
  return (
    <svg className="tat-marks" viewBox={'0 0 ' + per * w + ' ' + Math.ceil(n / per) * 14} style={{ maxWidth: Math.min(n, per) < 8 ? '60%' : undefined }} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const x = (i % per) * w, y = Math.floor(i / per) * 14
        return spine ? <rect key={i} x={x + 0.5} y={y + 1} width="5" height="11" /> : <circle key={i} cx={x + 3.5} cy={y + 7} r="2.6" />
      })}
    </svg>
  )
}
function Figures({ list, marks = false }: { list: Metric[]; marks?: boolean }) {
  return (
    <dl className="tat-figures">
      {list.map((m) => (
        <div key={m.key}>
          <dt>{m.label}</dt>
          <dd className={m.value === null ? 'tat-none' : undefined}>{count(m.value)}</dd>
          {marks && <Marks metric={m} />}
        </div>
      ))}
    </dl>
  )
}
/** Book and film artwork, when the owner's catalogue has some. Nothing stands in for a missing cover. */
function Artwork({ db, source }: { db: World['db']; source: Source }) {
  const table = source.kind === 'book' ? 'books' : 'media'
  const image = useLiveQuery(async () => (await db.rows(table).get(source.id))?.image, [db, table, source.id])
  return image && /^data:image\/(png|jpeg|webp|gif);base64,/.test(image) ? <img className="tat-cover" src={image} alt="" /> : null
}
/** What a piece rests on, for reading on this device. It is never printed and never in a shareable view. */
function Behind({ evidence }: { evidence?: Piece['evidence'] }) {
  if (!evidence?.length) return null
  return (
    <details className="press-no-print tat-behind">
      <summary>Records behind this piece ({evidence.length})</summary>
      <ul>{evidence.map((e, i) => { const href = evidenceHref(e); return <li key={i}>{href ? <Link to={href}>{e.label}</Link> : e.label}</li> })}</ul>
      <p>A reference shows where a statement comes from. It does not prove that the interpretation is right.</p>
    </details>
  )
}

/** Writing in as many columns as its length can fill. */
const Body = ({ text, most, drop }: { text: string; most: number; drop?: boolean }) => {
  const n = textColumns(text, most)
  return <div className={'tat-body' + (n > 1 ? ' tat-cols' : '')} style={{ '--cols': n } as CSSProperties}><Prose text={text} drop={drop} /></div>
}
type Desk = { key: Department; body: ReactNode; /** Short enough to keep on one printed page. */ together?: boolean }
export default function Paper({ db, row, share, print = false, paper = 'A4' }: Props) {
  const layout = resolve(row.layout!)
  const reports = reportFor(row).filter((r) => !discardedWhenExcluded.includes(r.id) || row.sections.includes(r.id))
  const reportBy = new Map(reports.map((r) => [r.id, r]))
  const sources = new Map([...reports.flatMap((r) => r.sources), ...row.excerpts].map((s) => [s.key, s]))
  const figures = figuresOf(row)
  const written = row.articles.filter((a) => !share || !a.sensitive)
  const plates = usePlates(db, share ? [] : photosUsed(row))
  const hero = !share && layout.hero !== 'None' ? row.cover : undefined
  const placed = new Set([...(hero ? [hero] : []), ...written.flatMap((p) => p.photos ?? [])])
  const loose = share ? [] : row.photoOrder.filter((id) => !placed.has(id))
  const shown = (m: Metric) => (!(row.omitZero ?? true) || m.value !== 0) && !row.hiddenFigures.includes(m.key)
  const lead = visibleFigures(row, reports.filter((r) => row.sections.includes(r.id))).filter((m) => overviewKeys.has(m.key) && shown(m))
  const story = share ? '' : row.coverStory
  const long = longFront(story)
  const placeHero = layout.hero === 'Beside' && long ? 'Above' : layout.hero
  const sheet = layout.style === 'broadsheet'
  // The front page of a broadsheet carries the short items and a handful of figures, so a quiet week fills one page.
  const briefs = sheet ? written.filter((p) => p.kind === 'brief').slice(0, 4) : []
  const counted = row.sections.includes('numbers') && (sheet || layout.style === 'journal') ? lead.slice(0, sheet ? 8 : 4) : []
  const numbersDone = counted.length === lead.length
  const caption = (id: string) => row.captions['photo:' + id]?.trim() || ''
  const alt = (id: string) => caption(id) || sources.get('photo:' + id)?.title || 'Photograph'

  const photo = (id: string, className = '', small = false) => {
    const source = sources.get('photo:' + id), late = source?.date && row.reportedThrough && source.date > row.reportedThrough
    return (
      <figure key={id} className={'tat-photo ' + className} data-photo={id} style={{ '--ratio': printedRatio(cropOf(row, id), plates?.get(id)) } as CSSProperties}>
        <Framed plate={plates?.get(id)} crop={cropOf(row, id)} alt={alt(id)} small={small} />
        {(caption(id) || late) && <figcaption lang={hindi(caption(id)) ? 'hi' : undefined}>{caption(id)}{late ? ' (taken after the days this edition reports)' : ''}</figcaption>}
      </figure>
    )
  }
  const essay = (ids: string[], contact = false) => contact || ids.length > 12
    ? <div className="tat-contact">{ids.map((id) => photo(id, '', true))}</div>
    : <div className="tat-essay">{essayRows(ids.map((id) => printedRatio(cropOf(row, id), plates?.get(id)))).map((r) => <div className="tat-row" key={ids[r[0]]}>{r.map((i) => photo(ids[i]))}</div>)}</div>

  const piece = (p: Piece, level: 2 | 3 = 3): ReactNode => {
    const kind = p.kind ?? 'letter', H = ('h' + level) as 'h3', nature = printedNature(p), body = p.body.trim()
    if (kind === 'quote')
      return <figure key={p.id} className="tat-quote"><blockquote lang={hindi(body) ? 'hi' : undefined}>{body.replace(/^[“"]|[”"]$/g, '')}</blockquote>{p.attribution && <figcaption>{p.attribution}</figcaption>}</figure>
    const list = kind === 'figures' ? (p.figures ?? []).flatMap((k) => (figures.has(k) ? [figures.get(k)!] : [])) : []
    if (kind === 'figures' && !list.length) return null
    const entries = (p.entries ?? []).filter((e) => e.label.trim() || e.text.trim())
    const pictures = share ? [] : (p.photos ?? [])
    const origin = kind === 'spotlight' ? p.evidence?.map((e) => e.source && sources.get(e.source)).find((s) => s && ['book', 'film', 'video'].includes(s.kind)) : undefined
    return (
      <article key={p.id} className={'tat-piece tat-k-' + kind + (body.length > 900 || pictures.length > 1 ? ' tat-wide' : '')}>
        <header>
          {(nature || kind === 'milestone' || kind === 'letter') && <p className="tat-kicker">{[kind === 'milestone' ? 'Milestone' : kind === 'letter' && p.kind ? 'From the editor' : '', nature].filter(Boolean).join(' · ')}</p>}
          <Line as={H} text={p.title} />
          {p.deck && <Line as="p" className="tat-deck" text={p.deck} />}
          {p.byline && <p className="tat-byline">{p.byline}</p>}
        </header>
        {!share && origin && <Artwork db={db} source={origin} />}
        {pictures.length > 0 && kind !== 'article' && kind !== 'essay' && photo(pictures[0], 'tat-feature' + (body && printedRatio(cropOf(row, pictures[0]), plates?.get(pictures[0])) < 1 ? ' tat-upright' : ''))}
        {body && <Body text={body} most={kind === 'photo' || kind === 'brief' ? 1 : layout.columns} drop={layout.style === 'literary' && kind !== 'brief'} />}
        {pictures.length > 0 && kind === 'essay' && essay(pictures, p.arrangement === 'Contact sheet')}
        {pictures.length > 0 && (kind === 'article' ? essay(pictures) : kind !== 'essay' && pictures.length > 1 && essay(pictures.slice(1)))}
        {entries.length > 0 && <dl className={kind === 'timeline' ? 'tat-timeline' : 'tat-facts'}>{entries.map((e, i) => <div key={i}><dt>{e.label}</dt><dd lang={hindi(e.text) ? 'hi' : undefined}>{e.text}</dd></div>)}</dl>}
        {list.length > 0 && <Figures list={list} marks={row.charts} />}
        {!share && <Behind evidence={p.evidence} />}
      </article>
    )
  }

  const records = (report: Report) => {
    const spot = new Set(written.flatMap((p) => (p.kind === 'spotlight' ? (p.evidence ?? []).flatMap((e) => e.source ?? []) : [])))
    const list = publishableSources(row, report, share).filter((s) => s.kind !== 'photo' && s.kind !== 'collection' && !spot.has(s.key) && s.kind !== 'openedLetter')
    return list.length ? (
      <ul className="tat-records">
        {list.map((s) => {
          const href = sourceHref(s), name = share ? s.title : row.captions[s.key] || s.title
          return (
            <li key={s.key}>
              {!share && ['book', 'film', 'video'].includes(s.kind) && <Artwork db={db} source={s} />}
              <div><strong>{href && !print ? <Link to={href}>{name}</Link> : name}</strong>{(s.detail || s.date) && <span>{[s.detail, s.date && plainDate(s.date)].filter(Boolean).join(' · ')}</span>}</div>
            </li>
          )
        })}
      </ul>
    ) : null
  }
  const passages = (id: Department) => (share ? [] : row.excerpts.filter((s) => s.kind !== 'photo' && row.selections.includes(s.key) && sectionFor[s.kind] === id))

  const desk = (id: Department): Desk | null => {
    const report = reportBy.get(id), recorded = report?.status === 'recorded'
    const own = written.filter((p) => homeOf(p, row.sections) === id && !briefs.includes(p))
    const wide = own.filter((p) => ['article', 'essay', 'photo', 'letter', 'reflection', 'timeline', 'figures', undefined].includes(p.kind)), narrow = own.filter((p) => !wide.includes(p))
    const quotes = passages(id)
    if (id === 'back') {
      if (share || !row.back.trim()) return null
      const title = row.backTitle?.trim(), deck = row.backDeck?.trim(), text = <><Body text={row.back} most={1} /><Behind evidence={row.credits?.back?.evidence} /></>
      return { key: id, body: title || deck ? <article className="tat-piece"><header>{title && <Line as="h3" text={title} />}{deck && <Line as="p" className="tat-deck" text={deck} />}</header>{text}</article> : text }
    }
    const edited = !share && report ? row.edits[id]?.trim() : ''
    // Photographs speak for themselves. Their count is printed only when the page shows none.
    const shows = id === 'photographs' && (loose.length > 0 || own.some((p) => !share && p.photos?.length))
    const prose = edited || (recorded && id !== 'editorial' && !shows ? report.prose : '')
    const metrics = recorded && !shows ? report.metrics.filter(shown) : []
    const main = metrics.filter((m) => deskKeys[id]?.includes(m.key) && !lead.some((l) => l.key === m.key))
    const more = layout.style === 'collector' || row.format === 'Collector' ? metrics.filter((m) => !main.includes(m) && !lead.some((l) => l.key === m.key)) : []
    const list = recorded ? records(report) : null
    const gallery = id === 'photographs' ? loose : []
    const overview = id === 'numbers' && !numbersDone ? lead.slice(counted.length) : []
    const compared = id === 'historical' && recorded ? report.metrics.filter(shown) : []
    if (!own.length && !quotes.length && !edited && !gallery.length && !overview.length && !compared.length && (id === 'historical' || id === 'numbers' || !recorded || (id === 'editorial' && !list) || (id === 'photographs' && !!placed.size))) return null
    const aside = !!(prose || main.length || more.length || list || quotes.length || narrow.length)
    // With nothing but “Unspecified” the note says nothing.
    const note = id === 'coding' ? (report?.note && !/^Unspecified \d+$/.test(report.note) ? 'By difficulty: ' + report.note : '') : id === 'people' || id === 'practical' || id === 'career' || shows ? '' : report?.note
    return { key: id, together: !wide.length && !gallery.length && quotes.length < 2 && (prose?.length ?? 0) < 900 && (id === 'historical' || (report?.sources.length ?? 0) <= 6), body: (
      <>
        {wide.map((p) => piece(p))}
        {overview.length > 0 && <Figures list={overview} marks={row.charts} />}
        {gallery.length > 0 && essay(gallery)}
        {compared.length > 0 && <Compared now={figures} then={compared} note={report!.prose} />}
        {aside && id !== 'historical' && (
          <div className="tat-notes">
            {narrow.map((p) => piece(p))}
            {quotes.map((s) => <figure key={s.key} className="tat-passage"><blockquote><Prose text={s.detail || s.title} /></blockquote><figcaption>{[s.detail && s.title, s.date && plainDate(s.date)].filter(Boolean).join(' · ')}</figcaption></figure>)}
            {prose && <div className={edited ? 'tat-body' : 'tat-recorded'}><Prose text={prose} /></div>}
            {main.length + more.length > 0 && <Figures list={[...main, ...more]} />}
            {list}
            {recorded && note && <p className="tat-small">{note}</p>}
          </div>
        )}
      </>
    ) }
  }
  const desks = row.sections.flatMap((id) => desk(id) ?? [])
  const titleOf = (id: Department) => (id === 'historical' ? comparisonHeading(row.period, row.comparison) : departmentTitle(id, row.period, departmentTitles[id]))
  const external = row.articles.filter((a) => a.origin).length + (row.credits?.front?.origin ? 1 : 0) + (row.credits?.back?.origin ? 1 : 0)
  const published = row.published ? longDate(localDay(row.zone, new Date(row.published))) : 'Unpublished draft'
  const down = reports.filter((r) => r.status === 'unavailable' && row.sections.includes(r.id))
  const early = row.reportedThrough && row.reportedThrough < row.period.to ? (row.reportedThrough < row.period.from ? 'These days have not begun.' : 'Reported through ' + plainDate(row.reportedThrough) + '.') : ''
  const frontNature = printedNature(row.credits?.front ?? {})

  const masthead = (
    <header className="tat-masthead">
      <p className="tat-line"><span>{row.number}</span><span>{editionLabel(row)}</span><span>{published}</span></p>
      <div className="tat-name">The Aman Times</div>
      <p className="tat-period"><span>{periodText(row.period)}</span>{early && <span>{early}</span>}{row.corrected && <span>Corrected, revision {row.revision}</span>}</p>
    </header>
  )
  const heading = (
    <>
      {frontNature && <p className="tat-kicker">{frontNature}</p>}
      <Line as="h1" text={row.headline} />
      {row.subtitle && <Line as="p" className="tat-deck" text={row.subtitle} />}
      {row.byline && !share && <p className="tat-byline">{row.byline}</p>}
    </>
  )
  const plate = hero && placeHero !== 'None' ? photo(hero, 'tat-hero') : null
  const side = briefs.length + counted.length > 0 && (
    <aside className="tat-side" aria-label="In brief">
      {briefs.length > 0 && <><p className="tat-kicker">In brief</p>{briefs.map((p) => piece(p))}</>}
      {counted.length > 0 && <><p className="tat-kicker">Counted</p><Figures list={counted} marks={sheet && row.charts && counted.length < 5} /></>}
    </aside>
  )
  const body = story && <Body text={story} most={side && sheet && !long ? 2 : layout.columns} drop />
  const credits = (
    <>
      {external > 0 && <p>{external === 1 ? 'One piece was' : external + ' pieces were'} drafted with an outside writing assistant and reviewed by the editor.</p>}
      {down.length > 0 && <p>Could not be read when this edition was prepared: {down.map((r) => titleOf(r.id)).join(', ')}.</p>}
    </>
  )
  const collector = layout.style === 'collector'
  return (
    <article
      className={['press-newspaper tat', 'tat-' + layout.style, 'tat-d-' + layout.density.toLowerCase(), 'tat-p-' + layout.photos.toLowerCase(), long ? 'tat-long' : ''].join(' ')}
      style={{ '--columns': layout.columns } as CSSProperties}
      data-paper={paper}
      data-ready={plates ? 'true' : undefined}
      aria-label={'The Aman Times, ' + row.number}
    >
      {collector ? (
        <>
          <section className="tat-jacket" aria-label="Cover">
            {masthead}
            {plate}
            <div className="tat-jacket-title">{heading}</div>
            {desks.length > 1 && <ol className="tat-index">{desks.map((d) => <li key={d.key}>{titleOf(d.key)}</li>)}</ol>}
          </section>
          {body && <section className="tat-front" aria-label="Front page">{body}<Behind evidence={row.credits?.front?.evidence} /></section>}
        </>
      ) : (
        <>
          {masthead}
          <section className={'tat-front tat-hero-' + (plate ? placeHero.toLowerCase() : 'none') + (side ? ' tat-has-side' : '')} aria-label="Front page">
            {placeHero === 'Plate' && plate}
            <div className="tat-lead">
              {heading}
              {placeHero === 'Above' && plate}
              {placeHero === 'Beside' ? <div className="tat-beside">{plate}{body}</div> : body}
              {!share && <Behind evidence={row.credits?.front?.evidence} />}
            </div>
            {side}
          </section>
        </>
      )}
      {!print && desks.length > 2 && (
        <nav className="press-contents press-no-print" aria-label="Issue contents">
          {desks.map((d) => (
            <a key={d.key} href={'#press-section-' + d.key} onClick={(event) => {
              event.preventDefault()
              const node = document.getElementById('press-section-' + d.key)
              node?.scrollIntoView()
              node?.focus()
            }}>{titleOf(d.key)}</a>
          ))}
        </nav>
      )}
      {desks.map((d) => (
        <section key={d.key} id={'press-section-' + d.key} tabIndex={-1} className={'tat-desk tat-desk-' + d.key + (layout.breaks.includes(d.key) ? ' tat-break' : '') + (d.together ? ' tat-together' : '')}>
          <h2>{titleOf(d.key)}</h2>
          <div className="tat-desk-body">{d.body}</div>
        </section>
      ))}
      <footer className="tat-colophon">
        {collector ? (
          <>
            <h2>Colophon</h2>
            <p>{editionLabel(row)}, number {row.number}. It covers {periodText(row.period)}. {early}</p>
            <p>{row.published ? 'Published on ' + published + '.' : 'Not yet published.'}{row.corrected ? ' Corrected on ' + longDate(localDay(row.zone, new Date(row.corrected))) + ', revision ' + row.revision + '.' : ''}</p>
            <p>Figures were counted from the records kept in Atlas when this edition was prepared. They do not change when a record does. What was never recorded is not here.</p>
            {placed.size + loose.length > 0 && <p>{placed.size + loose.length === 1 ? 'One photograph' : placed.size + loose.length + ' photographs'}, printed from the resized copies Atlas keeps.</p>}
            {credits}
            <p>Set in Fraunces and DM Sans. {designs[layout.style].label}.</p>
          </>
        ) : (
          <>{credits}<p>The Atlas Press · {row.number}</p></>
        )}
      </footer>
    </article>
  )
}

/** The same figure in two periods. A pair is drawn only when both are known. */
function Compared({ now, then, note }: { now: ReadonlyMap<string, Metric>; then: Metric[]; note: string }) {
  return (
    <>
      <table className="tat-compared">
        <thead><tr><th scope="col">Figure</th><th scope="col">Then</th><th scope="col">Now</th></tr></thead>
        <tbody>
          {then.map((t) => {
            const n = now.get(t.key.replace(/^comparison-/, ''))
            const pair = n && typeof n.value === 'number' && typeof t.value === 'number' ? ([['then', t.value], ['now', n.value]] as const) : undefined
            const top = pair ? Math.max(pair[0][1], pair[1][1]) : 0
            return (
              <Fragment key={t.key}>
                <tr>
                  <th scope="row">{t.label.replace(/ in comparison period$/, '')}{pair && top > 0 && <svg viewBox="0 0 100 7" preserveAspectRatio="none" aria-hidden="true">{pair.map(([k, v], i) => <rect key={k} className={'tat-' + k} y={i * 4} height="2.6" width={v ? Math.max(0.6, (v / top) * 100) : 0} />)}</svg>}</th>
                  <td>{count(t.value)}</td><td>{n ? count(n.value) : 'Not in this edition'}</td>
                </tr>
              </Fragment>
            )
          })}
        </tbody>
      </table>
      <p className="tat-small">Then: {note}</p>
    </>
  )
}
