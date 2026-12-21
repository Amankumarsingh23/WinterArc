import { canvasBlob } from '../../core/attachments'

/**
 * One side of a keepsake as a PNG, made on this device. The sheet is drawn by the browser from a copy that holds
 * its own typefaces and pictures. Photographs are redrawn, so a camera's date, place and model never travel with
 * the file. Only the shareable copy offers this.
 */
const dataUrl = (blob: Blob) => new Promise<string>((done, fail) => {
  const reader = new FileReader()
  reader.onload = () => done(String(reader.result))
  reader.onerror = () => fail(reader.error ?? Error('The file could not be read.'))
  reader.readAsDataURL(blob)
})
async function sheetRules(scope: string) {
  const used = new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => [f.family, f.weight, f.style, f.unicodeRange].join('|').replace(/["'\s]/g, '').toLowerCase()))
  const rules: string[] = [], fonts: Promise<string>[] = []
  for (const sheet of document.styleSheets)
    for (const rule of sheet.cssRules) {
      if (rule instanceof CSSStyleRule && rule.selectorText.includes(scope)) rules.push(rule.cssText)
      if (rule instanceof CSSFontFaceRule) {
        const s = rule.style, get = (name: string) => s.getPropertyValue(name)
        const name = [get('font-family'), get('font-weight'), get('font-style') || 'normal', get('unicode-range') || 'U+0-10FFFF'].join('|').replace(/["'\s]/g, '').toLowerCase()
        const url = get('src').match(/url\(["']?([^"')]+)["']?\)/)?.[1]
        if (!url || !used.has(name)) continue
        fonts.push(fetch(new URL(url, sheet.href ?? document.baseURI)).then((r) => r.blob()).then(dataUrl)
          .then((src) => `@font-face{font-family:${get('font-family')};font-weight:${get('font-weight')};font-style:${get('font-style') || 'normal'};src:url(${src})${get('unicode-range') ? ';unicode-range:' + get('unicode-range') : ''}}`))
      }
    }
  return (await Promise.all(fonts)).join('') + rules.join('')
}
function redraw(img: HTMLImageElement, scale: number) {
  const width = Math.min(img.naturalWidth, Math.round(img.clientWidth * scale)), height = Math.round((width * img.naturalHeight) / img.naturalWidth)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(img, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', 0.92)
}
/** A picture inside a drawing is drawn again as well. `from` is what the page shows, already decoded by the browser. */
async function redrawArt(el: SVGImageElement, scale: number) {
  const img = new Image()
  img.src = el.href.baseVal
  await img.decode()
  const box = el.getBBox(), f = Math.min(1, (Math.max(box.width, box.height) * scale * 1.3) / Math.max(img.naturalWidth, img.naturalHeight)), canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * f))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * f))
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  // Ink has a clear ground, which a JPEG would fill with black.
  return canvas.toDataURL('image/png')
}
/** `scope` is the class prefix whose style rules the sheet needs. */
export async function sheetImage(sheet: HTMLElement, scale: number, scope = '.ka'): Promise<Blob> {
  await document.fonts.ready
  const images = Array.from(sheet.querySelectorAll('img'))
  await Promise.all(images.map((img) => img.decode()))
  const width = sheet.offsetWidth, height = sheet.offsetHeight
  const copy = sheet.cloneNode(true) as HTMLElement
  copy.style.transform = 'none'
  copy.querySelectorAll('img').forEach((img, i) => { img.src = redraw(images[i], scale) })
  const art = await Promise.all(Array.from(sheet.querySelectorAll<SVGImageElement>('svg image'), (el) => redrawArt(el, scale)))
  copy.querySelectorAll('svg image').forEach((el, i) => el.setAttribute('href', art[i]))
  const css = document.createElement('style')
  css.textContent = await sheetRules(scope)
  copy.prepend(css)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}"><foreignObject width="${width}" height="${height}">${new XMLSerializer().serializeToString(copy)}</foreignObject></svg>`
  const picture = new Image()
  picture.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await picture.decode()
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext('2d')!.drawImage(picture, 0, 0)
  return canvasBlob(canvas, 'image/png')
}
