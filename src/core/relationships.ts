import { keys, type Data, type Row } from './database'

export function scope(data: Data, arcId: string): Data {
  return {
    ...data,
    ...Object.fromEntries(
      keys
        .filter((k) => k !== 'arcs' && k !== 'settings')
        .map((k) => [
          k,
          data[k].filter((row) => 'arcId' in row && row.arcId === arcId),
        ]),
    ),
  }
}
export const problemKey = (r: Row<'dsa'>) =>
  [r.platform?.trim().toLowerCase(), r.title?.trim().toLowerCase()].join(':')
