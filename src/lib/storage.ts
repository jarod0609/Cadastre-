import type { ParcelFeature, SearchResult } from './api'

const FAV_KEY = 'cadastreplus.favorites'
const HISTORY_KEY = 'cadastreplus.history'
const THEME_KEY = 'cadastreplus.theme'

export interface FavoriteParcel {
  codeInsee: string
  section: string
  numero: string
  label: string
}

export interface HistoryEntry {
  label: string
  lat: number
  lng: number
  zoom: number
  at: number
}

function read<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function write<T>(key: string, value: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* quota or private mode: ignore */
  }
}

export function loadFavorites(): FavoriteParcel[] {
  return read<FavoriteParcel>(FAV_KEY)
}

export function saveFavorites(favorites: FavoriteParcel[]): void {
  write(FAV_KEY, favorites)
}

export function loadHistory(): HistoryEntry[] {
  return read<HistoryEntry>(HISTORY_KEY)
}

export function pushHistory(entry: Omit<HistoryEntry, 'at'>): HistoryEntry[] {
  const list = loadHistory().filter(
    (e) => !(e.label === entry.label && e.lat === entry.lat && e.lng === entry.lng),
  )
  const next = [{ ...entry, at: Date.now() }, ...list].slice(0, 20)
  write(HISTORY_KEY, next)
  return next
}

export function clearHistory(): void {
  write(HISTORY_KEY, [])
}

export function loadTheme(): 'light' | 'dark' {
  return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* ignore */
  }
}

export function parcelToRef(parcel: ParcelFeature): FavoriteParcel | null {
  const { code_insee: codeInsee, section, numero } = parcel.properties
  if (!codeInsee || !section || !numero) return null
  return { codeInsee, section, numero, label: `${section} ${numero}` }
}

export function resultToHistory(r: SearchResult): Omit<HistoryEntry, 'at'> {
  return { label: r.label, lat: r.lat, lng: r.lng, zoom: r.zoom }
}
