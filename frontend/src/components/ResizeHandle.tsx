const MIN_HEIGHT = 120
const STEP = 24
const maxHeight = () => Math.round(window.innerHeight * 0.65)
const clamp = (height: number) => Math.min(maxHeight(), Math.max(MIN_HEIGHT, height))

/** Σύρσιμο ή βελάκια για το ύψος του κάτω πάνελ. */
export function ResizeHandle({ height, onHeight }: { height: number; onHeight: (height: number) => void }) {
  return (
    <div role="separator" tabIndex={0} aria-orientation="horizontal" aria-label="Ύψος κάτω πάνελ"
      aria-valuenow={height} aria-valuemin={MIN_HEIGHT} aria-valuemax={maxHeight()}
      className="relative z-10 -my-[3px] h-[7px] shrink-0 cursor-row-resize touch-none after:absolute after:inset-x-0 after:top-[3px] after:h-px after:bg-rule hover:after:h-[3px] hover:after:bg-kw"
      onPointerDown={e => {
        const from = e.clientY, target = e.currentTarget
        target.setPointerCapture(e.pointerId)
        target.onpointermove = move => onHeight(clamp(height + from - move.clientY))
        target.onpointerup = target.onpointercancel = () => { target.onpointermove = null }
      }}
      onKeyDown={e => {
        const change = { ArrowUp: STEP, ArrowDown: -STEP }[e.key]
        if (change) { e.preventDefault(); onHeight(clamp(height + change)) }
      }} />
  )
}
