export type Picture = { id: string; image: Blob; thumbnail: Blob }

export const pictureKey = (kind: 'memory' | 'letter', id: string) =>
  kind + '/' + id
