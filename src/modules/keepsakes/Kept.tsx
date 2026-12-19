import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { download } from '../../core/backup'
import { newId } from '../../core/identity'
import type { Keepsake } from '../../core/keepsake-schema'
import type { World } from '../../core/practice-ui'
import { dayLink } from '../calendar/parts'
import { resolveRefs } from '../discover/records'
import { anotherPath, compositionOf, dateText, draftPath, follow, keepsakePath, keepsakeRoot, periodText, verbatim } from './compose'
import { quoteAt, readMaterial, readSource } from './material'
import { photoStates, removeKeepsake, saveDraft, setFavorite } from './repository'
import { firstTicks, review, shareable, type Part } from './share'
import { printSheets, Stage, useShown } from './Stage'

const Missing = () => <><h1>This keepsake is not here</h1><p>It may have been deleted, or it belongs to another workspace.</p><Link to={keepsakeRoot}>Open the cabinet</Link></>
const stamp = (iso: string, zone: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: zone }).format(new Date(iso))

/** What has changed in the records since this was kept. The keepsake itself is never altered. */
async function since(db: World['db'], zone: string, today: string, row: Keepsake) {
  const found: string[] = []
  if (row.kind !== 'Postcard')
    for (const leaf of row.leaves) {
      const now = follow(leaf, await readMaterial(db, zone, leaf.date, today))
      found.push(...now.gone, ...now.changed)
    }
  else if (row.source.id) {
    const now = await readSource(db, zone, row.source)
    if (!now || now.date !== row.leaves[0].date) found.push(now ? 'the date of its record' : 'the record it came from')
  }
  if (row.quote) {
    const now = await quoteAt(db, row.quote, zone)
    if (!now || !verbatim(row.quote.text, now.text)) found.push('the recorded words')
  }
  const states = await photoStates(db, row.leaves.flatMap((l) => l.photos))
  for (const [, s] of states) if (s !== 'ready') found.push('a photograph, now ' + s)
  return [...new Set(found)]
}

export function Kept({ world }: { world: World }) {
  const { db, zone, today } = world, { id = '' } = useParams(), go = useNavigate()
  const note = (useLocation().state as string | null) ?? ''
  const row = useLiveQuery(async () => (await db.rows('keepsakes').get(id)) ?? null, [db, id])
  const shown = useShown(db, row ?? undefined)
  const about = useLiveQuery(async () => {
    const row = await db.rows('keepsakes').get(id)
    if (!row || row.state !== 'Kept') return undefined
    const refs = [...row.leaves.flatMap((l) => l.items.map((i) => ({ table: i.table, id: i.id }))), ...(row.source.table && row.source.id ? [{ table: row.source.table, id: row.source.id }] : [])]
    const all = await db.rows('keepsakes').toArray()
    return { records: await resolveRefs(db, refs), changes: await since(db, zone, today, row), copies: all.filter((r) => r.revises === id), from: all.find((r) => r.id === row.revises) }
  }, [db, id, zone, today])
  const page = useRef<HTMLDivElement>(null)
  const [status, say] = useState(''), [busy, work] = useState(false), [removing, ask] = useState(false)
  if (row === undefined) return <p role="status">Opening keepsake…</p>
  if (!row) return <Missing />
  if (row.state === 'Draft') return <><h1>{row.title}</h1><p>This is still a draft.</p><Link to={draftPath(row.id)}>Continue in the studio</Link></>
  const run = (job: () => Promise<unknown>) => async () => {
    work(true)
    say('')
    try { await job() } catch (error) { say(error instanceof Error ? error.message : 'That did not work.') } finally { work(false) }
  }
  const days = row.leaves.flatMap((l) => (l.date.length === 10 ? [l.date] : []))
  return (
    <div ref={page}>
      <h1>{row.title}</h1>
      <div className="ks-kept">
        <Stage c={row} shown={shown} />
        <aside className="ks-controls">
          {(status || note) && <p className="ks-notice" role="status">{status || note}</p>}
          <section className="ks-panel" aria-label="About this keepsake">
            <p>{row.kind}{row.leaves[0].date && ' · ' + row.leaves.map(periodText).join(' and ')}</p>
            <p>Kept on {stamp(row.kept!, zone)}. It stays as it was that day.</p>
            {about?.from && <p>A revised copy of <Link to={keepsakePath(about.from.id)}>{about.from.title}</Link>.</p>}
            {about?.copies.map((r) => <p key={r.id}>Revised later: <Link to={r.state === 'Draft' ? draftPath(r.id) : keepsakePath(r.id)}>{r.title}</Link>{r.state === 'Draft' && ' (draft)'}.</p>)}
            {!!about?.changes.length && <p className="ks-notice" role="note">Changed in Atlas since then, or no longer available: {about.changes.join('; ')}. This keepsake still holds what was recorded when you kept it.</p>}
          </section>
          <section className="ks-panel" aria-label="What you can do">
            <div className="ks-actions">
              <button type="button" className="ks-primary" disabled={!shown} onClick={() => void printSheets(page.current!)}>Print or save as PDF</button>
              <Link className="ks-button" to={keepsakeRoot + '/share/' + encodeURIComponent(row.id)}>Prepare a copy to share</Link>
              <button type="button" aria-pressed={row.favorite} onClick={run(() => setFavorite(db, row.id, !row.favorite))}>{row.favorite ? '★ Favourite' : '☆ Favourite'}</button>
              <Link className="ks-button" to={anotherPath(row)}>{row.kind === 'Portrait' ? 'Make another of this day' : 'Make another like this'}</Link>
              <button type="button" disabled={busy} onClick={run(async () => { const made = await saveDraft(db, compositionOf(row), { id: newId() }, row.id); go(draftPath(made.id)) })}>Make a revised copy</button>
            </div>
            <p>Printing here includes everything on the page. Keep that print for yourself.</p>
          </section>
          <section className="ks-panel" aria-label="Where it came from">
            <h2>Where it came from</h2>
            <ul className="ks-links">
              {days.map((d) => <li key={d}><Link to={dayLink(d)}>{dateText(d)} in the Day Machine</Link></li>)}
              {[...new Map(about?.records.map((r) => [r.ref.table + r.ref.id, r])).values()].map((r) => <li key={r.ref.table + r.ref.id}>{r.href && r.status !== 'unavailable' ? <Link to={r.href}>{r.title}</Link> : r.status === 'unavailable' ? 'A record that is no longer there' : 'A personal record'}</li>)}
            </ul>
          </section>
          {removing ? (
            <div className="ks-notice" role="alertdialog" aria-label="Delete this keepsake">
              <p>Delete this keepsake? The records and photographs it was made from stay. This cannot be undone.</p>
              <div className="ks-actions">
                <button type="button" disabled={busy} onClick={run(async () => { await removeKeepsake(db, row); go(keepsakeRoot, { replace: true }) })}>Delete keepsake</button>
                <button type="button" onClick={() => ask(false)}>Do not delete</button>
              </div>
            </div>
          ) : <button type="button" onClick={() => ask(true)}>Delete…</button>}
        </aside>
      </div>
    </div>
  )
}

