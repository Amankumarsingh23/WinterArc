import { WorldMural } from '../../atlas/WorldMural'
import { lazy, Suspense } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, NavLink, Route, Routes, useSearchParams } from 'react-router-dom'
import { Orbit } from 'lucide-react'
import { openCommandPalette } from '../../atlas/command-trigger'
import { localDay } from '../../core/dates'
import { isDemoWorkspace } from '../../core/workspace-identity'
import { workspace } from '../../core/workspace'
import { sections } from '../../core/skill-schema'
import { stampRow } from '../../core/identity'
import { conceptUrl, Form, root, type Context } from './ui'
import { HeroMap } from './HeroMap'
import './skills.css'

const Galaxy = lazy(() => import('./Galaxy'))
const Concepts = lazy(() =>
  import('./Concepts').then((module) => ({ default: module.Concepts })),
)
const Concept = lazy(() =>
  import('./Concepts').then((module) => ({ default: module.ConceptView })),
)
const Domain = lazy(() =>
  import('./Concepts').then((module) => ({ default: module.DomainView })),
)
const Chronicle = lazy(() =>
  import('./Journeys').then((module) => ({ default: module.Chronicle })),
)
const Session = lazy(() =>
  import('./Journeys').then((module) => ({ default: module.SessionEditor })),
)
const Expeditions = lazy(() =>
  import('./Journeys').then((module) => ({ default: module.Expeditions })),
)
const Expedition = lazy(() =>
  import('./Journeys').then((module) => ({ default: module.Expedition })),
)
const Portfolio = lazy(() =>
  import('./Journeys').then((module) => ({ default: module.Portfolio })),
)
const Evidence = lazy(() =>
  import('./Journeys').then((module) => ({ default: module.Evidence })),
)
const Revision = lazy(() => import('./Revision'))
const Analysis = lazy(() => import('./Analysis'))

const rooms = [
  ['', 'Home'],
  ['galaxy', 'Galaxy'],
  ['concepts', 'Concept Atlas'],
  ['expeditions', 'Expeditions'],
  ['journal', 'Journal'],
  ['revision', 'Revision'],
  ['evidence', 'Evidence'],
  ['chronicle', 'Chronicle'],
  ['analytics', 'Analytics'],
  ['preferences', 'Preferences'],
]

