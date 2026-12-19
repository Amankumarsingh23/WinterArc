import { readFile } from 'node:fs/promises'

/** The size of a PNG, and whether it carries text, EXIF or time chunks beside its picture. */
export const PNG = {
  async read(path: string) {
    const bytes = await readFile(path)
    const chunks: string[] = []
    for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at)) chunks.push(bytes.toString('latin1', at + 4, at + 8))
    return { bytes, width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), text: chunks.some((c) => ['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME'].includes(c)) }
  },
}
