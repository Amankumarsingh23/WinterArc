import { useState } from 'react'
import type { travelIndex } from './repository'
import { Photo, Stamp, type Pictures } from './shared'
export default function Print({
  mode,
  index,
  pics,
}: {
  mode: string
  index: ReturnType<typeof travelIndex>
  pics: Pictures
}) {
  const [chosen, choose] = useState<string[]>([]),
    [writing, write] = useState(false),
    [people, allow] = useState(false),
    [photos, show] = useState(false),
    [image, setImage] = useState(''),
    [message, say] = useState(''),
    [query, search] = useState(''),
    [page, move] = useState(0)
  const pass = mode === 'passport',
    card = mode === 'postcard'
  const first = new Map([...index.visits].reverse().map((v) => [v.place.id, v]))
  const rows = pass ? [...first.values()].map((v) => v.place) : index.trips
  const choices = rows.filter((r) =>
    r.title.toLowerCase().includes(query.toLowerCase()),
  )
  const trips = index.trips.filter((t) => chosen.includes(t.id))
  const ids = [
    ...new Set(
      trips.flatMap((j) => [
        ...(j.photoIds ?? []),
        ...j.stops.flatMap((s) => [
          ...(s.photoIds ?? []),
          ...(index.byId.get(s.placeId)?.photoIds ?? []),
        ]),
      ]),
    ),
  ].filter((id) => pics.has(id))
  const title = pass
    ? 'The Traveller’s Passport'
    : card
      ? 'Postcards from the World'
      : 'The Travel Book'
  return (
    <>
      <div className="xp-controls">
        <h1>{title}</h1>
        <p>
          Choose{' '}
          {pass
            ? 'documented destinations'
            : card
              ? 'one completed journey'
              : 'completed journeys'}
          . Titles, dates and stops appear in print.
        </p>
        <input
          aria-label="Find a selection"
          placeholder="Search by name"
          value={query}
          onChange={(e) => {
            search(e.target.value)
            move(0)
          }}
        />
        <div className="xp-grid">
          {choices.slice(page, page + 12).map((r) => (
            <label key={r.id}>
              <input
                type={card ? 'radio' : 'checkbox'}
                name="selection"
                checked={chosen.includes(r.id)}
                onChange={(e) => {
                  choose(
                    card
                      ? [r.id]
                      : e.target.checked
                        ? [...chosen, r.id]
                        : chosen.filter((x) => x !== r.id),
                  )
                  setImage('')
                }}
              />
              {r.title} {'start' in r ? r.start : ''}
            </label>
          ))}
        </div>
        {page > 0 && <button onClick={() => move(page - 12)}>Previous</button>}
        {page + 12 < choices.length && (
          <button onClick={() => move(page + 12)}>Next</button>
        )}
        {!pass && (
          <>
            <label>
              <input
                type="checkbox"
                checked={writing}
                onChange={(e) => write(e.target.checked)}
              />
              Include private writing
            </label>
            {!card && (
              <label>
                <input
                  type="checkbox"
                  checked={people}
                  onChange={(e) => allow(e.target.checked)}
                />
                Include companion names
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={photos}
                onChange={(e) => show(e.target.checked)}
              />
              Include photographs
            </label>
            {card && photos && (
              <label>
                Postcard photograph
                <select
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                >
                  <option value="">Choose a linked photograph</option>
                  {ids.map((id) => (
                    <option key={id} value={id}>
                      {pics.get(id)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {card && (
              <label>
                Printed greeting
                <textarea
                  value={message}
                  onChange={(e) => say(e.target.value)}
                />
              </label>
            )}
          </>
        )}
        <button
          className="primary"
          disabled={!chosen.length}
          onClick={() => window.print()}
        >
          Print / Save PDF
        </button>
      </div>
      {chosen.length > 0 && (
        <div className={'xp-paper ' + mode}>
          <small>ATLAS / EXPLORER</small>
          {pass ? (
            <>
              <h2>Passport • Places remembered</h2>
              <div className="xp-stamps">
                {[...first.values()]
                  .filter((v) => chosen.includes(v.place.id))
                  .map((v) => (
                    <Stamp key={v.place.id} p={v.place} date={v.stop.date} />
                  ))}
              </div>
            </>
          ) : (
            trips.map((j) => (
              <article key={j.id}>
                <small>
                  {j.start} — {j.end}
                </small>
                <h2>{j.title}</h2>
                {card ? (
                  <>
                    {photos && ids.includes(image) ? (
                      <Photo id={image} />
                    ) : (
                      <div className="xp-scene" />
                    )}
                    <div className="xp-greeting">
                      <p>{message}</p>
                      <Stamp
                        p={index.byId.get(j.stops[0].placeId)!}
                        date={j.stops[0].date}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    {people && <p>{j.companions}</p>}
                    {writing && <p>{j.itinerary}</p>}
                    {photos &&
                      j.photoIds
                        ?.filter((id) => pics.has(id))
                        .map((id) => <Photo key={id} id={id} />)}
                    {j.stops.map((s) => (
                      <div key={s.id}>
                        <h3>
                          {s.date} · {index.byId.get(s.placeId)?.title}
                        </h3>
                        {writing && (
                          <p>
                            {[
                              s.activity,
                              s.journal,
                              s.highlight,
                              s.dish,
                              s.foodNote,
                            ]
                              .filter(Boolean)
                              .join('\n')}
                          </p>
                        )}
                        {photos &&
                          s.photoIds
                            ?.filter((id) => pics.has(id))
                            .map((id) => <Photo key={id} id={id} />)}
                      </div>
                    ))}
                    {writing && <p>{j.lessons}</p>}
                  </>
                )}
                {writing && <p>{j.reflection}</p>}
              </article>
            ))
          )}
        </div>
      )}
    </>
  )
}
