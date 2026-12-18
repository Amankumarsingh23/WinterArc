import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { formats } from '../../core/press-schema'
import { Form, opt, val, type World } from '../../core/practice-ui'
import { designs } from './layouts'
import { birthdayYear, chapterPeriod, periodFor, periodText, purposeById, purposes, type PurposeId } from './purposes'
import { createDraft, currentMonth, issuePath, monthPeriod, studioPath } from './repository'
import type { Edition } from './reporting'

type Choice = PurposeId | 'special'
const special = { id: 'special', label: 'Special Edition', note: 'A named one-off. Several may cover the same days.', headline: 'A special edition' } as const

/** One page for every kind of edition. A purpose chooses sensible starting points; all of them can be changed later. */
export default function Create({ db, zone, arcs, today }: World) {
  const [params] = useSearchParams()
  const asked = params.get('type') === 'Special' ? 'special' : params.get('purpose')
  const [choice, choose] = useState<Choice>(asked === 'special' ? 'special' : (purposeById(asked ?? undefined)?.id ?? 'monthly'))
  const month = currentMonth(zone)
  const [day, setDay] = useState(today)
  const [range, setRange] = useState({ from: month + '-01', to: monthPeriod(month).to })
  const [headline, title] = useState('')
  const [format, setFormat] = useState<Edition['format']>(() => purposeById(choice)?.format ?? 'Classic')
  const navigate = useNavigate()
  const purpose = purposeById(choice)
  const free = ['era', 'travel', 'intellectual', 'career', 'custom', 'special'].includes(choice)
  // Chapters and journeys are offered by name because the owner is choosing one of their own.
  const spans = useLiveQuery(async () => {
    if (choice === 'era') return (await db.rows('lifeEntries').where('kind').equals('Chapter').toArray()).sort((a, b) => (b.beginDay ?? '').localeCompare(a.beginDay ?? '')).flatMap((c) => { const period = chapterPeriod(c, today); return period ? [{ id: c.id, title: c.title, period }] : [] })
    if (choice === 'travel') return (await db.rows('journeys').where('start').belowOrEqual(today).reverse().sortBy('start')).flatMap((j) => (j.start ? [{ id: j.id, title: j.title, period: { from: j.start, to: j.end && j.end >= j.start ? j.end : j.start } }] : []))
    return []
  }, [db, choice, today], [])
  const pick = (next: Choice) => {
    choose(next)
    setFormat(purposeById(next)?.format ?? 'Classic')
  }
  const preview = choice === 'sunday' ? periodFor('sunday', day) : choice === 'birthday' ? birthdayYear(day) : undefined
  return (
    <>
      <h1>Prepare an edition</h1>
      <Form
        label="Create draft"
        action={async (f) => {
          const period = choice === 'monthly' ? monthPeriod(val(f, 'month')) : choice === 'annual' ? { from: val(f, 'year') + '-01-01', to: val(f, 'year') + '-12-31' }
            : choice === 'daily' || choice === 'sunday' || choice === 'birthday' ? periodFor(choice, day) : range
          const row = await createDraft(db, purpose?.kind ?? 'Special', { ...period, arcId: opt(f, 'arc') }, zone, headline.trim() || (purpose ?? special).headline, format, purpose?.id)
          // Opening an edition that already exists never sends a published one to the Studio.
          navigate(row.published ? issuePath(row.id) : studioPath(row.id))
        }}
      >
        <fieldset className="press-purposes">
          <legend>What is it for?</legend>
          {[...purposes, special].map((p) => (
            <label key={p.id}>
              <input type="radio" name="purpose" value={p.id} checked={choice === p.id} onChange={() => pick(p.id)} />
              <strong>{p.label}</strong>
              <small>{p.note}</small>
            </label>
          ))}
        </fieldset>
        {choice === 'monthly' && <label>Reporting month<input key="month" name="month" type="month" defaultValue={month} required /></label>}
        {choice === 'annual' && <label>Reporting year<input key="year" name="year" inputMode="numeric" pattern="\d{4}" defaultValue={month.slice(0, 4)} required /></label>}
        {(choice === 'daily' || choice === 'sunday' || choice === 'birthday') && (
          <label>{choice === 'daily' ? 'Day' : choice === 'sunday' ? 'Any day of the week' : 'The birthday it celebrates'}<input type="date" value={day} required onChange={(e) => { if (e.target.value) setDay(e.target.value) }} /></label>
        )}
        {preview && <p className="press-note">{choice === 'sunday' ? 'The week of ' : 'The year of life, '}{periodText(preview)}.</p>}
        {spans.length > 0 && (
          <label>{choice === 'era' ? 'Chapter' : 'Journey'}
            <select defaultValue="" onChange={(e) => {
              const found = spans.find((s) => s.id === e.target.value)
              if (!found) return
              setRange(found.period)
              title(found.title)
            }}>
              <option value="">Choose the days myself</option>
              {spans.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </label>
        )}
        {free && (
          <div className="press-filters">
            <label>From<input type="date" name="from" value={range.from} required onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
            <label>Through<input type="date" name="to" value={range.to} required onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
          </div>
        )}
        <label>Working headline<input value={headline} maxLength={240} required={choice === 'special'} placeholder={(purpose ?? special).headline} onChange={(e) => title(e.target.value)} /></label>
        <div className="press-filters">
          <label>Edition format<select value={format} onChange={(e) => setFormat(e.target.value as Edition['format'])}>{formats.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Arc association<select name="arc" defaultValue=""><option value="">All activity in the period</option>{arcs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        </div>
        <p className="press-note">
          {purpose ? 'Begins as a ' + designs[purpose.style].label + '. ' : ''}If an edition of this kind already covers these days, it opens instead of starting another.
        </p>
      </Form>
    </>
  )
}
