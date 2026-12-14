const BAN = 'https://api-adresse.data.gouv.fr/search'
const GEO_API = 'https://geo.api.gouv.fr'
const APICARTO = 'https://apicarto.ign.fr/api/cadastre'

async function getJSON<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`HTTP ${res.status} sur ${url.split('?')[0]}`)
  return res.json() as Promise<T>
}

export interface SearchResult {
  label: string
  detail: string
  lat: number
  lng: number
  zoom: number
  communeCode?: string
  communeName?: string
}

export interface Commune {
  code: string
  nom: string
}

export interface ParcelProperties {
  id?: string
  commune?: string
  code_insee?: string
  feuille?: number
  section?: string
  numero?: string
  contenance?: number
}

export interface ParcelFeature {
  type: 'Feature'
  geometry: GeoJSON.Geometry
  properties: ParcelProperties
}

export function parcelLabel(p: ParcelFeature): string {
  const props = p.properties
  const commune = props.commune || props.code_insee || 'commune ?'
  return `${props.section ?? '?'} ${props.numero ?? '?'} — ${commune}`
}

export async function searchPlaces(q: string, signal?: AbortSignal): Promise<SearchResult[]> {
  const query = q.trim()
  if (query.length < 2) return []
  const [addrRes, comRes] = await Promise.allSettled([
    getJSON<BanResponse>(
      `${BAN}/?q=${encodeURIComponent(query)}&limit=6&autocomplete=1`,
      signal,
    ),
    getJSON<GeoCommune[]>(
      `${GEO_API}/communes?nom=${encodeURIComponent(query)}&fields=nom,code,centre,codesPostaux&format=json`,
      signal,
    ),
  ])
  const results: SearchResult[] = []
  if (comRes.status === 'fulfilled') {
    for (const c of comRes.value.slice(0, 4)) {
      const lon = c.centre?.coordinates?.[0]
      const lat = c.centre?.coordinates?.[1]
      if (typeof lat === 'number' && typeof lon === 'number') {
        results.push({
          label: c.nom,
          detail: `Commune · ${c.code}`,
          lat,
          lng: lon,
          zoom: 14,
          communeCode: c.code,
          communeName: c.nom,
        })
      }
    }
  }
  if (addrRes.status === 'fulfilled') {
    for (const f of addrRes.value.features) {
      results.push({
        label: f.properties.label,
        detail: f.properties.type === 'municipality' ? 'Commune' : 'Adresse',
        lat: f.geometry.coordinates[1],
        lng: f.geometry.coordinates[0],
        zoom: f.properties.type === 'municipality' ? 14 : 18,
        communeCode: f.properties.citycode,
        communeName: f.properties.city,
      })
    }
  }
  return results
}

interface BanResponse {
  features: {
    geometry: { coordinates: [number, number] }
    properties: { label: string; type: string; citycode?: string; city?: string }
  }[]
}

interface GeoCommune {
  code: string
  nom: string
  centre?: { coordinates: [number, number] }
}

export async function getCommuneContour(code: string): Promise<GeoJSON.Feature> {
  return getJSON<GeoJSON.Feature>(
    `${GEO_API}/communes/${code}?format=geojson&geometry=contour`,
  )
}

export async function getSections(codeInsee: string): Promise<GeoJSON.FeatureCollection> {
  return getJSON<GeoJSON.FeatureCollection>(
    `${APICARTO}/section?code_insee=${encodeURIComponent(codeInsee)}`,
  )
}

export async function getParcelByRef(
  codeInsee: string,
  section: string,
  numero: string,
): Promise<ParcelFeature | null> {
  const fc = await getJSON<GeoJSON.FeatureCollection>(
    `${APICARTO}/parcelle?code_insee=${encodeURIComponent(codeInsee)}&section=${encodeURIComponent(section)}&numero=${encodeURIComponent(numero)}`,
  )
  const feature = fc.features[0]
  return feature ? (feature as unknown as ParcelFeature) : null
}

export function pointBufferPolygon(lat: number, lng: number, halfMeters = 6): GeoJSON.Polygon {
  const dLat = halfMeters / 111320
  const dLng = halfMeters / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)))
  const ring: [number, number][] = [
    [lng - dLng, lat - dLat],
    [lng + dLng, lat - dLat],
    [lng + dLng, lat + dLat],
    [lng - dLng, lat + dLat],
    [lng - dLng, lat - dLat],
  ]
  return { type: 'Polygon', coordinates: [ring] }
}

export async function getParcelAt(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<ParcelFeature | null> {
  const geom = pointBufferPolygon(lat, lng)
  const url = `${APICARTO}/parcelle?geom=${encodeURIComponent(JSON.stringify(geom))}`
  const fc = await getJSON<GeoJSON.FeatureCollection>(url, signal)
  const feature = fc.features[0]
  return feature ? (feature as unknown as ParcelFeature) : null
}