function Home({ db, prefs }: Context) {
  const [params] = useSearchParams()
  const journal =
    params.get('layout') === 'journal' ||
    (params.get('layout') !== 'galaxy' && prefs?.skillHome === 'Journal')
  const records = useLiveQuery(async () => {
    const [active, learning, evidence, reviews, transitions] =
      await Promise.all([
        db
          .rows('expeditions')
          .where('[state+updated]')
          .between(['Active', ''], ['Active', '\uffff'], true, true)
          .reverse()
          .limit(4)
          .toArray(),
        db.rows('learning').orderBy('date').reverse().limit(16).toArray(),
        db.rows('skillEvidence').orderBy('date').reverse().limit(4).toArray(),
        db
          .rows('revisions')
          .where('due')
          .above('')
          .filter((row) => !row.dismissed)
          .limit(5)
          .toArray(),
        db
          .rows('learning')
          .where('[kind+date]')
          .between(['mastery', ''], ['mastery', '\uffff'], true, true)
          .reverse()
          .limit(4)
          .toArray(),
      ])
    const ids = [
      ...new Set(learning.flatMap((row) => row.conceptIds ?? [row.skillId])),
    ].slice(0, 6)
    const names = new Map(
      (
        await db
          .rows('skills')
          .bulkGet([
            ...ids,
            ...reviews.map((row) => row.conceptId),
            ...transitions.map((row) => row.skillId),
          ])
      ).flatMap((row) => (row ? [[row.id, row.name]] : [])),
    )
    return { active, ids, evidence, reviews, transitions, names }
  }, [db])
  const hidden = prefs?.skillHidden ?? []
  const active = records?.active[0]
  return (
    <>
      <header className={'sku-hero' + (journal ? ' sku-hero-journal' : '')}>
        <div>
          <p className="sku-eyebrow">
            {journal ? 'Explorer’s Journal' : 'Knowledge Galaxy'}
          </p>
          <h1>Skill Universe</h1>
          <p>
            {journal
              ? 'Pick up a learning journey or record a new discovery.'
              : 'Explore what you know and how it connects.'}
          </p>
          <div className="sku-actions">
            {journal && active && !hidden.includes('Expeditions') && (
              <Link
                className="sku-primary"
                to={root + '/expeditions/' + encodeURIComponent(active.id)}
              >
                Continue {active.title}
              </Link>
            )}
            {!journal && (
              <Link className="sku-primary" to={root + '/galaxy'}>
                Open Knowledge Galaxy
              </Link>
            )}
            <Link to={root + '/journal/new'}>Log learning</Link>
            {journal ? (
              <Link to={root + '/galaxy'}>Open Galaxy</Link>
            ) : (
              <Link to={root + '/concepts/new'}>Add a concept</Link>
            )}
          </div>
        </div>
        <WorldMural world="skills"><HeroMap className="sku-hero-map" /></WorldMural>
      </header>
      <div className="sku-layout-links">
        <Link to={root + (journal ? '?layout=galaxy' : '?layout=journal')}>
          {journal ? 'Try the Galaxy layout' : 'Try the Journal layout'}
        </Link>
      </div>
      <div className="sku-grid sku-home-grid">
        {!hidden.includes('Expeditions') && (
          <section>
            <h2>Current expeditions</h2>
            {records?.active.length ? (
              <ul className="sku-list">
                {records.active.map((row) => (
                  <li key={row.id}>
                    <Link
                      to={root + '/expeditions/' + encodeURIComponent(row.id)}
                    >
                      {row.title}
                    </Link>
                    <small>
                      {row.checkpoints.find((task) => !task.complete)?.title ??
                        'Checkpoints complete'}
                    </small>
                  </li>
                ))}
              </ul>
            ) : (
              <Link to={root + '/expeditions/new'}>Plan an expedition</Link>
            )}
          </section>
        )}
        {!hidden.includes('Recent concepts') && (
          <section>
            <h2>Recently studied</h2>
            {records?.ids.length ? (
              <ul className="sku-list">
                {records.ids.map((id) => (
                  <li key={id}>
                    <Link to={conceptUrl(id)}>
                      {records.names.get(id) ?? 'Concept'}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Link to={root + '/concepts'}>Browse the Concept Atlas</Link>
            )}
          </section>
        )}
        {!hidden.includes('Revisions') && (
          <section>
            <h2>Revision plans</h2>
            {records?.reviews.length ? (
              <ul className="sku-list">
                {records.reviews.map((row) => (
                  <li key={row.id}>
                    <Link
                      to={
                        root +
                        '/revision?concept=' +
                        encodeURIComponent(row.conceptId)
                      }
                    >
                      {records.names.get(row.conceptId) ?? 'Concept'}
                    </Link>
                    <small>{row.due}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <Link to={root + '/revision'}>Schedule a review</Link>
            )}
          </section>
        )}
        {!hidden.includes('Mastery changes') && (
          <section>
            <h2>Recent mastery changes</h2>
            {records?.transitions.length ? (
              <ul className="sku-list">
                {records.transitions.map((row) => (
                  <li key={row.id}>
                    <Link to={conceptUrl(row.skillId)}>
                      {records.names.get(row.skillId) ?? 'Concept'}
                    </Link>
                    <small>
                      {row.from} → {row.to}
                    </small>
                  </li>
                ))}
              </ul>
            ) : (
              <Link to={root + '/chronicle'}>
                Open the Intellectual Chronicle
              </Link>
            )}
          </section>
        )}
        {!hidden.includes('Evidence') && (
          <section>
            <h2>Recent evidence</h2>
            {records?.evidence.length ? (
              <ul className="sku-list">
                {records.evidence.map((row) => (
                  <li key={row.id}>
                    <Link to={root + '/evidence/' + encodeURIComponent(row.id)}>
                      {row.title}
                    </Link>
                    <small>
                      {row.date} · {row.kind}
                    </small>
                  </li>
                ))}
              </ul>
            ) : (
              <Link to={root + '/evidence/new'}>
                Add something you have made
              </Link>
            )}
          </section>
        )}
      </div>
    </>
  )
}

function Preferences({ db, prefs }: Context) {
  return (
    <>
      <h1>Skill Universe preferences</h1>
      <Form
        key={prefs?.updated}
        save={async (f) => {
          await db.transaction('rw', db.rows('settings'), async () => {
            const row = await db.rows('settings').get('preferences')
            const home = f.get('layout') === 'Journal' ? 'Journal' : 'Galaxy'
            const skillHidden = sections.filter((section) => !f.has(section))
            const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
            await db.rows('settings').put({
              name: '',
              zone,
              theme: 'Dark',
              animation: true,
              ...row,
              ...stampRow('preferences', row?.created),
              id: 'preferences',
              skillHome: home,
              skillHidden,
            })
          })
        }}
      >
        <label>
          Home layout
          <select name="layout" defaultValue={prefs?.skillHome ?? 'Galaxy'}>
            <option>Galaxy</option>
            <option>Journal</option>
          </select>
        </label>
        <fieldset>
          <legend>Home sections</legend>
          {sections.map((section) => (
            <label className="sku-check" key={section}>
              <input
                type="checkbox"
                name={section}
                defaultChecked={!prefs?.skillHidden?.includes(section)}
              />{' '}
              {section}
            </label>
          ))}
        </fieldset>
      </Form>
    </>
  )
}

export default function SkillUniverse() {
  const demo = isDemoWorkspace()
  const db = workspace(demo)
  const prefs = useLiveQuery(() => db.rows('settings').get('preferences'), [db])
  const props = {
    db,
    prefs,
    today: localDay(
      prefs?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    ),
  }
  return (
    <div className="sku">
      <a
        href="#skill-main"
        className="sku-skip"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('skill-main')?.focus()
        }}
      >
        Skip to Skill Universe content
      </a>
      <header className="sku-nav">
        <div className="sku-bar">
          <Link to="/atlas">
            <Orbit size={18} aria-hidden="true" /> Atlas
          </Link>
          <Link to="/personal/skills">Winter Arc Knowledge Universe</Link>
          <button onClick={openCommandPalette}>Command palette</button>
        </div>
        <nav aria-label="Skill Universe">
          {rooms.map(([path, title]) => (
            <NavLink
              end={!path}
              key={path}
              to={path ? root + '/' + path : root}
            >
              {title}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="skill-main" tabIndex={-1}>
        {demo && <p role="status">Demo workspace</p>}
        <Suspense fallback={<p role="status">Opening Skill Universe…</p>}>
          <Routes>
            <Route index element={<Home {...props} />} />
            <Route path="galaxy" element={<Galaxy {...props} />} />
            <Route path="concepts" element={<Concepts {...props} />} />
            <Route path="concepts/:id" element={<Concept {...props} />} />
            <Route path="domains/:id" element={<Domain {...props} />} />
            <Route path="expeditions" element={<Expeditions {...props} />} />
            <Route path="expeditions/:id" element={<Expedition {...props} />} />
            <Route path="journal" element={<Chronicle {...props} journal />} />
            <Route path="journal/:id" element={<Session {...props} />} />
            <Route path="chronicle" element={<Chronicle {...props} />} />
            <Route path="revision" element={<Revision {...props} />} />
            <Route path="evidence" element={<Portfolio {...props} />} />
            <Route path="evidence/:id" element={<Evidence {...props} />} />
            <Route path="analytics" element={<Analysis {...props} />} />
            <Route
              path="retrospective"
              element={<Analysis {...props} retrospective />}
            />
            <Route path="preferences" element={<Preferences {...props} />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  )
}
