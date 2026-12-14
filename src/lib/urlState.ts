export interface MapUrlState {
  lat: number
  lng: number
  zoom: number
  basemap?: 'plan' | 'ortho' | 'hybrid'
  opacity?: number
}

export function parseMapState(hash: string): Partial<MapUrlState> {
  const state: Partial<MapUrlState> = {}
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const c = params.get('c')
  if (c) {
    const [lat, lng, zoom] = c.split(',').map(Number)
    if (Number.isFinite(lat) && Number.isFinite(lng) && Number.isFinite(zoom)) {
      state.lat = lat
      state.lng = lng
      state.zoom = zoom
    }
  }
  const b = params.get('b')
  if (b === 'plan' || b === 'ortho' || b === 'hybrid') state.basemap = b
  const o = params.get('o')
  if (o !== null && Number.isFinite(Number(o))) state.opacity = Math.min(1, Math.max(0, Number(o)))
  return state
}

export function serializeMapState(state: MapUrlState): string {
  const params = new URLSearchParams()
  params.set('c', `${state.lat.toFixed(6)},${state.lng.toFixed(6)},${Math.round(state.zoom)}`)
  params.set('b', state.basemap ?? 'plan')
  if (state.basemap === 'hybrid') params.set('o', String(state.opacity ?? 0.7))
  return `#${params.toString()}`
}
