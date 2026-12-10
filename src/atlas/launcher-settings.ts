import { destinations, type DestinationId } from './destinations'

export type LauncherSettings = {
  hidden: DestinationId[]
  favourites: DestinationId[]
}
const storageKey = 'atlas.launcher.v1'
const ids = new Set<string>(destinations.map((destination) => destination.id))
const defaults: LauncherSettings = {
  hidden: [],
  favourites: ['winter', 'library', 'memories'],
}

function knownIds(value: unknown) {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (id): id is DestinationId => typeof id === 'string' && ids.has(id),
          ),
        ),
      ]
    : []
}

export function decodeLauncherSettings(raw: string | null): LauncherSettings {
  if (!raw) return defaults
  try {
    const settings = JSON.parse(raw) as Partial<LauncherSettings> | null
    if (!settings) return defaults
    return {
      hidden: knownIds(settings.hidden),
      favourites: knownIds(settings.favourites),
    }
  } catch {
    return defaults
  }
}

export function readLauncherSettings() {
  try {
    return decodeLauncherSettings(localStorage.getItem(storageKey))
  } catch {
    return defaults
  }
}

export function writeLauncherSettings(settings: LauncherSettings) {
  localStorage.setItem(storageKey, JSON.stringify(settings))
}
