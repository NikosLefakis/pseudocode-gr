import { BackSide, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, ShapeGeometry, Shape, SphereGeometry, type Texture, type WebGLRenderer } from 'three'

/** Στρογγυλεμένο φωτιστικό στούντιο: αυτό καθρεφτίζεται στο γυαλί. */
function lamp(width: number, height: number, power: number, at: [number, number, number]) {
  const [w, h, r] = [width / 2, height / 2, Math.min(width, height) / 2.2]
  const shape = new Shape().moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h)
    .lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h)
  const mesh = new Mesh(new ShapeGeometry(shape, 16), new MeshBasicMaterial({ color: new Color().setScalar(power) }))
  mesh.position.set(...at)
  mesh.lookAt(0, 0, 0)
  return mesh
}

/** Ο φωτισμός ως περιβάλλον: ένα μεγάλο φως από πάνω, δύο στενά στα πλάγια. */
export function studioLight(renderer: WebGLRenderer): Texture {
  const room = new Scene(), walls = new Mesh(new SphereGeometry(12, 32, 16), new MeshBasicMaterial({ color: new Color().setScalar(0.42), side: BackSide }))
  room.add(walls, lamp(8, 4.5, 9, [-3, 8, 3.5]), lamp(1.6, 7, 6, [-8, 1.5, 3]), lamp(1.1, 6, 4, [8, 2, 2]), lamp(6, 1.4, 2, [2, -6, 5]))
  const generator = new PMREMGenerator(renderer), { texture } = generator.fromScene(room, 0.025)
  room.children.forEach(item => { const mesh = item as Mesh<SphereGeometry, MeshBasicMaterial>; mesh.geometry.dispose(); mesh.material.dispose() })
  generator.dispose()
  return texture
}
