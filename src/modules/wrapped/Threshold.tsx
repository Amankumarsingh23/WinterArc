import { lazy, Suspense, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { World } from '../../core/practice-ui'
import { earliest } from '../evidence/values'
import { standardWorlds } from '../evidence/scopes'
import { periodPath } from './paths'
import { lang } from './words'

const Shelf = lazy(() => import('./Shelf'))
const monthName = (m: number, month: 'long' | 'short') => new Intl.DateTimeFormat('en-GB', { month, timeZone: 'UTC' }).format(new Date(Date.UTC(2031, m, 1)))
const two = (m: number) => String(m + 1).padStart(2, '0')

/** Where a retrospective begins. In December it is the year that is ending, and otherwise the one that has just ended. */
export function Threshold({ world: { db, today } }: { world: World }) {
  const now = Number(today.slice(0, 4)), shown = today.slice(5, 7) === '12' ? now : now - 1, go = useNavigate(), [year, turn] = useState(shown)
  const found = useLiveQuery(async () => {
    const [first, arcs, life] = await Promise.all([earliest(db, standardWorlds), db.rows('arcs').orderBy('start').reverse().toArray(), db.rows('lifeEntries').where('kind').equals('Chapter').toArray()])
    return { first: Math.min(Number((first ?? today).slice(0, 4)), shown), arcs: arcs.filter((a) => a.start <= today), chapters: life.filter((c) => c.start).sort((a, b) => b.start!.localeCompare(a.start!)) }
  }, [db, today, shown])
  const years = Array.from({ length: now - (found?.first ?? shown) + 1 }, (_, i) => now - i), ahead = (m: number) => year + '-' + two(m) > today.slice(0, 7), season = (q: number) => monthName(q * 3 - 3, 'short') + ' to ' + monthName(q * 3 - 1, 'short')
  return (
    <main className="wr-threshold">
      <p><Link to="/atlas">Atlas</Link></p>
      <h1>Life Wrapped</h1>
      <p>An exhibition of a time you lived, made from what you recorded. Walk through it, read its figures, or make a book of it.</p>
      <svg className="wr-rule" viewBox="0 0 640 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 16C130 16 170 27 300 15S520 5 640 16" /></svg>
      <p className="wr-main"><Link to={periodPath('', 'year', String(shown))}>Open {shown}</Link></p>
      <Suspense fallback={null}><Shelf db={db} /></Suspense>
      <h2>Another time</h2>
      <div className="wr-times">
        <p className="wr-form"><label>Year<select value={year} onChange={(e) => turn(Number(e.target.value))}>{years.map((y) => <option key={y}>{y}</option>)}</select></label><Link to={periodPath('', 'year', String(year))}>The whole of {year}</Link></p>
        <ul aria-label={'Quarters of ' + year}>{[1, 2, 3, 4].map((q) => <li key={q}>{ahead(q * 3 - 3) ? <span>{season(q)}</span> : <Link to={periodPath('', 'quarter', year + '-' + q)}>{season(q)}</Link>}</li>)}</ul>
        <ul aria-label={'Months of ' + year}>{Array.from({ length: 12 }, (_, m) => <li key={m}>{ahead(m) ? <span>{monthName(m, 'long')}</span> : <Link to={periodPath('', 'month', year + '-' + two(m))}>{monthName(m, 'long')}</Link>}</li>)}</ul>
      </div>
      {!!found && found.arcs.length + found.chapters.length > 0 && <>
        <h2>An arc, or a chapter of your life</h2>
        <ul>
          {found.arcs.map((a) => <li key={a.id}><Link to={periodPath('', 'arc', a.id)}><span lang={lang(a.name)}>{a.name}</span><small>Arc, from {a.start.slice(0, 4)}</small></Link></li>)}
          {found.chapters.map((c) => <li key={c.id}><Link to={periodPath('', 'chapter', c.id)}><span lang={lang(c.title)}>{c.title}</span><small>Chapter, from {c.start!.slice(0, 4)}</small></Link></li>)}
        </ul>
      </>}
      <h2>Birthday to birthday</h2>
      <p>Atlas does not know your birthday and will not guess it. It is used for this only and is not saved.</p>
      <form className="wr-form" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void go(periodPath('', 'birthday', String(f.get('year')), String(f.get('born')))) }}>
        <label>Your birthday<input type="date" name="born" required max={today} /></label>
        <label>Starting in<select name="year" key={years.length} defaultValue={String(now - 1)}>{years.map((y) => <option key={y}>{y}</option>)}</select></label>
        <button>Open</button>
      </form>
      <h2>Dates of your own</h2>
      <form className="wr-form" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), [from, to] = [String(f.get('from')), String(f.get('to'))].sort(); void go(periodPath('', 'custom', from + '..' + to)) }}>
        <label>From<input type="date" name="from" required /></label><label>To<input type="date" name="to" required /></label>
        <button>Open</button>
      </form>
      <h2>Everything so far</h2>
      <p>From the first record to today. Many years take a moment to read, and you can stop it.</p>
      <p><Link to={periodPath('', 'lifetime', 'all')}>Open everything so far</Link></p>
    </main>
  )
}
