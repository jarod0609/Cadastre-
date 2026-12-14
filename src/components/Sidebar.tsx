import { useState } from 'react'
import type { SearchResult } from '../lib/api'
import type { FavoriteParcel, HistoryEntry } from '../lib/storage'
import SearchBar from './SearchBar'

export type Basemap = 'plan' | 'ortho' | 'hybrid'

export interface ActiveCommune {
  code: string
  nom: string
}

interface Props {
  commune: ActiveCommune | null
  basemap: Basemap
  planOpacity: number
  showSections: boolean
  showCommune: boolean
  favorites: FavoriteParcel[]
  history: HistoryEntry[]
  onSearchSelect: (r: SearchResult) => void
  onParcelSearch: (section: string, numero: string) => void
  onBasemapChange: (b: Basemap) => void
  onPlanOpacityChange: (o: number) => void
  onToggleSections: () => void
  onToggleCommune: () => void
  onGoFavorite: (f: FavoriteParcel) => void
  onRemoveFavorite: (f: FavoriteParcel) => void
  onGoHistory: (h: HistoryEntry) => void
  onClearHistory: () => void
  onError: (message: string) => void
}

export default function Sidebar(props: Props) {
  const [parcelInput, setParcelInput] = useState('')
  const parsed = parseParcelRef(parcelInput)

  return (
    <div className="sidebar-inner">
      <SearchBar onSelect={props.onSearchSelect} onError={props.onError} />

      <section className="side-section">
        <h3>Rechercher une parcelle</h3>
        {props.commune ? (
          <>
            <p className="hint">
              Commune active : <strong>{props.commune.nom}</strong>. Format : <code>AB 0123</code>,{' '}
              <code>AB0123</code> ou <code>AB 123</code>.
            </p>
            <form
              className="parcel-form"
              onSubmit={(e) => {
                e.preventDefault()
                if (parsed) props.onParcelSearch(parsed.section, parsed.numero)
              }}
            >
              <input
                value={parcelInput}
                onChange={(e) => setParcelInput(e.target.value)}
                placeholder="Section + numéro"
                aria-label="Section et numéro de parcelle"
              />
              <button type="submit" disabled={!parsed}>
                Chercher
              </button>
            </form>
            {!parsed && parcelInput.trim().length > 0 && (
              <p className="hint error-hint">
                Référence non reconnue. Essayez <code>AB 0123</code>.
              </p>
            )}
          </>
        ) : (
          <p className="hint">Cherchez d'abord une commune ou une adresse ci-dessus.</p>
        )}
      </section>

      <section className="side-section">
        <h3>Calques</h3>
        <div className="radio-row" role="radiogroup" aria-label="Fond de carte">
          <label>
            <input
              type="radio"
              name="basemap"
              checked={props.basemap === 'plan'}
              onChange={() => props.onBasemapChange('plan')}
            />
            Plan cadastral
          </label>
          <label>
            <input
              type="radio"
              name="basemap"
              checked={props.basemap === 'ortho'}
              onChange={() => props.onBasemapChange('ortho')}
            />
            Satellite
          </label>
          <label>
            <input
              type="radio"
              name="basemap"
              checked={props.basemap === 'hybrid'}
              onChange={() => props.onBasemapChange('hybrid')}
            />
            Plan + satellite
          </label>
        </div>
        {props.basemap === 'hybrid' && (
          <label className="range-row">
            Transparence du plan
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={props.planOpacity}
              onChange={(e) => props.onPlanOpacityChange(Number(e.target.value))}
            />
          </label>
        )}
        <label className="check-row">
          <input type="checkbox" checked={props.showSections} onChange={props.onToggleSections} />
          Limites de sections
        </label>
        <label className="check-row">
          <input type="checkbox" checked={props.showCommune} onChange={props.onToggleCommune} />
          Limite communale
        </label>
      </section>

      <section className="side-section">
        <h3>Favoris ({props.favorites.length})</h3>
        {props.favorites.length === 0 ? (
          <p className="hint">Sélectionnez une parcelle puis ajoutez-la aux favoris.</p>
        ) : (
          <ul className="list">
            {props.favorites.map((f) => (
              <li key={`${f.codeInsee}-${f.section}-${f.numero}`}>
                <button type="button" className="list-go" onClick={() => props.onGoFavorite(f)}>
                  ★ {f.label}
                </button>
                <button
                  type="button"
                  className="list-remove"
                  aria-label={`Retirer ${f.label} des favoris`}
                  onClick={() => props.onRemoveFavorite(f)}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="side-section">
        <h3>
          Historique{' '}
          {props.history.length > 0 && (
            <button type="button" className="link-btn" onClick={props.onClearHistory}>
              effacer
            </button>
          )}
        </h3>
        {props.history.length === 0 ? (
          <p className="hint">Vos recherches récentes apparaîtront ici.</p>
        ) : (
          <ul className="list">
            {props.history.slice(0, 10).map((h) => (
              <li key={`${h.at}-${h.label}`}>
                <button type="button" className="list-go" onClick={() => props.onGoHistory(h)}>
                  🕘 {h.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export function parseParcelRef(input: string): { section: string; numero: string } | null {
  const s = input.trim().toUpperCase()
  if (!s) return null
  const spaced = s.match(/^(\S+)\s+(\S+)$/)
  if (spaced) return { section: spaced[1], numero: spaced[2] }
  const glued = s.match(/^([A-Z]+)(\d+)$/)
  if (glued) return { section: glued[1], numero: glued[2] }
  return null
}
