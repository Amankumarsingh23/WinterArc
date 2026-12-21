import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { WinterDB } from '../../core/database'
import type { World } from '../../core/practice-ui'
import { fullDate } from '../calendar/dates'
import { comparePackets, namedPeriods, previous, yearEarlier } from '../evidence/compare'
import { change } from '../evidence/export'
import type { Change } from '../evidence/compare'
import { Behind } from '../evidence/Report'
import type { Authorization } from '../evidence/scopes'
import { blankChoices } from './content'
import { amountWords } from './figures'
import type { ChapterId } from './line'
import { NoPeriod, Stopping, useLive } from './live'
import { readEvidence, type Retrospective } from './model'
import { periodPath, wrappedRoot } from './paths'
import { sheet } from './pages'
import { readPeriod, type Span } from './period'
import { draftOf } from './repository'
import { styleOf, type Style } from './style'
import { Room, useHung } from './Wall'
import { present, shortNames, titleOf, widthOf } from './walls'
import { dayText, lang } from './words'

/**
 * The Almanac: the same retrospective in exact words. Figures, what each one means, the records behind it, what is
 * missing, and two periods side by side. It calculates nothing that the Journey and the Yearbook do not use.
 */
const local: Authorization = { scope: 'local' }, sensitive: Authorization = { scope: 'local-sensitive', grants: ['MoneyOS'] }

export function Almanac({ world }: { world: World }) {
  const { kind = '', key = '' } = useParams(), [params] = useSearchParams(), born = params.get('born') ?? '', live = useLive(world, kind, key, born)
  if (live.state === 'reading') return <Stopping live={live} />
  if (live.state === 'none') return <NoPeriod kind={kind} />
  const { r, draft } = live, worlds = [...new Set(r.figures.filter((f) => f.state !== 'none').map((f) => f.world))], silent = r.missing.filter((m) => m.reason === 'none').map((m) => m.world), open = r.missing.filter((m) => m.reason !== 'none')
  return (
    <main className="wr-almanac">
      <Top span={r.span} title={draft?.title} born={born} here="almanac" />
      <p className="wr-almanac-lead">{r.span.state === 'future' ? 'This period has not begun, so there is nothing to count.' : `${r.days.length.toLocaleString('en-IN')} of ${r.span.days.toLocaleString('en-IN')} days have something recorded on them.`}{r.span.state === 'unfinished' && r.span.through && ` It is not over: everything here is counted up to ${dayText(r.span.through)}.`}{!!worlds.length && ' Choose a figure to see what it means and the records behind it.'}</p>
      {worlds.map((w) => (
        <section key={w} aria-label={w}>
          <h2>{w}</h2>
          <ul className="wr-figures">{r.figures.filter((f) => f.world === w && f.state !== 'none').map((f) => <Figure key={f.metric + (f.currency ?? '')} db={world.db} zone={world.zone} r={r} f={f} />)}</ul>
        </section>
      ))}
      {!!(silent.length || open.length) && (
        <section aria-label="What is missing">
          <h2>What is missing</h2>
          {!!silent.length && <p>Nothing was recorded in {[...new Set(silent)].join(', ')}. That is not evidence that nothing happened.</p>}
          <ul>{open.map((m) => <li key={m.world + m.about}><strong>{m.about}</strong> ({m.world}). {m.note}</li>)}</ul>
        </section>
      )}
      <section aria-label="How it was counted"><h2>How it was counted</h2><ul>{r.limitations.map((l) => <li key={l}>{l}</li>)}<li>The chapters of the Journey and the pages of a Yearbook take their numbers from this list.</li></ul></section>
    </main>
  )
}
function Top({ span, title, born, here }: { span: Span; title?: string; born: string; here: 'almanac' | 'compare' }) {
  const { kind, key, dates } = span, name = title ?? span.title
  return (
    <header>
      <p><Link to={wrappedRoot}>Life Wrapped</Link></p>
      <h1 lang={lang(name)}>{name}</h1>
      {name !== dates && <p>{dates}</p>}
      <nav className="wr-paths" aria-label="Other ways to see this period"><Link to={periodPath('', kind, key, born)}>Walk through it</Link>{here === 'almanac' ? <Link to={periodPath('compare', kind, key, born)}>Set it beside another</Link> : <Link to={periodPath('almanac', kind, key, born)}>Its figures</Link>}<Link to={periodPath('studio', kind, key, born)}>Make a book of it</Link></nav>
      <svg className="wr-rule" viewBox="0 0 900 22" preserveAspectRatio="none" aria-hidden="true"><path d="M0 12C180 12 240 20 420 11S720 3 900 12" /></svg>
    </header>
  )
}
function Figure({ db, zone, r, f }: { db: WinterDB; zone: string; r: Retrospective; f: Retrospective['figures'][number] }) {
  const [open, show] = useState(false), about = r.definitions.find((d) => d.metric === f.metric), short = f.coverage && f.coverage.measured < f.coverage.of, unknown = f.state === 'unmeasured'
  const range = useMemo(() => ({ from: r.span.from, to: r.span.through ?? r.span.to }), [r.span.from, r.span.to, r.span.through])
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => show(!open)}><span>{f.name}{f.currency && ` (${f.currency})`}</span><i aria-hidden="true" /><b>{unknown ? 'not measured' : amountWords(f)}</b></button>
      {short && <small>{unknown ? `None of ${f.coverage!.of} records has this measurement, so it is unknown and not zero` : `Known for ${f.coverage!.measured} of ${f.coverage!.of}`}</small>}
      {open && <div className="wr-behind">{about && <p>Date used: {about.dated.replace(/[.]?$/, '.')} {about.missing}</p>}<Behind db={db} id={f.metric.slice(0, f.metric.lastIndexOf('@'))} range={range} zone={zone} auth={f.world === 'MoneyOS' ? sensitive : local} unit={f.unit} currency={f.currency} /></div>}
    </li>
  )
}

