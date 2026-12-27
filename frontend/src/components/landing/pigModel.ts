import {
  BackSide, CatmullRomCurve3, Color, FrontSide, Group, LatheGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material,
} from 'three'
import { black, blush, ceramic, glass, gold, liquid, liquidUniforms, PINK } from './pigMaterials'

export const BELLY: [number, number, number] = [1.22, 0.98, 0.95]
export const FLOOR = -1.3
const INSIDE = BELLY.map(r => +(r * 0.965).toFixed(4)) as [number, number, number]
const HIP = -0.74, SIDES = [1, -1] as const

const ball = (x: number, y = x, z = x) => new SphereGeometry(1, 48, 32).scale(x, y, z)

/** Κύλινδρος με στρογγυλεμένες άκρες, όρθιος στον άξονα y από το 0 ως το `height`. */
function drum(radius: number, height: number, round: number): BufferGeometry {
  const corner = (y: number, from: number) => Array.from({ length: 9 }, (_, i) => {
    const angle = from + (i / 8) * Math.PI / 2
    return new Vector2(radius - round + Math.cos(angle) * round, y + Math.sin(angle) * round)
  })
  return new LatheGeometry([new Vector2(0, 0), ...corner(round, -Math.PI / 2), ...corner(height - round, 0), new Vector2(0, height)], 48)
}

/** Αυτί: φαρδύ στη ρίζα, μυτερό πάνω, κοίλο μπροστά και με την άκρη λίγο διπλωμένη. */
function earShape(size: number): BufferGeometry {
  const shape = new SphereGeometry(1, 40, 40), at = shape.attributes.position
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), up = (y + 1) / 2
    const wide = 0.27 * (1.12 - 0.62 * up ** 1.8) * size
    at.setXYZ(i, x * wide, (up * 0.66 - 0.07) * (0.88 + 0.12 * size), z * 0.055 + (x * x * 0.07 + up ** 3 * 0.13))
  }
  shape.computeVertexNormals()
  return shape
}

/** Κέρμα με υπερυψωμένο χείλος, όρθιο ώστε να χωρά στη σχισμή. */
function coinShape(): BufferGeometry {
  const profile = [[0, -0.018], [0.19, -0.018], [0.205, -0.032], [0.24, -0.032], [0.25, -0.022], [0.25, 0.022], [0.24, 0.032], [0.205, 0.032], [0.19, 0.018], [0, 0.018]]
  return new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 48).rotateX(Math.PI / 2)
}

/** Ο κουμπαράς κομμάτι κομμάτι. Ό,τι κουνιέται μόνο του γυρίζει γύρω από τη δική του άρθρωση. */
export function createPigModel() {
  const uniforms = liquidUniforms(), tint = { value: new Color() }
  const skin = ceramic(), dark = black(), inner = blush(), money = gold()
  const pig = new Group()
  const put = (geometry: BufferGeometry, material: Material, parent: Group, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const joint = (x: number, y: number, z: number, parent = pig) => {
    const group = new Group()
    group.position.set(x, y, z)
    parent.add(group)
    return group
  }

  put(ball(...INSIDE), liquid('wall', uniforms, INSIDE), pig)
  const surface = put(new PlaneGeometry(2.6, 2.1, 80, 64).rotateX(-Math.PI / 2), liquid('surface', uniforms, INSIDE), pig)
  surface.frustumCulled = false        // το ύψος της το ορίζει ο shader
  put(ball(...BELLY), glass(BackSide, tint), pig).renderOrder = 1
  put(ball(...BELLY), glass(FrontSide, tint), pig).renderOrder = 2

  const legShape = drum(0.2, 0.62, 0.075).translate(0, FLOOR - HIP, 0)
  const legs = [[0.56, 0.43], [0.56, -0.43], [-0.6, 0.43], [-0.6, -0.43]].map(([x, z]) => {
    const leg = joint(x, HIP, z)
    put(legShape, skin, leg)
    return leg
  })

  const snout = joint(1.08, -0.05, 0)
  put(drum(0.31, 0.38, 0.09).rotateZ(-Math.PI / 2), skin, snout)
  for (const side of SIDES) put(ball(0.02, 0.075, 0.045), dark, snout, 0.375, 0, side * 0.115)

  const outerEar = earShape(1), innerEar = earShape(0.68)
  const ears = SIDES.map(side => {
    const ear = joint(0.55, 0.72, side * 0.46)
    const flap = joint(0, 0, 0, ear)
    flap.rotation.set(0.12, Math.PI / 2 - side * 0.95, side * -0.42, 'YXZ')
    put(outerEar, skin, flap)
    put(innerEar, inner, flap, 0, 0.03, 0.026)
    return ear
  })

  const tail = joint(-1.17, 0.14, 0)
  const curl = Array.from({ length: 26 }, (_, i) => new Vector3(-i * 0.011, Math.sin(i * 0.36) * 0.1 + i * 0.004, Math.cos(i * 0.36) * 0.1 - 0.1))
  put(new TubeGeometry(new CatmullRomCurve3(curl), 80, 0.043, 12), skin, tail)
  put(ball(0.043), skin, tail, curl[25].x, curl[25].y, curl[25].z)

  // Η σχισμή: κεραμικό χείλος πάνω στο γυαλί, με σκούρο άνοιγμα
  put(new TorusGeometry(0.24, 0.05, 16, 48).rotateX(Math.PI / 2).scale(1.35, 1, 0.42), skin, pig, -0.05, 0.975, 0)
  put(ball(0.29, 0.012, 0.062), dark, pig, -0.05, 0.98, 0)

  const eyes = SIDES.map(side => {
    const eye = joint(0.86, 0.33, side * 0.565)
    eye.lookAt(0.86 + 0.86 / BELLY[0] ** 2, 0.33 + 0.33 / BELLY[1] ** 2, side * (0.565 + 0.565 / BELLY[2] ** 2))
    const open = joint(0, 0, 0, eye), pupil = joint(0, 0, 0.03, open)
    put(ball(0.135, 0.135, 0.045), new MeshBasicMaterial({ color: '#ffffff' }), open)
    put(ball(0.092, 0.092, 0.035), dark, pupil)
    put(ball(0.026, 0.026, 0.012), new MeshBasicMaterial({ color: '#ffffff' }), pupil, 0.03, 0.036, 0.03)
    const smile = put(new TorusGeometry(0.105, 0.03, 12, 32, Math.PI), dark, eye, 0, -0.03, 0.03)
    return { open, pupil, smile }
  })

  const coinGeometry = coinShape()
  const newCoin = () => { const coin = new Mesh(coinGeometry, money); coin.visible = false; pig.add(coin); return coin }

  const shadow = new Mesh(new PlaneGeometry(5, 4).rotateX(-Math.PI / 2), new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: 0.5 }, spread: { value: 1 }, glow: { value: 0 }, pink: { value: new Color(PINK) } },
    vertexShader: 'varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 at; uniform float strength, spread, glow; uniform vec3 pink;
      void main() { vec2 p = at / (vec2(1.02, .7) * spread); gl_FragColor = vec4(pink * glow, max(0., exp(-dot(p, p) * 1.7) - .012) * strength); }`,
  }))
  shadow.position.y = FLOOR - 0.005
  return { pig, uniforms, tint, legs, snout, ears, tail, eyes, shadow, newCoin }
}
export type PigModel = ReturnType<typeof createPigModel>
