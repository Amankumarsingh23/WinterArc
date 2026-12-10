export const newId = () => crypto.randomUUID()
export function stampRow(
  id: string = newId(),
  created = new Date().toISOString(),
) {
  return { id, created, updated: new Date().toISOString() }
}
