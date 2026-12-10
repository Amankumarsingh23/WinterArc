import { useEffect, useRef, useState } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Grid2X2,
  Home,
  Plus,
  Search,
  Settings,
  Snowflake,
  Star,
  X,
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
import './atlas.css'

const navigation = [
  { href: '/atlas', title: 'Home', icon: Home },
  { href: '/atlas/modules', title: 'Launcher', icon: Grid2X2 },
  { href: '/atlas/settings', title: 'Settings', icon: Settings },
] as const

function CompassArtwork() {
  return (
    <svg className="atlas-compass" viewBox="0 0 560 440" aria-hidden="true">
      <defs>
        <radialGradient id="atlas-wash">
          <stop stopColor="#bb8f54" stopOpacity=".22" />
          <stop offset="1" stopColor="#bb8f54" stopOpacity="0" />
        </radialGradient>
        <pattern
          id="atlas-grid"
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M28 0H0v28"
            stroke="#b7a078"
            strokeOpacity=".13"
            fill="none"
          />
        </pattern>
      </defs>
      <rect width="560" height="440" fill="url(#atlas-grid)" />
      <circle cx="306" cy="221" r="207" fill="url(#atlas-wash)" />
      <g fill="none" stroke="#b69d71" strokeOpacity=".35">
        <circle cx="306" cy="221" r="175" strokeDasharray="2 6" />
        <circle cx="306" cy="221" r="150" />
        <circle cx="306" cy="221" r="128" />
        <circle cx="306" cy="221" r="96" />
        <path d="M306 25v391M110 221h392M166 81l280 280M166 361 446 81" />
        <path d="M22 305q91-89 201-75t167-79q65-59 159-42M46 339q91-83 190-68t167-67q68-58 153-43M20 373q91-83 218-62t183-59q64-57 136-51" />
      </g>
      <g transform="translate(306 221)">
        <path
          fill="#dfc18a"
          d="M0-136 20-20 136 0 20 20 0 136-20 20-136 0-20-20Z"
        />
        <path fill="#8c6f49" d="M0-136V0H-136l116-20ZM136 0H0v136l20-116Z" />
        <path
          fill="#261f19"
          d="M0-85 12-12 85 0 12 12 0 85-12 12-85 0-12-12Z"
        />
        <path fill="#ecd4a2" d="M0-65 9-9 65 0 9 9 0 65-9 9-65 0-9-9Z" />
        <circle r="11" fill="#251e17" />
        <circle r="4" fill="#ecd4a2" />
        <g
          fill="#c7af80"
          fontSize="12"
          textAnchor="middle"
          fontFamily="Georgia"
        >
          <text y="-156">N</text>
          <text x="159" y="4">
            E
          </text>
          <text y="169">S</text>
          <text x="-159" y="4">
            W
          </text>
        </g>
      </g>
    </svg>
  )
}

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
      <span className="atlas-destination-icon">
        <Icon size={21} />
      </span>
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

function AtlasHome({ favourites }: { favourites: Destination[] }) {
  return (
    <>
      <section className="atlas-hero">
        <CompassArtwork />
        <div className="atlas-hero-copy">
          <h1>
            A life in
            <br />
            progress.
          </h1>
          <p>
            A home for the things you do, the ideas you keep, and the days you
            want to remember.
          </p>
          <div className="atlas-actions">
            <Link
              className="atlas-button atlas-button-primary"
              to="/atlas/modules"
            >
              Open the launcher <ArrowRight size={17} />
            </Link>
            <Link
              className="atlas-button atlas-button-outline"
              to={winterArc.capture}
            >
              <Plus size={17} /> Quick capture
            </Link>
          </div>
        </div>
      </section>
      <section className="atlas-section">
        <div className="atlas-section-title">
          <h2>Favourites</h2>
          <Link to="/atlas/settings">
            Manage favourites <ArrowUpRight size={15} />
          </Link>
        </div>
        {favourites.length ? (
          <div className="atlas-grid">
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
    </>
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
  const matches = items.filter((item) =>
    matchesSearch(query, [item.title, item.description]),
  )
  return (
    <>
      <header className="atlas-page-head">
        <h1>Launcher</h1>
        <p>Open a destination in your Winter Arc workspace.</p>
      </header>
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
      <section className="atlas-section">
        <div className="atlas-section-title">
          <h2>Winter Arc</h2>
          <Link to="/atlas/settings">
            Manage shortcuts <ArrowUpRight size={15} />
          </Link>
        </div>
        {matches.length ? (
          <div className="atlas-grid">
            {matches.map((item) => (
              <DestinationCard
                key={item.id}
                item={item}
                favourite={settings.favourites.includes(item.id)}
              />
            ))}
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

function Switcher({
  items,
  close,
}: {
  items: Destination[]
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const matches = items.filter((item) =>
    matchesSearch(query, [item.title, item.description]),
  )
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    search.current?.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="atlas-switcher"
      aria-label="Switch destination"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          close()
        }
      }}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="atlas-switcher-head">
        <h2>Switch destination</h2>
        <button
          className="atlas-icon-button"
          aria-label="Close switcher"
          onClick={close}
        >
          <X size={20} />
        </button>
      </div>
      <label className="atlas-search">
        <Search size={18} />
        <input
          type="search"
          aria-label="Search destinations"
          placeholder="Search destinations"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          ref={search}
        />
      </label>
      <div className="atlas-switcher-results">
        {matches.map((item) => (
          <Link to={item.href} key={item.id} onClick={close}>
            <item.icon size={17} />
            {item.title}
            <ArrowUpRight size={16} />
          </Link>
        ))}
        {!matches.length && <p>No destinations found.</p>}
      </div>
    </dialog>
  )
}

export default function Atlas() {
  const [settings, setSettings] = useState(readLauncherSettings)
  const [switching, setSwitching] = useState(false)
  const [warning, setWarning] = useState('')
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSwitching((value) => !value)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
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
            Winter Arc <ArrowDownRight size={15} />
          </Link>
        </div>
      </aside>
      <main className="atlas-main">
        <header className="atlas-top">
          <Link className="atlas-mobile-brand" to="/atlas">
            <Compass size={22} /> Atlas
          </Link>
          <button
            className="atlas-switch-button"
            onClick={() => setSwitching(true)}
          >
            <Search size={17} /> Switch destination <kbd>Ctrl K</kbd>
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
      {switching && (
        <Switcher items={items} close={() => setSwitching(false)} />
      )}
    </div>
  )
}
