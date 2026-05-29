/** Square pixel size for the chess canvas inside an MCEF browser viewport. */
export function readEmbedViewportSize(root?: HTMLElement | null): number {
  const el = root ?? document.documentElement
  const w = el.clientWidth
  const h = el.clientHeight
  if (w <= 0 || h <= 0) {
    return 512
  }
  return Math.max(64, Math.floor(Math.min(w, h)))
}
