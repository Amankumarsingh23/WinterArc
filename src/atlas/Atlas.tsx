import { lazy, Suspense, useEffect, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  Compass,
  Grid2X2,
  Home,
  Plus,
  Search,
  Settings,
  Snowflake,
  Star,
} from 'lucide-react'
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import { matchesSearch } from '../core/search'
import {
  destinations,
  winterArc,
  type Destination,
  type DestinationId,
} from './destinations'
import {
  readLauncherSettings,
  writeLauncherSettings,
  type LauncherSettings,
} from './launcher-settings'
import { openCommandPalette } from './command-trigger'
import { WorldArtwork } from './WorldArtwork'
import './atlas.css'
import './worlds.css'

const Observatory = lazy(() =>
  import('./Observatory').then((module) => ({ default: module.Observatory })),
)

const navigation = [
  { href: '/atlas', title: 'Home', icon: Home },
  { href: '/atlas/capture', title: 'Capture', icon: Plus },
  { href: '/atlas/modules', title: 'Launcher', icon: Grid2X2 },
  { href: '/atlas/settings', title: 'Settings', icon: Settings },
] as const

function DestinationCard({
  item,
  favourite,
}: {
  item: Destination
  favourite: boolean
}) {
  const Icon = item.icon
  return (
    <Link to={item.href} className={'atlas-destination atlas-' + item.tone}>
      {favourite ? (
        <span className="study-world">
          <WorldArtwork id={item.id} />
        </span>
      ) : (
        <span className="atlas-destination-icon">
          <Icon size={21} />
        </span>
      )}
      <span className="atlas-destination-label">
        <strong>{item.title}</strong>
        <small>{item.description}</small>
      </span>
      {favourite && (
        <Star className="atlas-card-star" size={14} aria-label="Favourite" />
      )}
      <ArrowUpRight
        className="atlas-destination-arrow"
        size={17}
        aria-hidden="true"
      />
    </Link>
  )
}

function AtlasHome({
  favourites,
  items,
}: {
  favourites: Destination[]
  items: Destination[]
}) {
  return (
    <Suspense fallback={<p role="status">Opening the observatory…</p>}>
      <Observatory items={items}>
        <section className="atlas-section">
          <div className="atlas-section-title">
            <h2>Favourites</h2>
            <Link to="/atlas/settings">
              Manage favourites <ArrowUpRight size={15} />
            </Link>
          </div>
          {favourites.length ? (
            <div className="atlas-grid atlas-favourite-grid">
              {favourites.map((item) => (
                <DestinationCard key={item.id} item={item} favourite />
              ))}
            </div>
          ) : (
            <p className="atlas-empty">
              Choose favourites in Settings for one-tap access.
            </p>
          )}
        </section>
      </Observatory>
    </Suspense>
  )
}

function Launcher({
  items,
  settings,
}: {
  items: Destination[]
  settings: LauncherSettings
}) {
  const [query, setQuery] = useState('')
  const [compact, setCompact] = useState(() => {
    try {
      return localStorage.getItem('atlas.launcher.presentation') === 'list'
    } catch {
      return false
    }
  })
  function showList(value: boolean) {
    setCompact(value)
    try {
      localStorage.setItem(
        'atlas.launcher.presentation',
        value ? 'list' : 'art',
      )
    } catch {
      /* The current view still works. */
    }
  }
  const matches = items.filter((item) =>
    matchesSearch(query, [item.title, item.description]),
  )
  return (
    <>
      <header className="atlas-page-head">
        <h1>Launcher</h1>
        <p>Open a destination in your Winter Arc workspace.</p>
      </header>
      <div className="atlas-launcher-tools">
        <label className="atlas-search">
          <Search aria-hidden="true" size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            type="search"
            placeholder="Find a destination"
            aria-label="Find a destination"
          />
        </label>
        <div className="atlas-view-toggle" aria-label="Launcher view">
          <button aria-pressed={!compact} onClick={() => showList(false)}>
            Illustrated
          </button>
          <button aria-pressed={compact} onClick={() => showList(true)}>
            List
          </button>
        </div>
      </div>
      <section className="atlas-section">
        <div className="atlas-section-title">
          <h2>Winter Arc</h2>
          <Link to="/atlas/settings">
            Manage shortcuts <ArrowUpRight size={15} />
          </Link>
        </div>
        {matches.length ? (
          <div
            className={
              compact ? 'atlas-compact-worlds' : 'atlas-grid atlas-worlds'
            }
          >
            {matches.map((item) =>
              compact ? (
                <DestinationCard
                  key={item.id}
                  item={item}
                  favourite={settings.favourites.includes(item.id)}
                />
              ) : (
                <Link
                  key={item.id}
                  to={item.href}
                  className={'atlas-world atlas-' + item.tone}
                  data-world={item.id}
                >
                  <WorldArtwork id={item.id} />
                  <span className="atlas-world-title">
                    <strong>{item.title}</strong>
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </span>
                  <small>{item.description}</small>
                  {settings.favourites.includes(item.id) && (
                    <Star
                      className="atlas-world-star"
                      size={15}
                      aria-label="Favourite"
                    />
                  )}
                </Link>
              ),
            )}
          </div>
        ) : (
          <p className="atlas-empty">
            {query.trim()
              ? 'No destinations match your search.'
              : 'Your launcher is empty. Show destinations in Settings.'}
          </p>
        )}
      </section>
    </>
  )
}

