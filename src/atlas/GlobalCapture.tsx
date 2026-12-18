import { lazy, Suspense, useEffect, useState } from 'react'
import { captureEvent, type CaptureRequest } from './capture-trigger'

const CaptureDialog = lazy(() => import('../modules/capture/CaptureDialog'))

/** Mounts the Universal Capture desk on request. Nothing capture-related loads before it is opened. */
export function GlobalCapture() {
  const [request, setRequest] = useState<CaptureRequest & { key: number }>()
  useEffect(() => {
    const open = (event: Event) => setRequest({ ...(event as CustomEvent<CaptureRequest>).detail, key: Date.now() })
    window.addEventListener(captureEvent, open)
    return () => window.removeEventListener(captureEvent, open)
  }, [])
  return request ? (
    <Suspense fallback={null}>
      <CaptureDialog key={request.key} action={request.action} values={request.values} close={() => setRequest(undefined)} />
    </Suspense>
  ) : null
}
