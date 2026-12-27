/** Ο κουμπαράς ως σχήμα: γυάλινο σώμα με υγρό μέσα, και κεραμικά αυτιά, μύτη, πόδια, ουρά. */
export const VERTEX = 'attribute vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }'

export const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float yaw, pitch, level, squish, lift, eye, coin, light;
uniform vec2 slosh;

const float VIEW = 3.5, FAR = 7.2, FLOOR = -1.3;
const vec3 BODY = vec3(1.22, .98, .95), PINK = vec3(.93, .3, .5);

vec3 turnY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c*v.x + s*v.z, v.y, c*v.z - s*v.x); }
vec3 turnX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c*v.y - s*v.z, s*v.y + c*v.z); }
vec3 toPig(vec3 v) { return turnY(turnX(v, -pitch), -yaw); }
vec3 toRoom(vec3 v) { return turnX(turnY(v, yaw), pitch); }

float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h*h*k*.25; }
float egg(vec3 p, vec3 r) { float a = length(p/r), b = length(p/(r*r)); return a*(a - 1.)/b; }
float can(vec2 across, float along, float r, float h, float round) {
  vec2 d = vec2(length(across) - r, abs(along) - h) + round;
  return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - round;
}
float slotAt(vec3 p) { vec3 d = abs(p - vec3(-.05, .98, 0.)) - vec3(.29, .2, .035); return length(max(d, 0.)) + min(max(d.x, max(d.y, d.z)), 0.) - .02; }

float shape(vec3 p) {
  vec3 q = vec3(p.xy, abs(p.z));
  float d = egg(p, BODY);
  d = smin(d, can(p.yz + vec2(.05, 0.), p.x - 1.25, .31, .2, .09), .12);
  vec3 e = q - vec3(.66, .93, .5);
  e.xy = mat2(.92, -.39, .39, .92) * e.xy;
  e.yz = mat2(.86, -.5, .5, .86) * e.yz;
  d = smin(d, egg(e, vec3(.21, .33, .1)), .1);
  d = smin(d, can(vec2(abs(p.x + .02) - .6, q.z - .44), p.y + 1.02, .21, .28, .08), .16);
  vec3 t = p - vec3(-1.33, .16, 0.);
  t.xz = mat2(.75, -.66, .66, .75) * t.xz;
  d = smin(d, length(vec2(length(t.xy) - .14, t.z)) - .05, .06);
  return -smin(-d, slotAt(p), .04);
}
vec3 normalAt(vec3 p) {
  vec2 h = vec2(1., -1.) * .0012;
  return normalize(h.xyy*shape(p + h.xyy) + h.yyx*shape(p + h.yyx) + h.yxy*shape(p + h.yxy) + h.xxx*shape(p + h.xxx));
}

float softbox(vec2 at, vec2 center, vec2 half_) { vec2 d = abs(at - center) - half_; return smoothstep(.16, -.06, max(d.x, d.y)); }
vec3 studio(vec3 r) {
  float c = mix(.1, .42, r.y*.5 + .5);
  if (r.y > .05) c += 3.4 * softbox(r.xz / r.y, vec2(-.45, .55), vec2(.6, .34));
  if (r.x < -.1) c += 1.5 * softbox(r.yz / -r.x, vec2(.1, .15), vec2(.7, .16));
  if (r.x > .1) c += .8 * softbox(r.yz / r.x, vec2(.25, -.1), vec2(.6, .2));
  return vec3(c, c, c*1.03);
}
vec3 lit(vec3 color, vec3 n) {
  vec3 w = toRoom(n);
  float key = max(dot(w, normalize(vec3(-.5, .8, .65))), 0.), side = max(dot(w, normalize(vec3(.9, .1, .35))), 0.);
  return color*(.34 + .16*w.y + .82*key + .2*side) + color*color*.12;
}

// Το κέρμα είναι λεπτός δίσκος παράλληλος με τη σχισμή
vec4 coinAlong(vec3 o, vec3 d, float far) {
  if (coin > 8.) return vec4(0.);
  for (int i = 0; i < 5; i++) {
    float z = (.03 - .015*float(i)) * (d.z < 0. ? 1. : -1.), t = (z - o.z)/d.z;
    vec2 at = (o + d*t).xy - vec2(-.05, coin);
    float r = length(at);
    if (t > 0. && t < far && r < .25) {
      float ring = smoothstep(.17, .18, r) - smoothstep(.2, .21, r);
      vec3 gold = vec3(.98, .6, .1) * (i == 0 ? .75 + .55*smoothstep(-.3, .3, at.y - at.x) - .3*ring : .45);
      return vec4(gold, smoothstep(.25, .24, r));
    }
  }
  return vec4(0.);
}
float aboveLiquid(vec3 p) { return p.y - level - slosh.x*p.x - slosh.y*p.z; }

