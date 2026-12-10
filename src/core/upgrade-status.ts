const blockedConnections = new Set<object>()
const listeners = new Set<() => void>()

export function setUpgradeBlocked(connection: object, blocked: boolean) {
  if (blocked) blockedConnections.add(connection)
  else blockedConnections.delete(connection)
  for (const notify of listeners) notify()
}

export function subscribeToUpgradeStatus(notify: () => void) {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}

export const isUpgradeBlocked = () => blockedConnections.size > 0
