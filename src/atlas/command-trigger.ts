export function openCommandPalette() {
  window.dispatchEvent(new Event('atlas:commands'))
}
