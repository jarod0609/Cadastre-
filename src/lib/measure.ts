export type LatLngTuple = [number, number]

const EARTH_RADIUS = 6371008.8

export function haversine(a: LatLngTuple, b: LatLngTuple): number {
  const rad = Math.PI / 180
  const dLat = (b[0] - a[0]) * rad
  const dLng = (b[1] - a[1]) * rad
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(s))
}

export function pathLength(points: LatLngTuple[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) total += haversine(points[i - 1], points[i])
  return total
}

export function polygonArea(points: LatLngTuple[]): number {
  const n = points.length
  if (n < 3) return 0
  let total = 0
  for (let i = 0; i < n; i++) {
    const [lat1, lng1] = points[i]
    const [lat2, lng2] = points[(i + 1) % n]
    total +=
      ((lng2 - lng1) * Math.PI) / 180 *
      (2 + Math.sin((lat1 * Math.PI) / 180) + Math.sin((lat2 * Math.PI) / 180))
  }
  return Math.abs((total * EARTH_RADIUS * EARTH_RADIUS) / 2)
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${meters.toFixed(meters < 10 ? 2 : 1)} m`
  return `${(meters / 1000).toFixed(3)} km`
}

export function formatArea(m2: number): string {
  if (m2 < 10000) return `${m2.toFixed(m2 < 10 ? 2 : 0)} m²`
  return `${(m2 / 10000).toFixed(4)} ha`
}
