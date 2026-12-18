import { parsePath } from 'react-router-dom'

/**
 * The query in the address now, read the way the router reads it. The router redraws a little after the address
 * changes, and both `params` and the `p` in `setParams((p) => …)` are the drawn ones. A setter that keeps the other
 * filters must start from these instead, or a quick second change undoes the first.
 */
export const liveParams = () => new URLSearchParams(parsePath(window.location.hash.slice(1)).search)