function AtlasSettings({
  settings,
  change,
}: {
  settings: LauncherSettings
  change: (property: keyof LauncherSettings, id: DestinationId) => void
}) {
  return (
    <>
      <header className="atlas-page-head">
        <h1>Settings</h1>
        <p>Choose what appears in your Atlas launcher.</p>
      </header>
      <div className="atlas-settings-list">
        {destinations.map((item) => (
          <div key={item.id} className="atlas-setting">
            <span className={'atlas-setting-name atlas-' + item.tone}>
              <item.icon size={18} />
              <strong>{item.title}</strong>
            </span>
            <label>
              <input
                type="checkbox"
                aria-label={'Show ' + item.title}
                checked={!settings.hidden.includes(item.id)}
                onChange={() => change('hidden', item.id)}
              />{' '}
              Show
            </label>
            <label>
              <input
                type="checkbox"
                aria-label={'Favourite ' + item.title}
                checked={settings.favourites.includes(item.id)}
                onChange={() => change('favourites', item.id)}
              />{' '}
              Favourite
            </label>
          </div>
        ))}
      </div>
      <section className="atlas-section">
        <h2>Workspace and backups</h2>
        <p>
          Manage personal preferences, archived arcs, and complete ZIP backups
          in Winter Arc.
        </p>
        <Link className="atlas-button atlas-button-outline" to="/settings">
          Open workspace settings <ArrowUpRight size={17} />
        </Link>
      </section>
    </>
  )
}

export default function Atlas() {
  const [settings, setSettings] = useState(readLauncherSettings)
  const [warning, setWarning] = useState('')
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  const items = destinations
    .filter((item) => !settings.hidden.includes(item.id))
    .sort(
      (a, b) =>
        Number(settings.favourites.includes(b.id)) -
        Number(settings.favourites.includes(a.id)),
    )
  function change(property: keyof LauncherSettings, id: DestinationId) {
    const current = settings[property]
    const next = {
      ...settings,
      [property]: current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    }
    try {
      writeLauncherSettings(next)
      setWarning('')
    } catch {
      setWarning(
        'Launcher preferences are available for this session. Browser storage is unavailable.',
      )
    }
    setSettings(next)
  }
  return (
    <div className="atlas-shell">
      <aside className="atlas-rail">
        <Link className="atlas-brand" to="/atlas">
          <span>
            <Compass size={23} />
          </span>
          <strong>Atlas</strong>
        </Link>
        <nav className="atlas-navigation" aria-label="Atlas navigation">
          {navigation.map(({ href, title, icon: Icon }) => (
            <NavLink to={href} end key={href}>
              <Icon size={19} />
              {title}
            </NavLink>
          ))}
        </nav>
        <div className="atlas-rail-foot">
          <Link to={winterArc.href}>
            <Snowflake size={16} />
            Winter Arc Today <ArrowDownRight size={15} />
          </Link>
        </div>
      </aside>
      <main className="atlas-main">
        <header className="atlas-top">
          <Link className="atlas-mobile-brand" to="/atlas">
            <Compass size={22} /> Atlas
          </Link>
          <Link className="atlas-mobile-today" to={winterArc.href}>
            Winter Arc Today
          </Link>
          <button className="atlas-switch-button" onClick={openCommandPalette}>
            <Search size={17} /> Command palette <kbd>Ctrl / &#8984; K</kbd>
          </button>
        </header>
        {warning && (
          <p role="alert" className="atlas-empty">
            {warning}
          </p>
        )}
        <Routes>
          <Route
            index
            element={
              <AtlasHome
                items={items}
                favourites={items.filter((item) =>
                  settings.favourites.includes(item.id),
                )}
              />
            }
          />
          <Route
            path="modules"
            element={<Launcher items={items} settings={settings} />}
          />
          <Route
            path="settings"
            element={<AtlasSettings settings={settings} change={change} />}
          />
          <Route path="*" element={<Navigate to="/atlas" replace />} />
        </Routes>
      </main>
    </div>
  )
}
