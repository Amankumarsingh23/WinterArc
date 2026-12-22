import { WorldMural } from '../../atlas/WorldMural'
import { ConnectionsPanel } from '../../core/ConnectionsPanel'
import { lazy, useState } from 'react'
import { Link, NavLink, Routes, Route, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { openCommandPalette } from '../../atlas/command-trigger'
import { useWorld, type World } from '../../core/practice-ui'
import { states } from '../../core/dream-schema'
import { Editor } from './Editor'
import { Art, Plate } from './Art'
import { root, stamp, type Dream } from './repository'
import './dreams.css'
const Print = lazy(() => import('./Print'))
const rooms = {
  '': 'Dream Atlas',
  catalogue: 'Dream Catalogue',
  selected: '30 Before 30',
  someday: 'Someday',
  small: 'Small Adventures',
  loved: 'For the People I Love',
  first: 'Firsts of My Life',
  wish: 'Life Wishlist',
  passport: 'Experience Passport',
  changed: 'Dreams That Changed',
  book: 'Book of Experiences',
}
const defaults = [
  'Travel',
  'Family',
  'Career',
  'Financial aspirations',
  'Learning',
  'Creativity',
  'Relationships',
  'Adventure',
  'Possessions',
  'Personal development',
  'Contribution',
]
function Cards({
  rows,
  compact = false,
  passport = false,
}: {
  rows: Dream[]
  compact?: boolean
  passport?: boolean
}) {
  return (
    <div className={compact ? 'shelf' : 'plates'}>
      {rows.map((d) => (
        <article key={d.id}>
          <Link to={root + '/edit/' + encodeURIComponent(d.id)}>
            {!compact &&
              (passport ? (
                <div
                  className="stamp"
                  style={{
                    transform: 'rotate(' + ((stamp(d) % 13) - 6) + 'deg)',
                  }}
                >
                  <strong>✧ {d.category || 'Atlas'} ✧</strong>
                  <br />
                  {d.completed || 'Fulfilled'} ·{' '}
                  {stamp(d).toString(36).toUpperCase()}
                </div>
              ) : (
                <Plate seed={stamp(d)} category={d.category} />
              ))}
            <div>
              <small>
                {d.category || 'Personal'} · {d.status}
              </small>
              <h3>{d.title}</h3>
            </div>
          </Link>
          {passport && (
            <Link to={root + '/postcard/' + encodeURIComponent(d.id)}>
              Make a postcard →
            </Link>
          )}
          {passport && (
            <Link
              to={
                '/atlas/keepsakes/postcard?from=experience&id=' +
                encodeURIComponent(d.id)
              }
            >
              Open in the studio →
            </Link>
          )}
        </article>
      ))}
    </div>
  )
}
function Room({
  world,
  rows,
  room,
}: {
  world: World
  rows: Dream[]
  room: string
}) {
  const { id } = useParams()
  const [q, search] = useState('')
  const [category, filter] = useState('')
  const [status, choose] = useState('')
  const [compact, toggle] = useState(false)
  const [page, setPage] = useState(0)
  const categories = [
    ...new Set([...defaults, ...rows.map((d) => d.category).filter(Boolean)]),
  ].sort()
  const current = rows.find((d) => d.id === id)
  if (room === 'edit' && !current) return <p>Dream unavailable.</p>
  if (room === 'new' || room === 'edit')
    return (
      <>
        <Editor
          key={id || 'new'}
          initial={current}
          world={world}
          categories={categories}
        />
        {current && <ConnectionsPanel table="dreams" id={current.id} />}
      </>
    )
  const done = rows
    .filter((d) => d.status === 'Fulfilled')
    .sort((a, b) => (b.completed || '').localeCompare(a.completed || ''))
  if (room === 'book' || room === 'postcard')
    return (
      <Print
        key={room + id}
        world={world}
        rows={room === 'book' ? done : done.filter((d) => d.id === id)}
        postcard={room === 'postcard'}
      />
    )
  if (!room) {
    const open = rows.filter(
      (d) => !d.loved && d.status !== 'Outgrown' && d.status !== 'Fulfilled',
    )
    const sections: [string, Dream[]][] = [
      ['From my 30', open.filter((d) => d.selected)],
      [
        'Current pursuits',
        open.filter((d) => ['In progress', 'Planned'].includes(d.status)),
      ],
      ['Recently fulfilled', done.filter((d) => !d.loved)],
    ]
    return (
      <>
        <section className="hero">
          <div>
            <small>Before 30  /  A personal journal</small>
            <h1>The Dream Atlas</h1>
            <p>What would you love to do, make or give?</p>
            <Link className="primary" to={root + '/new'}>
              ＋ Capture a dream
            </Link>
          </div>
          <WorldMural world="before-30"><Art /></WorldMural>
        </section>
        {sections.every(([, list]) => !list.length) && (
          <>
            <h2>Possibilities</h2>
            {open.length ? (
              <Cards rows={open.slice(0, 3)} />
            ) : (
              <p>
                Start with a first, a gift for someone you love, or an ordinary
                weekend you’d like to remember.
              </p>
            )}
          </>
        )}
        {sections.map(
          ([name, list]) =>
            list.length > 0 && (
              <section key={name}>
                <h2>{name}</h2>
                <Cards rows={list.slice(0, 3)} />
              </section>
            ),
        )}
      </>
    )
  }
  const list = (room === 'passport' ? done : rows)
    .filter((d) => {
      if (room === 'changed') return d.status === 'Outgrown'
      if (room === 'catalogue' || room === 'passport') return true
      if (d.status === 'Outgrown') return room === 'selected' && d.selected
      if (room === 'someday') return !d.target && d.status !== 'Fulfilled'
      return (
        ['selected', 'first', 'loved', 'small', 'wish'].includes(room) &&
        d[room as keyof Dream]
      )
    })
    .filter(
      (d) =>
        (!category || d.category === category) &&
        (!status || d.status === status) &&
        [
          d.title,
          d.why,
          d.description,
          d.tags,
          d.category,
          d.actual,
          d.reflection,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
  return (
    <>
      <small>
        {compact ? 'Personal index' : 'The Cabinet of Possibilities'}
      </small>
      <h1>{rooms[room as keyof typeof rooms]}</h1>
      {room === 'selected' && (
        <p>
          Choose up to 30 in the editor. The rest of your catalogue stays open.
        </p>
      )}
      {room === 'someday' && <p>Open dreams with no target date.</p>}
      <div className="row">
        <input
          type="search"
          placeholder="Search dreams or tags"
          value={q}
          onChange={(e) => {
            search(e.target.value)
            setPage(0)
          }}
        />
        <select
          aria-label="Filter category"
          value={category}
          onChange={(e) => {
            filter(e.target.value)
            setPage(0)
          }}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        {!['changed', 'passport'].includes(room) && (
          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => {
              choose(e.target.value)
              setPage(0)
            }}
          >
            <option value="">All states</option>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        <button onClick={() => toggle(!compact)}>
          {compact ? 'Illustrated cards' : 'Compact list'}
        </button>
      </div>
      {!list.length && (
        <p>
          No dreams here yet. <Link to={root + '/new'}>Capture a dream</Link>
        </p>
      )}
      <Cards
        rows={list.slice(page * 24, page * 24 + 24)}
        compact={compact}
        passport={room === 'passport'}
      />
      {page > 0 && <button onClick={() => setPage(page - 1)}>Previous</button>}
      {list.length > (page + 1) * 24 && (
        <button onClick={() => setPage(page + 1)}>Next 24</button>
      )}
    </>
  )
}
export default function Dreams() {
  const world = useWorld()
  const rows = useLiveQuery(
    () =>
      world.db
        .rows('dreams')
        .toArray()
        .then((all) => all.sort((a, b) => b.updated.localeCompare(a.updated))),
    [world.db],
  )
  return (
    <div className="dream">
      <header>
        <Link to="/atlas">← Atlas</Link>
        <strong>Before 30 {world.demo && '· Demo'}</strong>
        <button onClick={openCommandPalette}>Commands</button>
        <Link to={root + '/new'}>＋ New dream</Link>
      </header>
      <div className="layout">
        <nav aria-label="Before 30 collections">
          {Object.entries(rooms).map(([path, name]) => (
            <NavLink end key={path} to={root + (path ? '/' + path : '')}>
              {name}
            </NavLink>
          ))}
        </nav>
        <main>
          {rows && (
            <Routes>
              {[...Object.keys(rooms), 'edit', 'new', 'postcard'].map(
                (path) => (
                  <Route
                    key={path}
                    path={
                      path
                        ? path +
                          (['edit', 'postcard'].includes(path) ? '/:id' : '')
                        : ''
                    }
                    element={
                      <Room key={path} room={path} world={world} rows={rows} />
                    }
                  />
                ),
              )}
            </Routes>
          )}
        </main>
      </div>
    </div>
  )
}
