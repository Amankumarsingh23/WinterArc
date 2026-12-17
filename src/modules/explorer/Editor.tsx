import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { stampRow } from '../../core/identity'
import type { World } from '../../core/practice-ui'
import {
  savePlace,
  saveJourney,
  root,
  links,
  type Place,
  type Journey,
  type Stop,
} from './repository'
import { Photo, type Pictures } from './shared'

function Choice({
  label,
  items,
  value = '',
  onChange,
}: {
  label: string
  items: { id: string; title: string }[]
  value?: string
  onChange: (id: string) => void
}) {
  const [q, search] = useState('')
  const chosen = items.find((r) => r.id === value)
  const results = items
    .filter(
      (x) => x.id !== value && x.title.toLowerCase().includes(q.toLowerCase()),
    )
    .slice(0, 40)
  return (
    <div>
      {items.length > 40 && (
        <input
          aria-label={'Find ' + label}
          placeholder={'Find ' + label}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      )}
      <label>
        {label}
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Choose…</option>
          {value && (
            <option value={value}>{chosen?.title ?? 'Unavailable'}</option>
          )}
          {results.map((r) => (
            <option value={r.id} key={r.id}>
              {r.title}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
function Photos({
  pics,
  value = [],
  set,
}: {
  pics: Pictures
  value?: string[]
  set: (ids: string[]) => void
}) {
  const [q, search] = useState('')
  const [page, move] = useState(0)
  const matches = [...pics].filter(([, title]) =>
    title.toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <details>
      <summary>
        Memory Lane · {value.filter((id) => pics.has(id)).length} selected
      </summary>
      <input
        placeholder="Find by date or caption"
        aria-label="Filter photos"
        value={q}
        onChange={(e) => {
          search(e.target.value)
          move(0)
        }}
      />
      <div className="xp-grid">
        {matches.slice(page, page + 8).map(([id, title]) => (
          <label key={id}>
            <Photo id={id} />
            <input
              type="checkbox"
              checked={value.includes(id)}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? [...value, id]
                    : value.filter((x) => x !== id),
                )
              }
            />
            {title}
          </label>
        ))}
      </div>
      {!matches.length && <p>No visible photographs.</p>}
      {page > 0 && (
        <button type="button" onClick={() => move(page - 8)}>
          Earlier
        </button>
      )}
      {page + 8 < matches.length && (
        <button type="button" onClick={() => move(page + 8)}>
          More photos
        </button>
      )}
    </details>
  )
}
const labels = {
  arcId: 'Arc Hall',
  dreamId: 'Before 30',
  brainId: 'Second Brain',
  lifeId: 'Life in Chapters',
}
export function Editor({
  world,
  places,
  pics,
  row,
  trip,
  visit,
}: {
  world: World
  places: Place[]
  pics: Pictures
  row?: Place | Journey
  trip: boolean
  visit?: string
}) {
  const nav = useNavigate()
  const { db } = world
  const [error, fail] = useState(''),
    [busy, lock] = useState(false)
  const [draft, change] = useState(
    () => row ?? { ...stampRow(), title: '', archived: false },
  )
  const [photos, setPhotos] = useState(row?.photoIds)
  const [refs, link] = useState(() =>
    Object.fromEntries(
      Object.keys(links).map((k) => [k, row?.[k as keyof typeof links]]),
    ),
  )
  const targets = useLiveQuery(
    async () =>
      Promise.all(
        Object.entries(links).map(async ([field, table]) => ({
          field: field as keyof typeof links,
          items: (await db.rows(table).toArray()).map((r) => ({
            id: r.id,
            title: 'name' in r ? r.name : r.title || 'Untitled',
          })),
        })),
      ),
    [db],
  )
  const emptyStop = (): Stop => ({
    id: crypto.randomUUID(),
    placeId: '',
    date: '',
  })
  const [stops, update] = useState<Stop[]>(() =>
    row && 'stops' in row
      ? row.stops
      : [{ ...emptyStop(), placeId: visit ?? '' }],
  )
  const editStop = (i: number, patch: Partial<Stop>) =>
    update(stops.map((s, n) => (i === n ? { ...s, ...patch } : s)))
  const initial = row && 'stops' in row ? row : undefined
  const place = row && 'category' in row ? row : undefined
  function field(label: string, key: string, type = 'text', required = false) {
    const value = String((draft as Record<string, unknown>)[key] ?? '')
    return (
      <label>
        {label}
        {type === 'area' ? (
          <textarea name={key} defaultValue={value} />
        ) : (
          <input
            type={type}
            step={type === 'number' ? 'any' : undefined}
            name={key}
            required={required}
            defaultValue={value}
          />
        )}
      </label>
    )
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const str = (key: string) => String(f.get(key) ?? '').trim()
    const num = (k: string) => (str(k) ? Number(str(k)) : undefined)
    const base = {
      ...draft,
      ...refs,
      updated: new Date().toISOString(),
      title: str('title'),
      reflection: str('reflection'),
      photoIds: photos,
    }
    lock(true)
    try {
      if (trip) {
        const start = str('start')
        await saveJourney(db, {
          ...base,
          status: str('status') as Journey['status'],
          start,
          end: str('end') || start,
          stops: stops.map((s) => ({ ...s, date: s.date || start })),
          transport: str('transport'),
          companions: str('companions'),
          itinerary: str('itinerary'),
          lessons: str('lessons'),
        })
      } else {
        await savePlace(db, {
          ...base,
          status: str('status') as Place['status'],
          category: str('category'),
          country: str('country') || undefined,
          region: str('region') || undefined,
          city: str('city') || undefined,
          address: str('address'),
          latitude: num('latitude'),
          longitude: num('longitude'),
          tags: str('tags')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          home: f.has('home'),
          local: f.has('local'),
          favorite: f.has('favorite'),
          source: str('source') || undefined,
          motivation: str('motivation'),
          rating: num('rating'),
          description: str('description'),
        })
      }
      nav(
        root +
          '/' +
          (trip ? 'journey' : 'place') +
          '/' +
          encodeURIComponent(draft.id),
        { replace: true },
      )
    } catch (err) {
      fail(err instanceof Error ? err.message : String(err))
      lock(false)
    }
  }
  const choices = places
    .filter((p) => !p.archived || stops.some((s) => s.placeId === p.id))
    .map((p) => ({
      id: p.id,
      title: [p.title, p.city, p.country].filter(Boolean).join(' · '),
    }))
  return (
    <form onSubmit={submit}>
      <h1>
        {row ? 'Edit' : visit ? 'Record' : 'New'} {trip ? 'journey' : 'place'}
      </h1>
      <div className="xp-grid">
        {field(trip ? 'Journey name' : 'Place name', 'title', 'text', true)}
        <label>
          Status
          <select
            name="status"
            defaultValue={
              row?.status ??
              (trip ? (visit ? 'Completed' : 'Planned') : 'Wishlist')
            }
          >
            {(trip
              ? ['Planned', 'Completed']
              : ['Wishlist', 'Visited', 'Revisit']
            ).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {trip ? (
          <>
            {field('Start date', 'start', 'text', true)}
            {field('End date · blank for one day', 'end')}
            {field('Companions', 'companions')}
            {field('Transport', 'transport')}
          </>
        ) : (
          <>
            <label>
              Category
              <input
                name="category"
                required
                defaultValue={place?.category}
                list="xp-cats"
              />
            </label>
            <datalist id="xp-cats">
              {[
                'Bookstore',
                'Café',
                'Park',
                'Museum',
                'City',
                'Home',
                'Trail',
                'Restaurant',
                'Landmark',
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </datalist>
            {field('Country', 'country')}
            {field('State, region or union territory', 'region')}
            {field('City', 'city')}
            {field('Address', 'address')}
            {field('Latitude', 'latitude', 'number')}
            {field('Longitude', 'longitude', 'number')}
            {field('Source URL', 'source', 'url')}
            {field('Rating · 0–10', 'rating', 'number')}
            {field('Tags · comma separated', 'tags')}
          </>
        )}
      </div>
      {trip ? (
        <>
          <p>
            Use YYYY, YYYY-MM or YYYY-MM-DD. Only exact dates from completed
            journeys enter the calendar. Blank stop dates use the start date.
          </p>
          {field('Planned itinerary', 'itinerary', 'area')}
          <h2>Route & daily journal</h2>
          {!choices.length && (
            <Link to={root + '/place/new'}>Save a place first</Link>
          )}
          {stops.map((s, i) => (
            <fieldset key={s.id}>
              <legend>Stop {i + 1}</legend>
              <div className="xp-grid">
                <Choice
                  label="Destination"
                  items={choices}
                  value={s.placeId}
                  onChange={(placeId) => editStop(i, { placeId })}
                />
                <label>
                  Visit date
                  <input
                    value={s.date}
                    onChange={(e) => editStop(i, { date: e.target.value })}
                  />
                </label>
                {(
                  [
                    'activity',
                    'journal',
                    'highlight',
                    'dish',
                    'foodNote',
                  ] as const
                ).map((k, n) => (
                  <label key={k}>
                    {
                      [
                        'Actual activities',
                        'Journal entry',
                        'Highlight',
                        'Dish',
                        'Food memory',
                      ][n]
                    }
                    <textarea
                      value={s[k] ?? ''}
                      onChange={(e) => editStop(i, { [k]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
              <Photos
                pics={pics}
                value={s.photoIds}
                set={(photoIds) => editStop(i, { photoIds })}
              />
              {i > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const a = [...stops]
                    a.splice(i, 1)
                    a.splice(i - 1, 0, s)
                    update(a)
                  }}
                >
                  Move up
                </button>
              )}
              {stops.length > 1 && (
                <button
                  type="button"
                  onClick={() => update(stops.filter((x) => x !== s))}
                >
                  Remove stop
                </button>
              )}
            </fieldset>
          ))}
          <button type="button" onClick={() => update([...stops, emptyStop()])}>
            Add stop or day
          </button>
          {field('Travel lessons', 'lessons', 'area')}
        </>
      ) : (
        <>
          <p>
            Status describes your catalogue. Record a completed journey to earn
            a stamp.
          </p>
          {(['favorite', 'local', 'home'] as const).map((k, i) => (
            <label key={k}>
              <input type="checkbox" name={k} defaultChecked={place?.[k]} />{' '}
              {['Favourite', 'Everyday / nearby', 'A place I called home'][i]}
            </label>
          ))}
          {field('Why go?', 'motivation', 'area')}
          {field('Description', 'description', 'area')}
        </>
      )}
      {field('Reflection', 'reflection', 'area')}
      <Photos pics={pics} value={photos} set={setPhotos} />
      <h2>Connect to Atlas</h2>
      <div className="xp-grid">
        {targets?.map(({ field, items }) => (
          <Choice
            key={field}
            label={labels[field]}
            items={items}
            value={refs[field]}
            onChange={(id) => link({ ...refs, [field]: id || undefined })}
          />
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={draft.archived}
          onChange={(e) => change({ ...draft, archived: e.target.checked })}
        />{' '}
        Archived
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>
        {trip ? 'Save journey' : 'Save place'}
      </button>{' '}
      <Link to={root + (initial ? '/diaries' : '/places')}>Cancel</Link>
    </form>
  )
}
