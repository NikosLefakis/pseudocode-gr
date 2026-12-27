import { useEffect, useMemo, useState } from 'react'
import { API } from '../config'
import { fetchFlowcharts, FONT_SIZE, layoutChart, LINE_HEIGHT, type Box, type Chart, type FlowchartReply } from '../flowchart'
import { Dialog } from './Dialog'
import { PanelButton } from './ui'

const SLANT = 12

export function FlowchartDialog({ code, onGoTo, onClose }: { code: string; onGoTo: (line: number) => void; onClose: () => void }) {
  const [reply, setReply]   = useState<FlowchartReply | null>(null)
  const [failure, setFailure] = useState('')
  const [chosen, setChosen] = useState(0)

  useEffect(() => {
    let isOpen = true
    fetchFlowcharts(API, code).then(
      result => { if (isOpen) setReply(result) },
      e => { if (isOpen) setFailure(e instanceof Error ? e.message : 'Το διάγραμμα δεν φτιάχτηκε.') })
    return () => { isOpen = false }
  }, [code])

  const charts = reply?.charts ?? []
  const error  = failure || reply?.error
  const line   = reply?.error_line ?? 0
  return (
    <Dialog size="wide" title="Διάγραμμα ροής" onClose={onClose}>
      {!reply && !failure && <p role="status" className="text-mute">Σχεδιάζεται…</p>}
      {error && (
        <div role="alert" className="space-y-3">
          <p className="text-bad">{line > 0 && `Γραμμή ${line}. `}{error}</p>
          {line > 0 && <PanelButton onClick={() => { onClose(); onGoTo(line) }}>Δες τη γραμμή</PanelButton>}
        </div>
      )}
      {charts.length > 1 && (
        <div role="group" aria-label="Τμήμα προγράμματος" className="flex flex-wrap gap-2">
          {charts.map(({ name }, i) => (
            <PanelButton key={i} aria-pressed={i === chosen} onClick={() => setChosen(i)} className={i === chosen ? '!border-ink bg-hover' : ''}>{name}</PanelButton>
          ))}
        </div>
      )}
      {charts[chosen] && <FlowchartView key={chosen} chart={charts[chosen]} />}
    </Dialog>
  )
}

function FlowchartView({ chart }: { chart: Chart }) {
  const { boxes, lines, labels, width, height } = useMemo(() => layoutChart(chart.blocks), [chart])
  return (
    <div tabIndex={0} role="region" aria-label={`Διάγραμμα: ${chart.name}`} className="max-h-[70vh] overflow-auto rounded border border-rule bg-edit">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="mx-auto block" stroke="var(--ink)" fill="none">
        <defs>
          <marker id="flow-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto">
            <path d="M0 0L8 4L0 8z" fill="var(--ink)" stroke="none" />
          </marker>
        </defs>
        {lines.map(({ points, arrow }, i) => <polyline key={i} points={points.join(' ')} markerEnd={arrow ? 'url(#flow-arrow)' : undefined} />)}
        {boxes.map((box, i) => <FlowBox key={i} box={box} />)}
        <g fill="var(--mute)" stroke="none" fontSize={12}>
          {labels.map(({ text, x, y }, i) => <text key={i} x={x} y={y}>{text}</text>)}
        </g>
      </svg>
    </div>
  )
}

function FlowBox({ box }: { box: Box }) {
  const { lines, x, y, h } = box
  const firstLine = y + h / 2 - ((lines.length - 1) * LINE_HEIGHT) / 2
  return (
    <g>
      <Outline {...box} />
      <text textAnchor="middle" dominantBaseline="central" fill="var(--ink)" stroke="none" fontSize={FONT_SIZE} className="font-mono">
        {lines.map((line, i) => <tspan key={i} x={x} y={firstLine + i * LINE_HEIGHT}>{line}</tspan>)}
      </text>
    </g>
  )
}

/** Τα σχήματα του σχολικού βιβλίου: έλλειψη, πλάγιο παραλληλόγραμμο, ρόμβος, ορθογώνιο. */
function Outline({ shape, x, y, w, h }: Box) {
  const style = { fill: 'var(--side)', strokeWidth: 1.4 }
  const left = x - w / 2, right = x + w / 2, bottom = y + h
  switch (shape) {
    case 'terminal': return <ellipse cx={x} cy={y + h / 2} rx={w / 2} ry={h / 2} {...style} />
    case 'io':       return <polygon points={`${left + SLANT},${y} ${right},${y} ${right - SLANT},${bottom} ${left},${bottom}`} {...style} />
    case 'decision': return <polygon points={`${x},${y} ${right},${y + h / 2} ${x},${bottom} ${left},${y + h / 2}`} {...style} />
    case 'process':  return <rect x={left} y={y} width={w} height={h} {...style} />
    case 'call':     return (
      <>
        <rect x={left} y={y} width={w} height={h} {...style} />
        <path d={`M${left + 7} ${y}V${bottom}M${right - 7} ${y}V${bottom}`} />
      </>
    )
  }
}
