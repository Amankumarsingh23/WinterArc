import { lazy, Suspense } from 'react'

const Panel = lazy(() => import('../modules/discover/Connections'))

/**
 * Connected records for one canonical record (Phase 6B). The panel's code and the derived indexes it
 * reads load only when a detail screen shows it, and it computes nothing until scrolled into view.
 * `editable` lets the panel add and remove links; screens with their own open edit form leave it off,
 * so the panel never races the form's unsaved copy of the same record.
 */
export function ConnectionsPanel({ table, id, editable = false, title }: { table: string; id: string; editable?: boolean; title?: string }) {
  return (
    <Suspense fallback={null}>
      <Panel table={table} id={id} editable={editable} title={title} />
    </Suspense>
  )
}
