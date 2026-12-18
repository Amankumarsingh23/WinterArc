import { lazy, Suspense, useDeferredValue, useState } from 'react'
import { densities, layoutStyles, photoSizes, themes } from '../../core/press-schema'
import { designs, layoutFor, resolve, type Hero, type Layout } from './layouts'
import { titleOf, type StudioProps } from './Studio'
import { savable } from './draft'

const Paper = lazy(() => import('./Paper'))
const heroes: Record<Hero, string> = { Beside: 'Beside the story', Above: 'Above the story', Plate: 'Across the page', None: 'No cover photograph' }

export default function LayoutStage({ db, row, edit }: StudioProps) {
  const [share, show] = useState(false)
  // Typing stays quick: the proof follows when there is time.
  const proof = useDeferredValue(row)
  const layout = row.layout && resolve(row.layout)
  const set = (patch: Partial<Layout>) => edit((x) => ({ ...x, layout: { ...x.layout!, ...patch } }))
  const choose = (style: Layout['style']) => edit((x) => ({ ...x, layoutVersion: 2, layout: layoutFor(style, x.layout?.breaks) }))
  return (
    <>
      <h2>Layout</h2>
      {!layout && (
        <>
          <p>This edition uses one of the original layouts, and keeps it unless you choose another. A new layout changes how the page looks. It changes none of your writing.</p>
          <label>Theme<select value={row.theme} onChange={(e) => edit({ theme: e.target.value as typeof row.theme })}>{themes.map((t) => <option key={t}>{t}</option>)}</select></label>
        </>
      )}
      <fieldset>
        <legend>Design</legend>
        <div className="st-designs">
          {layoutStyles.map((id) => (
            <label key={id} className="st-design">
              <input type="radio" name="design" checked={layout?.style === id} onChange={() => choose(id)} />
              <span className={'st-mini st-mini-' + id} aria-hidden="true"><i /><i /><i /><i /><i /></span>
              <strong>{designs[id].label}</strong>
              <small>{designs[id].note}</small>
            </label>
          ))}
        </div>
      </fieldset>
      {layout && (
        <>
          <div className="press-filters">
            <label>Columns<select value={layout.columns} onChange={(e) => set({ columns: Number(e.target.value) })}>{designs[layout.style].columns.map((n) => <option key={n}>{n}</option>)}</select></label>
            <label>Cover photograph placement<select value={layout.hero} onChange={(e) => set({ hero: e.target.value as Hero })}>{designs[layout.style].heroes.map((h) => <option key={h} value={h}>{heroes[h]}</option>)}</select></label>
            <label>Photograph size<select value={layout.photos} onChange={(e) => set({ photos: e.target.value as Layout['photos'] })}>{photoSizes.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Spacing<select value={layout.density} onChange={(e) => set({ density: e.target.value as Layout['density'] })}>{densities.map((d) => <option key={d}>{d}</option>)}</select></label>
          </div>
          <details>
            <summary>Start on a new printed page ({layout.breaks.length})</summary>
            <div className="st-checks">{row.sections.map((id) => <label key={id} className="pw-check"><input type="checkbox" checked={layout.breaks.includes(id)} onChange={(e) => set({ breaks: e.target.checked ? [...layout.breaks, id] : layout.breaks.filter((b) => b !== id) })} />{titleOf(row, id)}</label>)}</div>
          </details>
          <fieldset className="st-proof">
            <legend>Proof</legend>
            <label className="pw-check"><input type="checkbox" checked={share} onChange={(e) => show(e.target.checked)} />Show what a shareable copy would hold</label>
            <div className="st-paper"><Suspense fallback={<p role="status">Setting the page…</p>}>{proof.layout && <Paper db={db} row={savable(proof)} share={share} />}</Suspense></div>
          </fieldset>
        </>
      )}
    </>
  )
}
