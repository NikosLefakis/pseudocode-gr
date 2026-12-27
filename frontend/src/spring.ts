/** Ελατήριο: όποτε αλλάξει στόχος συνεχίζει από εκεί που είναι και με την ταχύτητα που έχει. */
export interface Spring { value: number; velocity: number; target: number }
export const spring = (value: number, target = value): Spring => ({ value, velocity: 0, target })

const SUBSTEP = 1 / 240      // μικρό βήμα, ώστε να μένει σταθερό και σε αργό υπολογιστή

/** response: πόσο γρήγορα φτάνει (δευτερόλεπτα). damping: 1 χωρίς αναπήδηση, λιγότερο με αναπήδηση. */
export function advance(s: Spring, seconds: number, response: number, damping: number) {
  const stiffness = (2 * Math.PI / response) ** 2
  const friction = 4 * Math.PI * damping / response
  for (let left = seconds; left > 1e-6; left -= SUBSTEP) {
    const dt = Math.min(SUBSTEP, left)
    s.velocity += (stiffness * (s.target - s.value) - friction * s.velocity) * dt
    s.value += s.velocity * dt
  }
}

export const settled = (s: Spring) => Math.abs(s.target - s.value) < 5e-4 && Math.abs(s.velocity) < 5e-3

export function rest(s: Spring) { s.value = s.target; s.velocity = 0 }

const DECELERATION = 0.998
/** Πόσο ακόμα θα κυλούσε κάτι που αφέθηκε με αυτή την ταχύτητα, όπως στην κύλιση. */
export const project = (velocity: number) => (velocity / 1000) * DECELERATION / (1 - DECELERATION)
