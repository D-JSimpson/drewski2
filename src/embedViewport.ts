/** Square pixel size for the chess canvas inside an MCEF browser viewport. */
export function readEmbedViewportSize(): number {
  const w = document.documentElement.clientWidth
  const h = document.documentElement.clientHeight
  if (w <= 0 || h <= 0) {
    return 512
  }
  return Math.max(64, Math.floor(Math.min(w, h)))
}
