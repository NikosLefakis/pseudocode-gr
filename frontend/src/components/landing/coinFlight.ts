export const FLIGHT_MS = 560
export interface Mouth { x: number; y: number; size: number }      // πού θα το περιμένει το τρισδιάστατο κέρμα, σε pixels της οθόνης

const FRAMES = 20, RISE = 46
const mix = (from: number, to: number, share: number) => from + (to - from) * share

/** Ο αριθμός φεύγει από τη γραμμή του, γίνεται κέρμα στον δρόμο και φτάνει ως πάνω από τη σχισμή. */
export function throwCoin(token: Element, to: Mouth) {
  const from = token.getBoundingClientRect()
  const start = { x: from.left + from.width / 2, y: from.top + from.height / 2 }
  const top = Math.min(start.y, to.y) - RISE                        // η κορυφή της καμπύλης
  const coin = document.createElement('span')
  coin.className = 'flying-coin'
  coin.setAttribute('aria-hidden', 'true')
  coin.textContent = token.textContent
  coin.style.cssText = `width:${to.size}px;height:${to.size}px;margin:${-to.size / 2}px;font-size:${getComputedStyle(token).fontSize}`
  document.body.append(coin)

  const path = Array.from({ length: FRAMES + 1 }, (_, i) => {
    const t = i / FRAMES, along = t * t * (3 - 2 * t), left = 1 - along
    const y = left * left * start.y + 2 * left * along * top + along * along * to.y
    return { transform: `translate(${mix(start.x, to.x, along)}px, ${y}px)` }
  })
  const flight = coin.animate(path, { duration: FLIGHT_MS, fill: 'forwards' })
  flight.finished.finally(() => coin.remove()).catch(() => {})
  // Ο αριθμός λείπει από τη γραμμή όσο ταξιδεύει
  token.animate([{ opacity: 0 }, { opacity: 0, offset: 0.75 }, { opacity: 1 }], { duration: FLIGHT_MS * 1.6 })
}
