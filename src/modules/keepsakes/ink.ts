import { useEffect, useState } from 'react'
import { canvasBlob } from '../../core/attachments'
import type { Plates } from '../press/photos'

/**
 * A photograph printed in the colours of the engravings: four inks, and ruled lines that grow thicker in the
 * shadows. It is worked out on this device each time the page opens. Nothing is stored, and the photograph in
 * Memory Lane is not touched.
 */
const tones: [number, [number, number, number]][] = [[0, [29, 43, 58]], [0.3, [47, 102, 114]], [0.55, [206, 150, 92]], [0.78, [240, 214, 170]], [1, [250, 243, 228]]]
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
/** The colour of each of 256 shades, and how much of each line is dark there. */
const inks = Array.from({ length: 256 }, (_, i) => {
  const l = i / 255, n = Math.max(1, tones.findIndex(([at]) => at >= l)), [a, from] = tones[n - 1], [b, to] = tones[n], t = (l - a) / (b - a)
  return { colour: from.map((v, c) => v + (to[c] - v) * t), line: clamp((0.82 - l) * 0.85) * 0.8 }
})
/** Changes the pixels in place. Shades are stretched first, so that a pale or a dark picture still has both. */
export function inkPixels(data: Uint8ClampedArray, width: number, height: number) {
  const shade = new Uint8Array(width * height), count = new Uint32Array(256)
  for (let i = 0; i < shade.length; i++) count[(shade[i] = Math.round(data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114))]++
  const limit = (share: number) => { let sum = 0, v = 0; while (v < 255 && (sum += count[v]) < shade.length * share) v++; return v }
  const low = limit(0.02), span = Math.max(40, limit(0.98) - low), gap = Math.max(3, Math.max(width, height) / 210)
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i++) {
      const { colour, line } = inks[Math.round(clamp((shade[i] - low) / span) * 255)]
      const away = Math.abs((((y + Math.sin(x / (gap * 9)) * gap * 0.45) / gap) % 1 + 1) % 1 - 0.5) * 2
      const dark = clamp((line - away) * gap * 0.5 + 0.5) * (line > 0.02 ? 0.72 : 0)
      data[i * 4] = colour[0] + (35 - colour[0]) * dark
      data[i * 4 + 1] = colour[1] + (54 - colour[1]) * dark
      data[i * 4 + 2] = colour[2] + (66 - colour[2]) * dark
    }
}
async function inkPicture(url: string): Promise<string> {
  const image = new Image()
  image.src = url
  await image.decode()
  const scale = Math.min(1, 1500 / Math.max(image.naturalWidth, image.naturalHeight)), canvas = document.createElement('canvas')
  canvas.width = Math.round(image.naturalWidth * scale)
  canvas.height = Math.round(image.naturalHeight * scale)
  const pen = canvas.getContext('2d')!
  pen.drawImage(image, 0, 0, canvas.width, canvas.height)
  const picture = pen.getImageData(0, 0, canvas.width, canvas.height)
  inkPixels(picture.data, canvas.width, canvas.height)
  pen.putImageData(picture, 0, 0)
  return URL.createObjectURL(await canvasBlob(canvas, 'image/png'))
}
/** Addresses of the inked pictures, in the same order. Undefined until all are ready; a page is never half inked. */
function useInkedUrls(urls: readonly string[], on: boolean): readonly string[] | undefined {
  const key = on ? urls.join('\n') : ''
  const [made, set] = useState<{ key: string; list: string[] }>()
  useEffect(() => {
    if (!key) return
    let left = false
    const list: string[] = [], made: string[] = []
    void (async () => {
      for (const url of key.split('\n')) {
        // A picture that cannot be inked is shown as it is.
        const inked = await inkPicture(url).catch(() => '')
        if (left) { if (inked) URL.revokeObjectURL(inked); return }
        if (inked) made.push(inked)
        list.push(inked || url)
      }
      set({ key, list })
    })()
    return () => { left = true; made.forEach((url) => URL.revokeObjectURL(url)) }
  }, [key])
  return !on || !urls.length ? urls : made?.key === key ? made.list : undefined
}
export function useInkedPlates(plates: Plates | undefined, on: boolean): Plates | undefined {
  const all = [...(plates ?? [])], found = all.flatMap(([, p]) => (p ? [p.url] : [])), urls = useInkedUrls(found, on)
  if (!plates || !on) return plates
  return urls && new Map(all.map(([id, p]) => [id, p && { ...p, url: urls[found.indexOf(p.url)] }]))
}
export const useInked = (url: string | undefined, on: boolean) => useInkedUrls(url ? [url] : [], on)?.[0]