/* Two periods side by side. */
const month = (key: string, by: number) => new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1 + by, 1)).toISOString().slice(0, 7)
const customOf = (p: { from: string; to: string }) => 'custom/' + p.from + '..' + p.to
/** The neighbours a period can be set beside, as addresses. */
function neighbours(span: Span): { id: string; name: string }[] {
  const { kind, key } = span, all = { from: span.from, to: span.to }
  if (kind === 'year') return [{ id: 'year/' + (Number(key) - 1), name: 'The year before' }]
  if (kind === 'month') return [{ id: 'month/' + month(key, -1), name: 'The month before' }, { id: 'month/' + month(key, -12), name: 'The same month a year earlier' }]
  if (kind === 'quarter') { const [y, q] = key.split('-').map(Number); return [{ id: 'quarter/' + (q === 1 ? y - 1 + '-4' : y + '-' + (q - 1)), name: 'The quarter before' }, { id: 'quarter/' + (y - 1) + '-' + q, name: 'The same quarter a year earlier' }] }
  if (kind === 'birthday') return [{ id: 'birthday/' + (Number(key) - 1), name: 'The birthday year before' }]
  if (kind === 'lifetime') return []
  return [{ id: customOf(previous(all)), name: 'The same length just before' }, { id: customOf(yearEarlier(all)), name: 'The same dates a year earlier' }]
}
/** The difference in the same unit as the two figures beside it. */
const apart = (c: Change) => {
  const [, ...rest] = change(c)
  if (c.difference !== undefined && c.unit === 'minutes') rest[0] = c.difference ? (c.difference > 0 ? '+' : '−') + amountWords({ value: Math.abs(c.difference), state: 'recorded', unit: 'minutes' } as Retrospective['figures'][number]) : '0'
  if (c.rate && c.unit === 'minutes') rest[rest.length - 1] += ', in minutes'
  return rest.map((x) => x.replace(/^-/, '−')).join(', ') || '–'
}
const pictures: ChapterId[] = ['opening', 'mind', 'culture', 'made', 'world', 'moments', 'motion']
export function Compare({ world }: { world: World }) {
  const { kind = '', key = '' } = useParams(), [params, set] = useSearchParams(), go = useNavigate(), { db, zone, today } = world, born = params.get('born') ?? '', asked = params.get('with') ?? ''
  const [picked, pick] = useState<ChapterId>('opening')
  const read = useLiveQuery(async () => {
    const at = { today, born: fullDate(born) ? born : undefined }, span = await readPeriod(db, kind, key, at)
    if (!span) return null
    const near = neighbours(span), want = asked || near[0]?.id || '', cut = want.indexOf('/'), other = want ? await readPeriod(db, want.slice(0, cut), want.slice(cut + 1), at) : undefined
    const [draft, named] = await Promise.all([draftOf(db, kind, key, born), namedPeriods(db, today)]), choices = [...near, ...named.map((n) => ({ id: n.id.replace(':', '/'), name: n.label })).filter((n) => n.id !== kind + '/' + key)]
    const base = { span, style: draft?.style ?? styleOf('almanac'), choices, want, other }
    if (!other?.through || !span.through) return { ...base, pair: undefined }
    // One after the other: two long periods are not read at the same moment.
    const mine = await readEvidence(db, span, { zone, today }), theirs = await readEvidence(db, other, { zone, today })
    return { ...base, pair: other.from <= span.from ? ([theirs, mine] as const) : ([mine, theirs] as const) }
  }, [db, kind, key, zone, today, born, asked])
  if (read === undefined) return <main className="wr-threshold"><p role="status">Reading both periods…</p></main>
  if (!read) return <NoPeriod kind={kind} />
  const { span, pair, choices, want } = read, beside = (id: string) => set((p) => { p.set('with', id); return p }, { replace: true }), listed = choices.some((c) => c.id === want)
  const result = pair && comparePackets(pair[0].packet!, pair[1].packet!), both = pair ? pair.map((p) => p.r) : []
  const shown = pictures.filter((id) => id === 'opening' || (both.some((r) => present(id, r)) && both.every((r) => widthOf(id, r, sheet.w, sheet.h, true) <= sheet.w + 1))), id = shown.includes(picked) ? picked : 'opening'
  return (
    <main className="wr-almanac wr-compare">
      <Top span={span} born={born} here="compare" />
      <div className="wr-form">
        <label>Beside<select value={listed ? want : ''} onChange={(e) => e.target.value && beside(e.target.value)}>{!listed && <option value="">Dates of your own</option>}{choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        {shown.length > 1 && <label>Picture<select value={id} onChange={(e) => pick(e.target.value as ChapterId)}>{shown.map((c) => <option key={c} value={c}>{shortNames[c]}</option>)}</select></label>}
      </div>
      <details><summary>Choose the other dates yourself</summary>
        <form className="wr-form" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), [from, to] = [String(f.get('from')), String(f.get('to'))].sort(); beside(customOf({ from, to })) }}><label>From<input type="date" name="from" required /></label><label>To<input type="date" name="to" required /></label><button>Use these dates</button></form>
      </details>
      {!pair || !result ? <p>{read.other ? 'One of these periods has not begun, so there is nothing to set beside the other.' : want ? 'That other period cannot be opened.' : 'Choose dates to set beside this.'} <button type="button" className="wr-link" onClick={() => void go(-1)}>Go back</button></p> : <>
        <div className="wr-diptych">{both.map((r, i) => (
          <figure key={i}>
            <Picture db={db} r={r} id={id} style={read.style} second={i > 0} />
            <figcaption><strong lang={lang(r.span.title)}>{r.span.title}</strong><span>{r.span.dates}. {(i ? result.b : result.a).days.toLocaleString('en-IN')} days{r.span.state === 'unfinished' && ' so far, and not over'}.</span>{!present(id, r) && <span>Nothing is recorded for this picture.</span>}</figcaption>
          </figure>
        ))}</div>
        <p className="wr-almanac-lead">Both pictures are drawn by the same rules. Neither period is the better one.</p>
        <div className="wr-table" tabIndex={0} role="region" aria-label="The figures of both periods">
          <table>
            <thead><tr><th scope="col">Figure</th>{both.map((r, i) => <th key={i} scope="col" lang={lang(r.span.title)}>{r.span.title}</th>)}<th scope="col">Difference</th></tr></thead>
            {[...new Set(result.changes.map((c) => c.world))].map((w) => (
              <tbody key={w}>
                <tr><th colSpan={4} scope="rowgroup">{w}</th></tr>
                {result.changes.filter((c) => c.world === w).map((c) => {
                  const side = (state: string, i: number) => { const f = both[i].figures.find((y) => y.metric === c.metric && y.currency === c.currency); return state === 'none' || !f ? 'none recorded' : state === 'unmeasured' ? 'not measured' : amountWords(f) + (state === 'partial' ? ` (known for ${f.coverage?.measured} of ${f.coverage?.of})` : '') }
                  return <tr key={c.metric + (c.currency ?? '')}><th scope="row">{c.name}{c.currency && ` (${c.currency})`}</th><td>{side(c.a.state, 0)}</td><td>{side(c.b.state, 1)}</td><td>{apart(c)}{c.percent === undefined && c.noPercent && <small>{c.noPercent}</small>}</td></tr>
                })}
              </tbody>
            ))}
          </table>
        </div>
        <ul>{result.notes.map((n) => <li key={n}>{n}</li>)}</ul>
      </>}
    </main>
  )
}
/** The two halves share one line: it enters the left picture, crosses the fold and leaves the right one. */
function Picture({ db, r, id, style, second }: { db: WinterDB; r: Retrospective; id: ChapterId; style: Style; second: boolean }): ReactNode {
  const hung = useHung(db, r, style), choices = useMemo(() => blankChoices(r, style), [r, style])
  return (
    <div className="wr-half" role="img" aria-label={`${titleOf(id, r)}: ${r.span.title}`}><div aria-hidden="true">
      {present(id, r) && <Room id={id} r={r} choices={choices} light={second ? 'Noon' : 'Dawn'} w={sheet.w} h={sheet.h} ends={second ? { enter: 0.74, leave: 0.82 } : { enter: 0.8, leave: 0.74 }} hung={hung} page />}
    </div></div>
  )
}
