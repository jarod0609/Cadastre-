import { formatArea, formatDistance, pathLength, polygonArea } from '../lib/measure'

export type MeasureMode = 'off' | 'distance' | 'area'

interface Props {
  mode: MeasureMode
  points: [number, number][]
  onModeChange: (mode: MeasureMode) => void
  onClear: () => void
}

export default function MeasureBar({ mode, points, onModeChange, onClear }: Props) {
  const length = points.length
  const closed = mode === 'area' && length >= 3
  const readout =
    mode === 'distance' && length >= 2
      ? formatDistance(pathLength(points))
      : closed
        ? formatArea(polygonArea(points))
        : null

  return (
    <div className="measure-bar" role="toolbar" aria-label="Outils de mesure">
      <button
        type="button"
        className={mode === 'distance' ? 'active' : ''}
        onClick={() => onModeChange(mode === 'distance' ? 'off' : 'distance')}
        title="Mesurer une distance : cliquez pour poser des points"
      >
        📏 Distance
      </button>
      <button
        type="button"
        className={mode === 'area' ? 'active' : ''}
        onClick={() => onModeChange(mode === 'area' ? 'off' : 'area')}
        title="Mesurer une surface : cliquez pour poser les sommets"
      >
        ⬟ Surface
      </button>
      {readout && <span className="measure-readout">{readout}</span>}
      {length > 0 && (
        <button type="button" onClick={onClear} title="Effacer la mesure">
          🗑 Effacer
        </button>
      )}
    </div>
  )
}
