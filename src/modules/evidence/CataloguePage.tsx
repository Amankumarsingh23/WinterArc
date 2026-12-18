import { calendarWorlds } from '../../core/calendar-schema'
import { WorldMark } from '../discover/ui'
import { catalogue, metricRef, type PrivacyClass } from './catalogue'
import { notReported } from './presets'

const privacy: Record<PrivacyClass, string> = { standard: 'May be shared when you choose', personal: 'On this device only', sensitive: 'On this device, only after you ask for it' }

/** What Atlas can report, what each figure means and what it leaves out. Read from the same catalogue the reports use. */
export function CataloguePage() {
  return (
    <>
      <section className="cx-hero">
        <p className="cx-kicker">The Research Desk</p>
        <h1>What the figures mean</h1>
        <p>Atlas Press, the Day Machine and this desk share these {catalogue.length} definitions. A version number changes whenever the same records could give a different answer.</p>
      </section>
      {calendarWorlds.map((world) => {
        const own = catalogue.filter((m) => m.world === world)
        return (
          <details key={world} className="rd-definitions">
            <summary><WorldMark world={world} /> <span>{own.length === 1 ? '1 figure' : own.length + ' figures'}</span></summary>
            <dl>
              {own.map((m) => (
                <div key={m.id}>
                  <dt>{m.name} <code>{metricRef(m)}</code></dt>
                  <dd>{m.meaning}{m.limitations ? ' ' + m.limitations : ''}</dd>
                  <dd className="cx-muted">Dated by: {m.dated.charAt(0).toLowerCase() + m.dated.slice(1)}. {m.missing} {privacy[m.privacy]}.</dd>
                </div>
              ))}
            </dl>
            <p><strong>Not reported:</strong> {notReported[world]}</p>
          </details>
        )
      })}
    </>
  )
}
