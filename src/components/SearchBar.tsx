import { useEffect, useRef, useState } from 'react'
import { searchPlaces, type SearchResult } from '../lib/api'

interface Props {
  onSelect: (result: SearchResult) => void
  onError: (message: string) => void
}

export default function SearchBar({ onSelect, onError }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      setLoading(false)
      return
    }
    setLoading(true)
    const timer = setTimeout(async () => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      try {
        const found = await searchPlaces(q, controller.signal)
        setResults(found)
        setOpen(true)
        setLoading(false)
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        setLoading(false)
        setResults([])
        onError('Recherche indisponible : vérifiez votre connexion.')
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [query, onError])

  function choose(result: SearchResult) {
    setQuery(result.label)
    setOpen(false)
    setResults([])
    onSelect(result)
  }

  return (
    <div className="searchbar">
      <span className="searchbar-icon" aria-hidden="true">
        {loading ? '…' : '🔍'}
      </span>
      <input
        type="search"
        placeholder="Adresse, commune, lieu-dit…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => results.length > 0 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results.length > 0) choose(results[0])
          if (e.key === 'Escape') setOpen(false)
        }}
        aria-label="Rechercher une adresse ou une commune"
      />
      {open && results.length > 0 && (
        <ul className="searchbar-results" role="listbox">
          {results.map((r) => (
            <li key={`${r.label}-${r.lat}-${r.lng}`}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(r)}>
                <strong>{r.label}</strong>
                <small>{r.detail}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
