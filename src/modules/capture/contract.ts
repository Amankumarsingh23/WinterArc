import { z } from 'zod'
import type { WinterDB } from '../../core/database'
import { newId } from '../../core/identity'
import { resolveRefs } from '../discover/records'
import { actionContractVersion, allActions, type ActionDescriptor, type Field, type Scope } from './catalogue'
import { commit, newDraft, prepare, type Prepared } from './engine'
import { CaptureError, type Provenance, type Values } from './kernel'

/**
 * Atlas action contract v1: the provider-independent interface a future assistant would use.
 *
 * - No model, provider, credential or network call is involved anywhere here.
 * - An assistant principal is denied every action unless the owner grants scopes explicitly.
 * - Assistant input is always `proposed`: it is validated like any input and always needs review.
 * - Only the owner can confirm. Execution needs a single-use confirmation for that exact preview.
 * - There is no autonomous path: nothing executes without an owner confirmation.
 */
export type Principal = { kind: 'owner' } | { kind: 'assistant'; grants: readonly Scope[] }
export const owner: Principal = { kind: 'owner' }
/** Future AI permissions default to denied. */
export const assistant = (grants: readonly Scope[] = []): Principal => ({ kind: 'assistant', grants })

const allowed = (p: Principal, a: ActionDescriptor) => p.kind === 'owner' || a.scopes.every((s) => p.grants.includes(s))
function authorised(p: Principal, id: string) {
  const a = allActions.find((x) => x.id === id)
  if (!a || !allowed(p, a)) throw new CaptureError('denied', 'This action is not authorised.')
  return a
}

/** Field descriptors as a JSON Schema. Sensitive fields are described, never pre-filled. */
function fieldSchema(f: Field): z.ZodType {
  const described = (s: z.ZodType) => s.describe(f.label + (f.sensitive ? ' (sensitive)' : '') + (f.help ? '. ' + f.help : ''))
  switch (f.kind) {
    case 'number': case 'decimal': return described(z.number())
    case 'boolean': return described(z.boolean())
    case 'tags': case 'people': return described(z.array(z.string()))
    case 'select': return described(f.options?.length ? z.enum(f.options as [string, ...string[]]) : z.string())
    case 'photo': return described(z.string().describe('Attachments are chosen by the owner, never by an assistant.'))
    default: return described(z.string())
  }
}
export function inputSchema(a: ActionDescriptor) {
  const shape = Object.fromEntries(a.fields.map((f) => [f.name, f.required ? fieldSchema(f) : fieldSchema(f).optional()]))
  return z.toJSONSchema(z.object(shape))
}

type Pending = { prepared: Prepared; principal: Principal; at: number; confirmation?: string }
const pending = new Map<string, Pending>()
const ttl = 10 * 60 * 1000

export const contract = {
  version: actionContractVersion,
  /** Authorised actions with their contracts. Descriptors contain no workspace data. */
  async listActions(p: Principal) {
    return allActions.filter((a) => allowed(p, a)).map((a) => ({
      id: a.id, version: a.version, world: a.world, title: a.title, purpose: a.purpose, risk: a.risk, privacy: a.privacy,
      duplicates: a.duplicateRule, undo: a.undoRule, scopes: a.scopes, defaults: a.defaults,
    }))
  },
  async getInputSchema(p: Principal, id: string) {
    return inputSchema(authorised(p, id))
  },
  /** Validation and reference resolution, without a preview. */
  async validateInput(db: WinterDB, p: Principal, id: string, values: Values) {
    authorised(p, id)
    const prepared = await prepare(db, newDraft(id, values, p.kind === 'owner' ? 'user' : 'proposed'))
    return { valid: !prepared.blocked, blocked: prepared.blocked, duplicates: prepared.duplicates.length }
  },
  /** Resolves references through Connected Discovery: restricted records show only their kind. */
  async resolveReferences(db: WinterDB, p: Principal, refs: { table: string; id: string }[]) {
    if (p.kind !== 'owner' && !p.grants.length) throw new CaptureError('denied', 'Not authorised.')
    return (await resolveRefs(db, refs)).map((r) => ({ table: r.ref.table, id: r.ref.id, status: r.status, world: r.world, type: r.type, title: r.title }))
  },
  /** Prepares a read-only preview and returns a token the owner can confirm. */
  async previewAction(db: WinterDB, p: Principal, id: string, values: Values) {
    const action = authorised(p, id)
    const source: Provenance = p.kind === 'owner' ? 'user' : 'proposed'
    const prepared = await prepare(db, newDraft(id, values, source))
    const token = newId()
    pending.set(token, { prepared, principal: p, at: Date.now() })
    return {
      token, action: action.id, confirmation: prepared.confirmation, blocked: prepared.blocked, acknowledge: prepared.acknowledge,
      // Sensitive preview lines are withheld from non-owner principals.
      lines: prepared.lines.map((l) => (l.sensitive && p.kind !== 'owner' ? { ...l, value: 'Hidden' } : l)),
      duplicates: prepared.duplicates.length, notices: prepared.notices,
      inputs: prepared.provenance,
    }
  },
  /** Only the owner confirms. Returns a single-use confirmation for this preview. */
  async confirmAction(p: Principal, token: string) {
    if (p.kind !== 'owner') throw new CaptureError('denied', 'Only the owner can confirm an action.')
    const entry = pending.get(token)
    if (!entry || Date.now() - entry.at > ttl) throw new CaptureError('stale', 'This preview has expired. Prepare it again.')
    entry.confirmation = newId()
    return entry.confirmation
  },
  async executeAction(db: WinterDB, token: string, confirmation: string, acknowledged = false) {
    const entry = pending.get(token)
    if (!entry?.confirmation || entry.confirmation !== confirmation || Date.now() - entry.at > ttl)
      throw new CaptureError('confirmation-required', 'The owner must confirm this preview first.')
    pending.delete(token)
    return commit(db, entry.prepared, { confirmed: true, acknowledged })
  },
  async getResult(db: WinterDB, table: string, id: string) {
    const [r] = await resolveRefs(db, [{ table, id }])
    return r ? { status: r.status, world: r.world, type: r.type, title: r.title, href: r.href } : undefined
  },
}
