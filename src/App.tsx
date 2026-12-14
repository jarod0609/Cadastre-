import { useCallback, useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import html2canvas from 'html2canvas'
import {
  getCommuneContour,
  getParcelAt,
  getParcelByRef,
  getSections,
  parcelLabel,
  type ParcelFeature,
  type SearchResult,
} from './lib/api'
import { downloadBlob, downloadText } from './lib/download'
import { formatArea, formatDistance, pathLength, polygonArea } from './lib/measure'
import {
  clearHistory,
  loadFavorites,
  loadHistory,
  loadTheme,
  parcelToRef,
  pushHistory,
  saveFavorites,
  saveTheme,
  type FavoriteParcel,
  type HistoryEntry,
} from './lib/storage'
import { parseMapState, serializeMapState } from './lib/urlState'
import MeasureBar, { type MeasureMode } from './components/MeasureBar'
import ParcelPanel from './components/ParcelPanel'
import Sidebar, { type ActiveCommune, type Basemap } from './components/Sidebar'

const IGN_WMTS = (layer: string, format: string) =>
  `https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=${layer}&STYLE=normal&FORMAT=${format}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`

export default function App() {
  const mapElRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const planLayerRef = useRef<L.TileLayer | null>(null)
  const orthoLayerRef = useRef<L.TileLayer | null>(null)
  const sectionsLayerRef = useRef<L.LayerGroup | null>(null)
  const communeLayerRef = useRef<L.LayerGroup | null>(null)
  const parcelLayerRef = useRef<L.GeoJSON | null>(null)
  const measureLayerRef = useRef<L.LayerGroup | null>(null)
  const searchMarkerRef = useRef<L.CircleMarker | null>(null)

  const [commune, setCommune] = useState<ActiveCommune | null>(null)
  const [parcel, setParcel] = useState<ParcelFeature | null>(null)
  const [basemap, setBasemap] = useState<Basemap>(() => parseMapState(window.location.hash).basemap ?? 'plan')
  const [planOpacity, setPlanOpacity] = useState<number>(() => parseMapState(window.location.hash).opacity ?? 0.7)
  const [showSections, setShowSections] = useState(false)
  const [showCommune, setShowCommune] = useState(false)
  const [sectionsData, setSectionsData] = useState<GeoJSON.FeatureCollection | null>(null)
  const [communeContour, setCommuneContour] = useState<GeoJSON.Feature | null>(null)
  const [measureMode, setMeasureMode] = useState<MeasureMode>('off')
  const [measurePoints, setMeasurePoints] = useState<[number, number][]>([])
  const [favorites, setFavorites] = useState<FavoriteParcel[]>(() => loadFavorites())
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>(() => loadHistory())
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme())
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const [parcelLoading, setParcelLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const toast = useCallback((message: string) => setToastMsg(message), [])

  useEffect(() => {
    if (!toastMsg) return
    const t = setTimeout(() => setToastMsg(null), 4000)
    return () => clearTimeout(t)
  }, [toastMsg])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    saveTheme(theme)
  }, [theme])

  const basemapRef = useRef(basemap)
  basemapRef.current = basemap
  const planOpacityRef = useRef(planOpacity)
  planOpacityRef.current = planOpacity

  useEffect(() => {
    const container = mapElRef.current
    if (!container || mapRef.current) return
    const initial = parseMapState(window.location.hash)
    const map = L.map(container, {
      center: [initial.lat ?? 46.6, initial.lng ?? 2.4],
      zoom: initial.zoom ?? 6,
      maxZoom: 21,
      zoomControl: true,
    })
    L.control.scale({ imperial: false }).addTo(map)
    map.attributionControl.setPrefix('')
    map.on('moveend', () => {
      const c = map.getCenter()
      window.history.replaceState(
        null,
        '',
        serializeMapState({
          lat: c.lat,
          lng: c.lng,
          zoom: map.getZoom(),
          basemap: basemapRef.current,
          opacity: planOpacityRef.current,
        }),
      )
    })
    map.on('click', (e: L.LeafletMouseEvent) => clickHandlerRef.current(e))
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!planLayerRef.current) {
      planLayerRef.current = L.tileLayer(
        IGN_WMTS('CADASTRALPARCELS.PARCELLAR_EXPRESS', 'image/png'),
        {
          maxNativeZoom: 19,
          maxZoom: 21,
          attribution: 'Plan cadastral © <a href="https://www.ign.fr">IGN</a> / DGFiP',
        },
      )
    }
    if (!orthoLayerRef.current) {
      orthoLayerRef.current = L.tileLayer(
        IGN_WMTS('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg'),
        { maxNativeZoom: 19, maxZoom: 21, attribution: 'Orthophotos © <a href="https://www.ign.fr">IGN</a>' },
      )
    }
    const plan = planLayerRef.current
    const ortho = orthoLayerRef.current
    if (basemap === 'plan') {
      if (!map.hasLayer(plan)) plan.addTo(map)
      if (map.hasLayer(ortho)) map.removeLayer(ortho)
    } else if (basemap === 'ortho') {
      if (!map.hasLayer(ortho)) ortho.addTo(map)
      if (map.hasLayer(plan)) map.removeLayer(plan)
    } else {
      if (!map.hasLayer(ortho)) ortho.addTo(map)
      if (!map.hasLayer(plan)) plan.addTo(map)
      plan.setOpacity(planOpacity)
    }
  }, [basemap, planOpacity])

  useEffect(() => {
    if (!commune || !showSections) return
    let cancelled = false
    getSections(commune.code)
      .then((fc) => {
        if (!cancelled) setSectionsData(fc)
      })
      .catch(() => toast('Impossible de charger les sections cadastrales.'))
    return () => {
      cancelled = true
    }
  }, [commune, showSections, toast])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!sectionsLayerRef.current) sectionsLayerRef.current = L.layerGroup()
    const group = sectionsLayerRef.current
    if (!showSections || !sectionsData) {
      if (map.hasLayer(group)) map.removeLayer(group)
      return
    }
    group.clearLayers()
    L.geoJSON(sectionsData, {
      style: { color: '#7a5cff', weight: 1.4, dashArray: '5 5', fill: false, interactive: true },
    })
      .bindTooltip(
        (layer) =>
          `Section ${(layer as unknown as GeoJSON.Feature).properties?.nom ?? (layer as unknown as GeoJSON.Feature).properties?.label ?? ''}`,
        { sticky: true },
      )
      .eachLayer((l) => group.addLayer(l))
    if (!map.hasLayer(group)) group.addTo(map)
  }, [showSections, sectionsData])

  useEffect(() => {
    if (!commune || !showCommune) return
    let cancelled = false
    getCommuneContour(commune.code)
      .then((f) => {
        if (!cancelled) setCommuneContour(f)
      })
      .catch(() => toast('Impossible de charger la limite communale.'))
    return () => {
      cancelled = true
    }
  }, [commune, showCommune, toast])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!communeLayerRef.current) communeLayerRef.current = L.layerGroup()
    const group = communeLayerRef.current
    if (!showCommune || !communeContour) {
      if (map.hasLayer(group)) map.removeLayer(group)
      return
    }
    group.clearLayers()
    L.geoJSON(communeContour, {
      style: { color: '#c2255c', weight: 2, dashArray: '8 6', fill: false },
    }).eachLayer((l) => group.addLayer(l))
    if (!map.hasLayer(group)) group.addTo(map)
  }, [showCommune, communeContour])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (parcelLayerRef.current) {
      map.removeLayer(parcelLayerRef.current)
      parcelLayerRef.current = null
    }
    if (!parcel) return
    const layer = L.geoJSON(parcel as unknown as GeoJSON.GeoJsonObject, {
      style: { color: '#1565ff', weight: 2.5, fillColor: '#1565ff', fillOpacity: 0.12 },
    }).addTo(map)
    parcelLayerRef.current = layer
  }, [parcel])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!measureLayerRef.current) {
      measureLayerRef.current = L.layerGroup().addTo(map)
    }
    const group = measureLayerRef.current
    group.clearLayers()
    if (measureMode === 'off' || measurePoints.length === 0) return
    measurePoints.forEach((pt, i) => {
      L.circleMarker(pt, {
        radius: 4,
        color: '#e8590c',
        weight: 2,
        fillColor: '#ffffff',
        fillOpacity: 1,
      })
        .bindTooltip(`Point ${i + 1}`)
        .addTo(group)
    })
    if (measureMode === 'distance' && measurePoints.length >= 2) {
      L.polyline(measurePoints, { color: '#e8590c', weight: 3 })
        .bindTooltip(formatDistance(pathLength(measurePoints)), { sticky: true })
        .addTo(group)
    }
    if (measureMode === 'area' && measurePoints.length >= 3) {
      L.polygon(measurePoints, { color: '#e8590c', weight: 2, fillOpacity: 0.15 })
        .bindTooltip(formatArea(polygonArea(measurePoints)), { sticky: true })
        .addTo(group)
    }
  }, [measureMode, measurePoints])

  const selectParcel = useCallback(
    (p: ParcelFeature, fly: boolean) => {
      setParcel(p)
      const layer = L.geoJSON(p as unknown as GeoJSON.GeoJsonObject)
      if (fly) {
        mapRef.current?.flyToBounds(layer.getBounds().pad(0.4), { maxZoom: 19, duration: 0.8 })
      }
      const center = layer.getBounds().getCenter()
      setHistoryEntries(
        pushHistory({
          label: `Parcelle ${parcelLabel(p)}`,
          lat: center.lat,
          lng: center.lng,
          zoom: 18,
        }),
      )
    },
    [],
  )

  const selectParcelAt = useCallback(
    async (lat: number, lng: number) => {
      setParcelLoading(true)
      try {
        const p = await getParcelAt(lat, lng)
        if (p) selectParcel(p, false)
        else toast('Aucune parcelle cadastrale à cet endroit.')
      } catch {
        toast('Impossible de récupérer la parcelle (API cadastre indisponible).')
      } finally {
        setParcelLoading(false)
      }
    },
    [selectParcel, toast],
  )

  const clickHandlerRef = useRef<(e: L.LeafletMouseEvent) => void>(() => {})
  clickHandlerRef.current = (e) => {
    if (measureMode !== 'off') {
      setMeasurePoints((pts) => [...pts, [e.latlng.lat, e.latlng.lng]])
      return
    }
    void selectParcelAt(e.latlng.lat, e.latlng.lng)
  }

  function onSearchSelect(r: SearchResult) {
    const map = mapRef.current
    if (!map) return
    map.flyTo([r.lat, r.lng], r.zoom, { duration: 1 })
    if (searchMarkerRef.current) searchMarkerRef.current.remove()
    searchMarkerRef.current = L.circleMarker([r.lat, r.lng], {
      radius: 7,
      color: '#1565ff',
      weight: 3,
      fillOpacity: 0.3,
    })
      .addTo(map)
      .bindTooltip(r.label)
    if (r.communeCode) {
      setCommune({ code: r.communeCode, nom: r.communeName ?? r.label })
    }
    setHistoryEntries(pushHistory({ label: r.label, lat: r.lat, lng: r.lng, zoom: r.zoom }))
    setSidebarOpen(false)
  }

  async function onParcelSearch(section: string, numero: string) {
    if (!commune) return
    try {
      const p = await getParcelByRef(commune.code, section, numero)
      if (p) {
        selectParcel(p, true)
        setSidebarOpen(false)
      } else {
        toast(`Parcelle ${section} ${numero} introuvable à ${commune.nom}.`)
      }
    } catch {
      toast('Recherche de parcelle impossible (API cadastre indisponible).')
    }
  }

  function toggleFavorite(p: ParcelFeature) {
    const ref = parcelToRef(p)
    if (!ref) {
      toast('Références de la parcelle incomplètes.')
      return
    }
    const key = (f: FavoriteParcel) => `${f.codeInsee}-${f.section}-${f.numero}`
    setFavorites((prev) => {
      const exists = prev.find((f) => key(f) === key(ref))
      const next = exists
        ? prev.filter((f) => key(f) !== key(ref))
        : [{ ...ref, label: parcelLabel(p) }, ...prev]
      saveFavorites(next)
      return next
    })
  }

  async function onGoFavorite(f: FavoriteParcel) {
    try {
      const p = await getParcelByRef(f.codeInsee, f.section, f.numero)
      if (p) {
        selectParcel(p, true)
        setSidebarOpen(false)
      } else {
        toast(`Parcelle ${f.label} introuvable (a-t-elle été renumérotée ?).`)
      }
    } catch {
      toast('Impossible de retrouver cette parcelle.')
    }
  }

  async function exportPNG() {
    const el = mapElRef.current
    if (!el) return
    try {
      toast('Génération du PNG…')
      const canvas = await html2canvas(el, {
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      })
      canvas.toBlob((blob) => {
        if (blob) downloadBlob(`cadastre-${Date.now()}.png`, blob)
        else toast("L'export PNG a échoué.")
      })
    } catch {
      toast("L'export PNG a échoué (tuiles non exportables).")
    }
  }

  function exportParcelGeoJSON(p: ParcelFeature) {
    downloadText(
      `parcelle-${p.properties.code_insee ?? ''}-${p.properties.section ?? ''}-${p.properties.numero ?? ''}.geojson`,
      JSON.stringify(p, null, 2),
      'application/geo+json',
    )
  }

  function exportParcelCSV(p: ParcelFeature) {
    const prop = p.properties
    const rows: [string, unknown][] = [
      ['commune', prop.commune],
      ['code_insee', prop.code_insee],
      ['section', prop.section],
      ['numero', prop.numero],
      ['contenance_m2', prop.contenance],
      ['id', prop.id],
    ]
    const csv = ['champ,valeur', ...rows.map(([k, v]) => `${k},"${String(v ?? '').replace(/"/g, '""')}"`)].join('\n')
    downloadText(
      `parcelle-${prop.code_insee ?? ''}-${prop.section ?? ''}-${prop.numero ?? ''}.csv`,
      csv,
      'text/csv',
    )
  }

  const favoriteKey = parcel ? parcelToRef(parcel) : null
  const isFavorite =
    favoriteKey != null &&
    favorites.some(
      (f) =>
        f.codeInsee === favoriteKey.codeInsee &&
        f.section === favoriteKey.section &&
        f.numero === favoriteKey.numero,
    )

  return (
    <div className="app">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-top">
          <span className="brand">
            Cadastre<span className="brand-plus">+</span>
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Basculer le mode sombre"
            title="Mode sombre / clair"
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <button
            type="button"
            className="icon-btn close-sidebar"
            onClick={() => setSidebarOpen(false)}
            aria-label="Fermer le panneau"
          >
            ✕
          </button>
        </div>
        <Sidebar
          commune={commune}
          basemap={basemap}
          planOpacity={planOpacity}
          showSections={showSections}
          showCommune={showCommune}
          favorites={favorites}
          history={historyEntries}
          onSearchSelect={onSearchSelect}
          onParcelSearch={onParcelSearch}
          onBasemapChange={setBasemap}
          onPlanOpacityChange={setPlanOpacity}
          onToggleSections={() => setShowSections((v) => !v)}
          onToggleCommune={() => setShowCommune((v) => !v)}
          onGoFavorite={onGoFavorite}
          onRemoveFavorite={(f) =>
            setFavorites((prev) => {
              const next = prev.filter(
                (x) => !(x.codeInsee === f.codeInsee && x.section === f.section && x.numero === f.numero),
              )
              saveFavorites(next)
              return next
            })
          }
          onGoHistory={(h) => {
            mapRef.current?.flyTo([h.lat, h.lng], h.zoom, { duration: 1 })
            setSidebarOpen(false)
          }}
          onClearHistory={() => {
            clearHistory()
            setHistoryEntries([])
          }}
          onError={toast}
        />
      </aside>

      <main className="map-wrap">
        <div ref={mapElRef} className={`map ${parcelLoading ? 'loading' : ''}`} />
        <button
          type="button"
          className="open-sidebar"
          onClick={() => setSidebarOpen(true)}
          aria-label="Ouvrir le panneau"
        >
          ☰
        </button>
        <div className="map-actions">
          <button type="button" onClick={exportPNG} title="Exporter la vue en PNG">
            🖼 PNG
          </button>
          <button type="button" onClick={() => window.print()} title="Imprimer / PDF">
            🖨 PDF
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard
                .writeText(window.location.href)
                .then(() => toast('Lien de la vue copié !'))
                .catch(() => toast('Copie impossible sur ce navigateur.'))
            }}
            title="Copier un lien vers cette vue"
          >
            🔗 Partager
          </button>
          <button
            type="button"
            onClick={() => {
              if (!navigator.geolocation) {
                toast('Géolocalisation indisponible.')
                return
              }
              navigator.geolocation.getCurrentPosition(
                (pos) => mapRef.current?.flyTo([pos.coords.latitude, pos.coords.longitude], 18),
                () => toast('Position non disponible.'),
                { enableHighAccuracy: true, timeout: 8000 },
              )
            }}
            title="Me localiser"
          >
            📍
          </button>
        </div>
        <MeasureBar
          mode={measureMode}
          points={measurePoints}
          onModeChange={(m) => {
            setMeasureMode(m)
            if (m === 'off') setMeasurePoints([])
          }}
          onClear={() => setMeasurePoints([])}
        />
        {parcel && (
          <ParcelPanel
            parcel={parcel}
            isFavorite={isFavorite}
            onToggleFavorite={() => toggleFavorite(parcel)}
            onClose={() => setParcel(null)}
            onExportGeoJSON={() => exportParcelGeoJSON(parcel)}
            onExportCSV={() => exportParcelCSV(parcel)}
          />
        )}
        {toastMsg && <div className="toast">{toastMsg}</div>}
      </main>
    </div>
  )
}
