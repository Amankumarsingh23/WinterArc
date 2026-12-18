import type { ReactNode } from 'react'
import { catalogue, type World } from './catalogue'
import type { Period } from './contract'
import { allowedWorlds, defaultWorlds, grants as allGrants, leavesDevice, type Authorization, type Grant, type Scope } from './scopes'
import { periods, periodOf, type PeriodKind } from './presets'

export const deskRoot = '/atlas/research'
export const scopeText: Record<Exclude<Scope, 'assistant'>, [label: string, note: string]> = {
  local: ['For me, on this device', 'Any world you choose. Money and health values stay out.'],
  'local-sensitive': ['For me, with money or health', 'Adds only the sensitive worlds you tick below. Never carried into a shared or AI report.'],
  shareable: ['To show someone', 'No people, private worlds, photographs or links back to Atlas.'],
  external: ['To paste into an AI', 'The same limits as a shared report, plus a prompt you can read and copy. Atlas sends nothing.'],
}
export type ScopeChoice = keyof typeof scopeText
export const grantText: Record<Grant, string> = { MoneyOS: 'MoneyOS totals', Health: 'Health measurements in Vitality' }
/** True when evidence can report this world in the scope at all. */
export const reportable = (world: World) => catalogue.some((m) => m.world === world)

export function ScopePicker({ auth, onChange, legend = 'Who is this for?' }: { auth: Authorization; onChange: (auth: Authorization) => void; legend?: string }) {
  return (
    <fieldset className="rd-scope">
      <legend>{legend}</legend>
      {(Object.keys(scopeText) as ScopeChoice[]).map((scope) => (
        <label key={scope} data-on={auth.scope === scope || undefined}>
          <input type="radio" name="rd-scope" value={scope} checked={auth.scope === scope} onChange={() => onChange({ scope })} />
          <span><strong>{scopeText[scope][0]}</strong><small>{scopeText[scope][1]}</small></span>
        </label>
      ))}
      {auth.scope === 'local-sensitive' && (
        <div className="cx-checks" role="group" aria-label="Sensitive worlds to include">
          {allGrants.map((g) => (
            <label key={g}>
              <input type="checkbox" checked={!!auth.grants?.includes(g)} onChange={(e) => onChange({ scope: auth.scope, grants: allGrants.filter((x) => (x === g ? e.target.checked : auth.grants?.includes(x))) })} /> {grantText[g]}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  )
}

/** Worlds that make sense after the scope changed: never more than the owner had, never outside the scope. */
export function worldsAfter(next: Authorization, previous: Authorization, worlds: readonly World[]): World[] {
  if (next.scope === 'assistant') return []
  const allowed = allowedWorlds(next)
  // Going out of the device starts again from the short list, so nothing personal is carried over by habit.
  if (leavesDevice(next.scope) && !leavesDevice(previous.scope)) return [...defaultWorlds[next.scope]]
  const kept = worlds.filter((w) => allowed.includes(w))
  const added: World[] = []
  if (next.grants?.includes('MoneyOS') && !previous.grants?.includes('MoneyOS')) added.push('MoneyOS')
  if (next.grants?.includes('Health') && !previous.grants?.includes('Health')) added.push('Vitality')
  return [...new Set([...kept, ...added])]
}

export function WorldPicker({ auth, worlds, onChange }: { auth: Authorization; worlds: readonly World[]; onChange: (worlds: World[]) => void }) {
  const allowed = allowedWorlds(auth).filter(reportable)
  return (
    <fieldset className="rd-worlds">
      <legend>Worlds</legend>
      <div className="cx-checks">
        {allowed.map((world) => (
          <label key={world}>
            <input type="checkbox" checked={worlds.includes(world)} onChange={(e) => onChange(allowed.filter((w) => (w === world ? e.target.checked : worlds.includes(w))))} /> {world}
          </label>
        ))}
      </div>
      <p className="rd-row">
        <button type="button" className="cx-link" onClick={() => onChange([...allowed])}>Select all</button>
        <button type="button" className="cx-link" onClick={() => onChange([])}>Clear</button>
      </p>
    </fieldset>
  )
}

export type PeriodChoice = { kind: string; period?: Period }
/** `extra` adds periods of one's own, such as arcs and chapters. */
export function PeriodPicker({ label, value, today, onChange, extra = [], lifetime = false }: { label: string; value: PeriodChoice; today: string; onChange: (value: PeriodChoice) => void; extra?: { id: string; label: string; period?: Period }[]; lifetime?: boolean }) {
  const custom = value.kind === 'custom'
  return (
    <div className="rd-period">
      <label>{label}
        <select value={value.kind} onChange={(e) => {
          const kind = e.target.value
          const own = extra.find((x) => x.id === kind)
          onChange({ kind, period: own?.period ?? (kind === 'custom' ? value.period : periodOf(kind as PeriodKind, today)) })
        }}>
          {periods.filter(([id]) => lifetime || id !== 'lifetime').map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          {extra.length > 0 && <optgroup label="Arcs, chapters and earlier periods">{extra.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>}
        </select>
      </label>
      {custom && (
        <>
          <label>From<input type="date" required value={value.period?.from ?? ''} max={value.period?.to || undefined} onChange={(e) => onChange({ kind: 'custom', period: { from: e.target.value, to: value.period?.to ?? '' } })} /></label>
          <label>To<input type="date" required value={value.period?.to ?? ''} min={value.period?.from || undefined} onChange={(e) => onChange({ kind: 'custom', period: { from: value.period?.from ?? '', to: e.target.value } })} /></label>
        </>
      )}
    </div>
  )
}
export const ready = (p?: Period): p is Period => !!p && /^\d{4}-\d\d-\d\d$/.test(p.from) && /^\d{4}-\d\d-\d\d$/.test(p.to) && p.from <= p.to

export function Notice({ children }: { children: ReactNode }) {
  return <p className="cx-note">{children}</p>
}