vec4 inside(vec3 p, vec3 d) {
  vec3 r = BODY*.975, o = p/r, k = d/r;
  float a = dot(k, k), b = dot(o, k), h = b*b - a*(dot(o, o) - 1.);
  if (h < 0.) return vec4(0.);
  h = sqrt(h);
  float near = max((-b - h)/a, 0.), far = (-b + h)/a;
  vec3 start = p + d*near;
  vec4 seen = vec4(0.);
  float wall = far;
  if (level > -.97) {
    if (aboveLiquid(start) < 0.) {
      float line = smoothstep(-.05, 0., aboveLiquid(start));
      seen = vec4(lit(PINK*mix(.8, 1.12, smoothstep(-1., .7, start.y)), normalize(start/(r*r))) + line*.12, .97);
      wall = near;
    } else {
      float t = -aboveLiquid(start)/(d.y - slosh.x*d.x - slosh.y*d.z);
      if (t > 0. && near + t < far) { seen = vec4(lit(PINK*1.25, vec3(0., 1., 0.)) + .05, .97); wall = near + t; }
    }
  }
  vec4 money = coinAlong(p, d, wall);
  return mix(seen, vec4(money.rgb, 1.), money.a);
}

vec4 over(vec4 top, vec4 under) { return top + under*(1. - top.a); }

void main() {
  vec2 at = (gl_FragCoord.xy - .5*size)/size.y*VIEW;
  vec3 eyeAt = vec3(0., -.02, FAR), look = normalize(vec3(at.x, at.y - .02, 0.) - eyeAt);
  vec3 o = toPig(eyeAt), d = toPig(look);
  vec4 color = vec4(0.);

  float down = (FLOOR - o.y)/d.y;
  if (down > 0.) {
    vec2 g = (o + d*down).xz;
    float blob = exp(-dot(g/vec2(1.05, .72), g/vec2(1.05, .72))*1.5) / (1. + lift*3.);
    color = vec4(PINK*blob*mix(.2, .1, light)*smoothstep(-1., .6, level), blob*mix(.6, .3, light));
  }

  vec3 scale = vec3(1. + squish*.5, 1. - squish, 1. + squish*.5), base = vec3(0., FLOOR, 0.);
  o = (o - vec3(0., lift, 0.) - base)/scale + base;
  d = normalize(d/scale);

  float mid = -dot(o, d), miss = dot(o, o) - mid*mid, t = 0., best = 1e3, bestT = 0., pixel = VIEW/size.y;
  bool hit = false;
  if (miss < 3.6) {
    float reach = sqrt(3.6 - miss), end = mid + reach;
    t = mid - reach;
    for (int i = 0; i < 110; i++) {
      float s = shape(o + d*t);
      if (s < best) { best = s; bestT = t; }
      if (s < .0012) { hit = true; break; }
      t += s*.9;
      if (t > end) break;
    }
  }
  float cover = hit ? 1. : clamp(1. - best/(pixel*1.4), 0., 1.);
  if (!hit) t = bestT;

  if (cover > 0.) {
    vec3 p = o + d*t, n = normalAt(p), q = vec3(p.xy, abs(p.z));
    float facing = clamp(dot(n, -d), 0., 1.), fresnel = .1 + .9*pow(1. - facing, 4.);
    vec3 shine = studio(toRoom(reflect(d, n)))*fresnel;
    float ceramic = max(smoothstep(.015, .07, egg(p, BODY)), smoothstep(.06, .03, slotAt(p)));

    float rim = pow(1. - facing, 2.2);
    vec4 glass = vec4(mix(vec3(.62, .72, .95), vec3(.5, .3, .4), light), 1.) * (mix(.07, .1, light) + mix(.42, .55, light)*rim);
    vec4 pig = over(glass, inside(p, refract(d, n, .9)));
    vec3 clay = lit(PINK, n);
    float hole = smoothstep(.062, .045, length((q.yz - vec2(-.05, .115))/vec2(1.5, 1.)))*step(1.3, p.x);
    clay = mix(clay, PINK*.22, hole);
    pig = mix(pig, vec4(clay, 1.), ceramic);
    vec3 e = q - vec3(.93, .34, .52);
    float lid = length(vec3(e.x, e.y/max(eye, .16), e.z)), pupil = smoothstep(.092, .08, lid);
    pig = mix(pig, vec4(lit(vec3(.95), n), 1.), smoothstep(.135, .122, lid)*smoothstep(.2, .6, eye));
    pig = mix(pig, vec4(.012, .014, .03, 1.), pupil);
    float glint = pupil*smoothstep(.034, .022, length(e - vec3(-.005, .04, .03)))*smoothstep(.5, .9, eye);
    shine = shine*(1. - .6*pupil) + glint;
    pig = over(vec4(shine, clamp(max(shine.r, shine.b), 0., 1.)), pig);
    color = over(clamp(pig, 0., 1.)*cover, color);
  }
  vec4 falling = coinAlong(o, d, hit ? t : 99.);
  color = over(vec4(falling.rgb, 1.)*falling.a*smoothstep(1.8, 1.55, coin), color);
  gl_FragColor = color.a > 0. ? vec4(pow(color.rgb/color.a, vec3(1./2.2))*color.a, color.a) : vec4(0.);
}`
