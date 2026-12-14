/**
 * Resolves a public asset path against Vite's configured BASE_URL so assets
 * work both at root (/) and under a GitHub Pages repository subpath (/repo/).
 */
export function assetUrl(path: string): string {
  if (!path) return path
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(path)) {
    return path
  }
  const base = import.meta.env.BASE_URL || '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  const cleaned = path.replace(/^\.?\//, '')
  return `${normalizedBase}${cleaned}`
}
