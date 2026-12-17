import { useState } from 'react'
import { Link } from 'react-router-dom'
import { land } from './land'
import { root, type Place } from './repository'
import { locale } from './shared'
const india = (country?: string) =>
  /^(india|in|bharat|भारत)$/i.test(country ?? '')
export default function MapView({
  places,
  visited,
}: {
  places: Place[]
  visited: Set<string>
}) {
  const [view, set] = useState('World'),
    [country, pick] = useState(''),
    [region, select] = useState(''),
    [mode, filter] = useState('All'),
    [page, move] = useState(0)
  const distinct = (s: (string | undefined)[]) =>
    [...new Set(s.filter((x): x is string => !!x))].sort()
  const scope = places.filter((p) =>
    view === 'India' ? india(p.country) : !country || p.country === country,
  )
  const shown = scope.filter(
    (p) =>
      (!region || p.region === region) &&
      (mode === 'All' ||
        (mode === 'Visited'
          ? visited.has(p.id)
          : p.status === 'Wishlist' && !visited.has(p.id))),
  )
  const batch = shown.slice(page, page + 50)
  const pins = batch.filter((p) => p.latitude != null && p.longitude != null)
  const zoom = view === 'India'
  const x = (p: Place) => ((p.longitude ?? 0) + 180) * 10
  const y = (p: Place) => (90 - (p.latitude ?? 0)) * 10
  return (
    <>
      <h1>My World Map</h1>
      <div className="xp-bar">
        {['World', 'India'].map((v) => (
          <button
            key={v}
            aria-pressed={view === v}
            onClick={() => {
              set(v)
              pick('')
              select('')
              move(0)
            }}
          >
            {v} Explorer
          </button>
        ))}
        {!zoom && (
          <select
            aria-label="Country"
            value={country}
            onChange={(e) => {
              pick(e.target.value)
              select('')
              move(0)
            }}
          >
            <option value="">All countries</option>
            {distinct(places.map((p) => p.country)).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        )}
        <select
          aria-label="Region"
          value={region}
          onChange={(e) => {
            select(e.target.value)
            move(0)
          }}
        >
          <option value="">States, regions & territories</option>
          {distinct(scope.map((p) => p.region)).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Map status"
          value={mode}
          onChange={(e) => {
            filter(e.target.value)
            move(0)
          }}
        >
          {['All', 'Visited', 'Wishlist'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <svg
        className="xp-map"
        viewBox={zoom ? '2430 480 420 410' : '0 0 3600 1800'}
        role="img"
        aria-label="Coastlines with pins for this page of destinations"
      >
        <defs>
          <pattern
            id="meridian"
            width={zoom ? 40 : 300}
            height={zoom ? 40 : 300}
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 400V0H400"
              stroke="#80bbc4"
              strokeWidth={zoom ? 1 : 5}
              fill="none"
            />
          </pattern>
        </defs>
        <path d={land} fill="#d9d5ac" fillRule="evenodd" />
        <rect width="3600" height="1800" fill="url(#meridian)" opacity=".38" />
        {pins.map((p) => (
          <circle
            key={p.id}
            cx={x(p)}
            cy={y(p)}
            r={zoom ? 5 : 25}
            stroke="white"
            strokeWidth={zoom ? 1 : 6}
            fill={
              visited.has(p.id)
                ? '#005547'
                : p.status === 'Wishlist'
                  ? '#be4c27'
                  : '#73678c'
            }
          >
            <title>{p.title}</title>
          </circle>
        ))}
      </svg>
      <p>
        Green · documented visit  Terracotta · wishlist  Violet · catalogue only
      </p>
      <small>
        Natural Earth coastlines · Only supplied coordinates on this page
        appear. All places remain in the list.
      </small>
      <h2>
        {shown.length} destinations ·{' '}
        {distinct(shown.map((p) => p.region)).length} regions ·{' '}
        {distinct(shown.map((p) => p.city)).length} cities
      </h2>
      {batch.map((p) => (
        <p key={p.id}>
          <Link to={root + '/place/' + encodeURIComponent(p.id)}>
            {p.title}
          </Link>{' '}
          · {locale(p)} · {visited.has(p.id) ? 'Visited' : p.status}
        </p>
      ))}
      {page > 0 && <button onClick={() => move(page - 50)}>Previous</button>}
      {page + 50 < shown.length && (
        <button onClick={() => move(page + 50)}>Next</button>
      )}
    </>
  )
}
