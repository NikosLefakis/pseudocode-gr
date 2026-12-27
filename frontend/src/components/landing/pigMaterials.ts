import { BackSide, Color, FrontSide, MeshPhysicalMaterial, type IUniform, type Side } from 'three'

export const PINK = '#f0749f', GOLD = '#ffb52e'

/** Οι τιμές που αλλάζουν σε κάθε καρέ και τις μοιράζονται τα υλικά. */
export interface LiquidUniforms {
  level: IUniform<number>; tiltX: IUniform<number>; tiltZ: IUniform<number>; wave: IUniform<number>; time: IUniform<number>
}
export const liquidUniforms = (): LiquidUniforms =>
  ({ level: { value: -2 }, tiltX: { value: 0 }, tiltZ: { value: 0 }, wave: { value: 0 }, time: { value: 0 } })

// Το ύψος της επιφάνειας του υγρού σε κάθε σημείο: στάθμη, κλίση και κύκλοι από το κέρμα που έπεσε
const SURFACE = `
uniform float level, tiltX, tiltZ, wave, time;
float ripple(vec2 p) { float r = length(p); return wave * sin(r * 10. - time * 13.) * exp(-r * 1.1); }
float surfaceAt(vec2 p) { return level + tiltX * p.x + tiltZ * p.y + ripple(p); }
`
export const ceramic = () => new MeshPhysicalMaterial({ color: PINK, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12 })
export const gold = () => new MeshPhysicalMaterial({ color: GOLD, metalness: 1, roughness: 0.24 })
/** Το μέσα του αυτιού και η μύτη: πιο βαθύ ροζ. */
export const blush = () => new MeshPhysicalMaterial({ color: '#d9517f', roughness: 0.5, clearcoat: 0.5 })
export const black = () => new MeshPhysicalMaterial({ color: '#0b0d16', roughness: 0.12, clearcoat: 1 })

/** Το υγρό μέσα στην κοιλιά. Το τοίχωμα κόβεται στη στάθμη και η επιφάνεια κόβεται στο σχήμα της κοιλιάς. */
export function liquid(part: 'wall' | 'surface', uniforms: LiquidUniforms, [a, b, c]: [number, number, number]) {
  const material = new MeshPhysicalMaterial({ color: PINK, roughness: part === 'wall' ? 0.42 : 0.16, clearcoat: 0.6, clearcoatRoughness: 0.2 })
  material.emissive = new Color(PINK)
  material.emissiveIntensity = part === 'wall' ? 0.1 : 0.2
  material.customProgramCacheKey = () => part
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 inPig;\n${SURFACE}`)
    if (part === 'surface') shader.vertexShader = shader.vertexShader
      .replace('#include <beginnormal_vertex>', `
        vec2 spot = position.xz; float gap = .02;
        vec3 objectNormal = normalize(vec3(surfaceAt(spot - vec2(gap, 0.)) - surfaceAt(spot + vec2(gap, 0.)), 2. * gap, surfaceAt(spot - vec2(0., gap)) - surfaceAt(spot + vec2(0., gap))));`)
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>\n${part === 'surface' ? 'transformed.y = surfaceAt(position.xz);' : ''}\ninPig = transformed;`)
    const outside = part === 'wall' ? 'inPig.y > surfaceAt(inPig.xz)' : `dot(inPig / vec3(${a}, ${b}, ${c}), inPig / vec3(${a}, ${b}, ${c})) > 1.`
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 inPig;\n${SURFACE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (${outside}) discard;`)
  }
  return material
}

/** Γυαλί για διαφανή καμβά: φαίνεται στις άκρες και όπου γυαλίζει, στη μέση βλέπεις μέσα. */
export function glass(side: Side, tint: IUniform<Color>) {
  const back = side === BackSide
  const material = new MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.03, side, transparent: true, depthWrite: false, ior: 1.6, envMapIntensity: back ? 0.5 : 1.25 })
  material.customProgramCacheKey = () => (side === FrontSide ? 'glass' : 'glass-back')
  material.onBeforeCompile = shader => {
    shader.uniforms.tint = tint
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 tint;')
      .replace('#include <opaque_fragment>', `
        float edge = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.3);
        float body = ${back ? '.03 + .16 * edge' : '.05 + .5 * edge'};
        float shine = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
        float cover = clamp(body + shine, 0., 1.);
        outgoingLight = (tint * body + totalSpecular) / max(cover, .001);
        diffuseColor.a = cover;
        #include <opaque_fragment>`)
  }
  return material
}
