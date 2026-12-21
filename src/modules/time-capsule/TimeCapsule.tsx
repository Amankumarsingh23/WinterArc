import { WorldMural } from '../../atlas/WorldMural'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useSearchParams,
} from 'react-router-dom'
import { Mail } from 'lucide-react'
import { openCommandPalette } from '../../atlas/command-trigger'
import { stampRow } from '../../core/identity'
import { workspace } from '../../core/workspace'
import { isDemoWorkspace } from '../../core/workspace-identity'
import { dueShelf, shelf, todayIn, zone } from './repository'
import { Envelopes, Form, letterUrl, root, type Context } from './ui'
import './capsule.css'

const Archive = lazy(() =>
  import('./Letters').then((module) => ({ default: module.Archive })),
)
const Letter = lazy(() =>
  import('./Letters').then((module) => ({ default: module.LetterView })),
)
const Collections = lazy(() =>
  import('./Collections').then((module) => ({ default: module.Collections })),
)
const Box = lazy(() =>
  import('./Collections').then((module) => ({ default: module.BoxView })),
)
const Prediction = lazy(() =>
  import('./Collections').then((module) => ({ default: module.Prediction })),
)
const Interview = lazy(() =>
  import('./Collections').then((module) => ({ default: module.Interview })),
)
const Print = lazy(() => import('./Print'))

function PostOffice({ desk }: { desk: boolean }) {
  return (
    <svg className="tc-art" viewBox="0 0 540 285" aria-hidden="true">
      <defs>
        <linearGradient id="postal-wood" x2="0" y2="1">
          <stop stopColor="#8e644a" />
          <stop offset="1" stopColor="#553728" />
        </linearGradient>
      </defs>
      {desk ? (
        <>
          <path fill="#6c4b37" d="M30 50h480v195H30z" />
          <path fill="#f1e5cf" d="m136 84 207-39 36 149-208 38z" />
          <path
            stroke="#be936f"
            strokeWidth="3"
            d="m166 127 157-29m-152 45 139-26m-136 44 150-29m-145 44 100-18"
          />
          <path
            stroke="#b39762"
            strokeWidth="7"
            strokeLinecap="round"
            d="m381 186 75-86"
          />
          <circle cx="108" cy="198" r="25" fill="#914c42" />
          <circle cx="108" cy="198" r="17" fill="none" stroke="#d8997c" />
        </>
      ) : (
        <>
          <rect
            x="25"
            y="24"
            width="490"
            height="237"
            rx="8"
            fill="url(#postal-wood)"
          />
          <path fill="#4e3427" d="M45 45h450v188H45z" />
          {[0, 1].map((row) => (
            <g key={row}>
              {[0, 1, 2, 3].map((col) => {
                const x = 48 + col * 112
                const y = 50 + row * 89
                return (
                  <g key={col}>
                    <path
                      fill="#7e5840"
                      stroke="#aa805c"
                      d={`M${x} ${y}h108v85h-108z`}
                    />
                    <path
                      fill={col % 2 ? '#e3d2a7' : '#f1e5cf'}
                      d={`M${x + 13} ${y + 24}h82v47h-82z`}
                    />
                    <path
                      fill="none"
                      stroke="#bc9b78"
                      d={`M${x + 13} ${y + 24}l41 30 41-30`}
                    />
                    <circle cx={x + 54} cy={y + 54} r="7" fill="#914c42" />
                    <path fill="#b99a65" d={`M${x + 33} ${y + 5}h43v10h-43z`} />
                  </g>
                )
              })}
            </g>
          ))}
          <path fill="#ad8763" d="M18 234h504v17H18z" />
        </>
      )}
    </svg>
  )
}

function Home({ db, today, readiness }: Context & { readiness: boolean }) {
  const [params] = useSearchParams()
  const desk = params.get('layout') === 'desk'
  const data = useLiveQuery(async () => {
    const [drafts, ready, scheduled, opened, when, boxes, interview] =
      await Promise.all([
        shelf(db, 'Drafts'),
        dueShelf(db, today),
        dueShelf(db, today, true),
        db.envelopes
          .orderBy('opened')
          .reverse()
          .filter((row) => !row.archived)
          .limit(6)
          .toArray(),
        db.envelopes
          .where('type')
          .equals('Open When')
          .filter(
            (row) => !row.archived && !row.opened && row.state === 'Sealed',
          )
          .limit(6)
          .toArray(),
        db.rows('capsuleBoxes').orderBy('created').reverse().limit(3).toArray(),
        db.rows('interviews').orderBy('date').reverse().first(),
      ])
    return { drafts, ready, scheduled, opened, when, boxes, interview }
  }, [db, today])
  const groups = [
    ['Unfinished drafts', data?.drafts, '/letter/new', 'Write a letter'],
    ['Ready to open', data?.ready, '/archive?ready=1', 'View ready letters'],
    [
      'Scheduled delivery',
      data?.scheduled,
      '/archive',
      'Browse correspondence',
    ],
    ['Open When', data?.when, '/letter/new', 'Write an Open When letter'],
    ['Recently opened', data?.opened, '/archive', 'Open the archive'],
  ] as const
  return (
    <>
      <header className={'tc-hero' + (desk ? ' tc-desk' : '')}>
        <div>
          <p className="tc-kicker">Time Capsule</p>
          <h1>{desk ? 'The Correspondence Desk' : 'The Future Post Office'}</h1>
          <p>Some words are meant to travel through time.</p>
          <div className="tc-actions">
            <Link className="tc-primary" to={root + '/letter/new'}>
              Write a letter
            </Link>
            {desk && data?.drafts[0] ? (
              <Link to={letterUrl(data.drafts[0].id)}>Continue draft</Link>
            ) : (
              <Link to={root + '/archive'}>Correspondence archive</Link>
            )}
          </div>
          {readiness && Boolean(data?.ready.length) && (
            <Link to={root + '/archive?ready=1'}>
              Letters are ready to open
            </Link>
          )}
        </div>
        <WorldMural world="letters"><PostOffice desk={desk} /></WorldMural>
      </header>
      <p className="tc-layout">
        <Link to={desk ? root : root + '?layout=desk'}>
          {desk
            ? 'Visit the Future Post Office'
            : 'Visit the Correspondence Desk'}
        </Link>
      </p>
      <div className="tc-grid tc-rooms">
        {groups.map(([label, rows, href, action]) => (
          <section key={label}>
            <h2>{label}</h2>
            {rows?.length ? (
              <Envelopes rows={rows} today={today} compact />
            ) : (
              <Link to={root + href}>{action}</Link>
            )}
          </section>
        ))}
        <section>
          <h2>Memory Boxes</h2>
          <ul className="tc-list">
            {data?.boxes.map((row) => (
              <li key={row.id}>
                <Link to={root + '/boxes/' + encodeURIComponent(row.id)}>
                  {row.title}
                </Link>
              </li>
            ))}
          </ul>
          <Link to={root + '/boxes'}>Browse Memory Boxes</Link>
        </section>
        <section>
          <h2>Annual Life Interview</h2>
          {data?.interview && (
            <p>
              <Link
                to={
                  root + '/interviews/' + encodeURIComponent(data.interview.id)
                }
              >
                Interview · {data.interview.date}
              </Link>
            </p>
          )}
          <Link to={root + '/interviews/new'}>Start annual interview</Link>
        </section>
      </div>
    </>
  )
}

