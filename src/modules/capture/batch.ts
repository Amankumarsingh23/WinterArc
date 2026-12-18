import type { WinterDB } from '../../core/database'
import { commit, prepare, type Draft } from './engine'
import { CaptureError, type Receipt } from './kernel'

export type BatchResult = { draft: Draft; state: 'saved' | 'failed' | 'needs-confirmation' | 'blocked'; receipt?: Receipt; message?: string }

/**
 * Saves several prepared activities. Each runs in its own transaction: there is no cross-world
 * atomicity, so every entry reports its own outcome. Retrying the same drafts is safe, because a
 * saved draft is found by its ID and reported as already saved instead of being written again.
 * Entries that need confirmation are saved only when the owner confirmed that entry.
 */
export async function runBatch(db: WinterDB, drafts: Draft[], options: { confirmed: Set<string>; acknowledged?: Set<string> }): Promise<BatchResult[]> {
  const results: BatchResult[] = []
  for (const draft of drafts) {
    try {
      const prepared = await prepare(db, draft)
      if (prepared.confirmation === 'explicit' && !options.confirmed.has(draft.id)) {
        results.push({ draft, state: 'needs-confirmation', message: 'Confirm this entry before saving.' })
        continue
      }
      const receipt = await commit(db, prepared, { confirmed: options.confirmed.has(draft.id) || prepared.confirmation !== 'explicit', acknowledged: options.acknowledged?.has(draft.id) })
      results.push({ draft, state: 'saved', receipt })
    } catch (e) {
      const code = e instanceof CaptureError ? e.code : 'failed'
      results.push({ draft, state: code === 'blocked' ? 'blocked' : code === 'confirmation-required' ? 'needs-confirmation' : 'failed', message: (e as Error).message })
    }
  }
  return results
}
