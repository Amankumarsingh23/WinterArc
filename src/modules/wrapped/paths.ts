/** Addresses inside Life Wrapped. Other parts of Atlas link here without loading any of it. */
export const wrappedRoot = '/atlas/wrapped'
export const bookPath = (id: string) => wrappedRoot + '/book/' + encodeURIComponent(id)
export const draftPath = (id: string) => wrappedRoot + '/draft/' + encodeURIComponent(id)
export const sharePath = (id: string) => wrappedRoot + '/share/' + encodeURIComponent(id)
/** `view` is the presentation: the Journey has none. A birthday stays in the address and is never stored. */
export const periodPath = (view: '' | 'almanac' | 'studio' | 'compare', kind: string, key: string, born = '') => [wrappedRoot, view, kind, encodeURIComponent(key)].filter(Boolean).join('/') + (born ? '?born=' + born : '')
