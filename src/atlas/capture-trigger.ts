/**
 * Opens Universal Capture from anywhere (Atlas Home, the command palette, a world) without loading it
 * up front. `GlobalCapture` listens for the event and lazily loads the capture desk.
 */
export type CaptureRequest = { action?: string; values?: Record<string, unknown> }

export const captureEvent = 'atlas:capture'

export function openCapture(request: CaptureRequest = {}) {
  window.dispatchEvent(new CustomEvent<CaptureRequest>(captureEvent, { detail: request }))
}