const groups: Part['group'][] = ['Words', 'Records', 'Figures', 'Photographs']
export function Share({ world: { db, zone } }: { world: World }) {
  const { id = '' } = useParams()
  // Read again whenever anything it depends on changes, so a copy never relies on an older decision.
  const read = useLiveQuery(async () => {
    const row = await db.rows('keepsakes').get(id)
    return row?.state === 'Kept' ? { row, parts: await review(db, row, zone) } : null
  }, [db, id, zone])
  const [own, choose] = useState<ReadonlySet<string>>(), [status, say] = useState(''), [busy, work] = useState(false)
  const ticks = own ?? firstTicks(read?.parts ?? [])
  const copy = read ? shareable(read.row, read.parts, ticks) : undefined
  const shown = useShown(db, copy)
  const page = useRef<HTMLDivElement>(null)
  if (read === undefined) return <p role="status">Checking what may be shared…</p>
  if (!read || !copy) return <Missing />
  const { parts } = read
  const save = async (side: HTMLElement) => {
    work(true)
    say('Making the image…')
    try {
      const { sheetImage } = await import('./image')
      const name = side.dataset.side!
      download(await sheetImage(side, copy.size === 'Page' ? 2 : 3), 'atlas-keepsake' + (name === 'Page' ? '' : '-' + name.toLowerCase()) + '.png')
      say('Image saved.')
    } catch { say('This browser could not draw the image. Use Print or save as PDF instead.') } finally { work(false) }
  }
  const sides = copy.kind === 'Postcard' ? ['Front', 'Back'] : ['Page']
  return (
    <div ref={page}>
      <h1>A copy to share</h1>
      <p>This is exactly what leaves Atlas. It is checked again each time, and your choices here are not stored. Nothing is sent: you decide what to do with the file.</p>
      <div className="ks-kept">
        <Stage c={copy} shown={shown} />
        <aside className="ks-controls">
          {groups.map((g) => {
            const list = parts.filter((p) => p.group === g)
            return !!list.length && (
              <section key={g} className="ks-panel" aria-label={g}>
                <h2>{g}</h2>
                <ul className="ks-picks">
                  {list.map((p) => (
                    <li key={p.id}><label><input type="checkbox" checked={p.state !== 'withheld' && ticks.has(p.id)} disabled={p.state === 'withheld'} onChange={() => { const next = new Set(ticks); if (!next.delete(p.id)) next.add(p.id); choose(next); say('') }} /><span>{p.label}{p.why && <small>{p.state === 'withheld' ? 'Not shared. ' : ''}{p.why}</small>}</span></label></li>
                  ))}
                </ul>
              </section>
            )
          })}
          <p>Atlas checks records. It cannot judge what you wrote yourself or what a photograph shows, so look at the page before you share it.</p>
          <div className="ks-actions">
            <button type="button" className="ks-primary" disabled={!shown || busy} onClick={() => void printSheets(page.current!)}>Print or save as PDF</button>
            {sides.map((s) => <button key={s} type="button" disabled={!shown || busy} onClick={() => void save(page.current!.querySelector<HTMLElement>(`.ka[data-side="${s}"]`)!)}>{s === 'Page' ? 'Save as image' : 'Save ' + s.toLowerCase() + ' as image'}</button>)}
            <Link to={keepsakePath(id)}>Back to the keepsake</Link>
          </div>
          <p role="status">{status}</p>
        </aside>
      </div>
    </div>
  )
}