function Continue({ db }: Context) {
  const rows = useLiveQuery(() => shelf(db, 'Drafts', 1), [db])
  return rows ? (
    <Navigate
      to={rows[0] ? letterUrl(rows[0].id) : root + '/letter/new'}
      replace
    />
  ) : (
    <h1>Continue draft</h1>
  )
}

function useCalendarDay(timeZone?: string) {
  const [clock, setClock] = useState(() => new Date())
  useEffect(() => {
    const refresh = () => setClock(new Date())
    const interval = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return todayIn(timeZone, clock)
}

export default function TimeCapsule() {
  const demo = isDemoWorkspace()
  const db = workspace(demo)
  const prefs = useLiveQuery(() => db.rows('settings').get('preferences'), [db])
  const props = {
    db,
    today: useCalendarDay(prefs?.zone),
    timeZone: prefs?.zone,
  }
  const rooms = [
    ['', 'Post Office'],
    ['archive', 'Archive'],
    ['boxes', 'Memory Boxes'],
    ['predictions', 'Predictions'],
    ['interviews', 'Interviews'],
    ['preferences', 'Preferences'],
  ]
  return (
    <div className="tc">
      <header className="tc-nav">
        <div>
          <Link to="/atlas">
            <Mail size={18} /> Atlas
          </Link>
          <Link to="/personal/letters">Winter Arc Time Capsule</Link>
          <button onClick={openCommandPalette}>Command palette</button>
        </div>
        <nav aria-label="Time Capsule">
          {rooms.map(([path, label]) => (
            <NavLink
              key={path}
              end={!path}
              to={path ? root + '/' + path : root}
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main>
        {demo && <p role="status">Demo workspace</p>}
        <Suspense fallback={<p role="status">Opening Time Capsule…</p>}>
          <Routes>
            <Route
              index
              element={
                <Home
                  {...props}
                  readiness={prefs?.capsuleReadiness !== false}
                />
              }
            />
            <Route path="archive" element={<Archive {...props} />} />
            <Route path="letter/:id" element={<Letter {...props} />} />
            <Route path="continue" element={<Continue {...props} />} />
            <Route
              path="boxes"
              element={<Collections {...props} room="capsuleBoxes" />}
            />
            <Route path="boxes/:id" element={<Box {...props} />} />
            <Route
              path="predictions"
              element={<Collections {...props} room="predictions" />}
            />
            <Route path="predictions/:id" element={<Prediction {...props} />} />
            <Route
              path="interviews"
              element={<Collections {...props} room="interviews" />}
            />
            <Route path="interviews/:id" element={<Interview {...props} />} />
            <Route path="print" element={<Print {...props} />} />
            <Route
              path="preferences"
              element={
                <>
                  <h1>Time Capsule preferences</h1>
                  <Form
                    key={prefs?.updated}
                    action={async (data) => {
                      await db.transaction(
                        'rw',
                        db.rows('settings'),
                        async () => {
                          const current = await db
                            .rows('settings')
                            .get('preferences')
                          await db.rows('settings').put({
                            name: '',
                            zone: zone(),
                            animation: true,
                            theme: 'Dark',
                            ...current,
                            ...stampRow('preferences', current?.created),
                            id: 'preferences',
                            capsuleReadiness: data.has('readiness'),
                          })
                        },
                      )
                    }}
                  >
                    <label className="tc-check">
                      <input
                        name="readiness"
                        type="checkbox"
                        defaultChecked={prefs?.capsuleReadiness !== false}
                      />{' '}
                      Show a readiness indicator
                    </label>
                  </Form>
                  <h2>How sealing works</h2>
                  <p>
                    Letters use your workspace’s calendar date. You choose when
                    to open a ready letter. Sealing is an interface feature.
                    Device access, developer tools and workspace backups can
                    reveal sealed contents, and changing the clock can change
                    readiness.
                  </p>
                </>
              }
            />
          </Routes>
        </Suspense>
      </main>
    </div>
  )
}
