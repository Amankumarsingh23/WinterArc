export const workspaceName = (demo: boolean) =>
  demo ? 'WinterArcDemo' : 'WinterArc'
export const demoWorkspaceKey = 'winter-arc-demo'

export function isDemoWorkspace() {
  try {
    return localStorage.getItem(demoWorkspaceKey) === '1'
  } catch {
    return false
  }
}
