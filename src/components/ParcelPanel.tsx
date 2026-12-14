import type { ParcelProperties } from '../lib/api'
import { formatArea } from '../lib/measure'

interface Props {
  parcel: {
    properties: ParcelProperties
    geometry: GeoJSON.Geometry
  }
  isFavorite: boolean
  onToggleFavorite: () => void
  onClose: () => void
  onExportGeoJSON: () => void
  onExportCSV: () => void
}

export default function ParcelPanel({
  parcel,
  isFavorite,
  onToggleFavorite,
  onClose,
  onExportGeoJSON,
  onExportCSV,
}: Props) {
  const p = parcel.properties
  return (
    <section className="panel parcel-panel" aria-label="Fiche parcelle">
      <header className="panel-header">
        <h2>Parcelle {p.section ?? '?'} {p.numero ?? '?'}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
          ✕
        </button>
      </header>
      <dl className="kv">
        <dt>Commune</dt>
        <dd>{p.commune ?? p.code_insee ?? '—'}</dd>
        <dt>Code INSEE</dt>
        <dd>{p.code_insee ?? '—'}</dd>
        <dt>Section</dt>
        <dd>{p.section ?? '—'}</dd>
        <dt>Numéro</dt>
        <dd>{p.numero ?? '—'}</dd>
        <dt>Contenance DGFiP</dt>
        <dd>
          {typeof p.contenance === 'number' && p.contenance > 0
            ? formatArea(p.contenance)
            : 'non renseignée'}
        </dd>
      </dl>
      <div className="panel-actions">
        <button type="button" onClick={onToggleFavorite}>
          {isFavorite ? '★ Retirer des favoris' : '☆ Ajouter aux favoris'}
        </button>
        <button type="button" onClick={onExportGeoJSON}>
          GeoJSON
        </button>
        <button type="button" onClick={onExportCSV}>
          CSV
        </button>
      </div>
    </section>
  )
}
