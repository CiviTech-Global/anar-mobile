import * as THREE from 'three'
import { FBM, NOISE, SKY } from './glsl'

export interface WorldUniforms {
  uTime: { value: number }
  uNight: { value: number }
  uSun: { value: THREE.Vector3 }
  uFbm: { value: THREE.Texture }
}

const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }
const PLAZA = 21 // radius kept clear around the monolith
/** Distance from the open water: the plaza plus a wide avenue running south past the camera. */
const shore = (x: number, z: number) => Math.min(Math.hypot(x, z) - PLAZA, z > 0 ? Math.abs(x) - (15 + z * .30) : 1e3)

/** Blend any lit material into the same sky the dome draws, so distance reads as air. */
export function airPerspective(shader: { uniforms: Record<string, unknown>; fragmentShader: string; vertexShader: string }, u: WorldUniforms, density = .0036) {
  Object.assign(shader.uniforms, u)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wp_ = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wp_ = instanceMatrix * wp_;
      #endif
      vWPos = (modelMatrix * wp_).xyz;`)
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vWPos; uniform float uTime, uNight; uniform vec3 uSun;\n${NOISE}\n${FBM}\n${SKY}`)
    .replace('#include <opaque_fragment>', `
      { vec3 ray = vWPos - cameraPosition; float dist = length(ray); ray /= dist;
        float air = 1. - exp(-pow(dist * ${density.toFixed(4)}, 1.5));
        outgoingLight = mix(outgoingLight, skyBase(vec3(ray.x, max(ray.y, .015), ray.z), uSun, uNight), air); }
      #include <opaque_fragment>`)
}

/** Every building is one instance of one box. Real OpenStreetMap footprints near the centre, generated blocks beyond them. */
export function buildCity(data: number[][], u: WorldUniforms, low: boolean) {
  const rnd = seeded(41)
  const list: { x: number; z: number; w: number; d: number; a: number; h: number }[] = []
  for (const [x, z, w, d, a, h] of data) {
    const b = { x: x / 10, z: z / 10, w: w / 10, d: d / 10, a: a / 1000, h: h / 10 }
    if (shore(b.x, b.z) < Math.max(b.w, b.d) * .6) continue
    if (!b.h) b.h = (1.0 + rnd() * 1.6) * (rnd() < .07 ? 2.2 : 1)
    b.h *= 1.25
    list.push(b)
  }
  const real = list.length
  const extent = 118
  const step = low ? 6.4 : 4.3
  for (let x = -230; x <= 230; x += step) for (let z = -250; z <= 130; z += step) {
    const inner = Math.abs(x) < extent && Math.abs(z) < extent
    if (inner && rnd() < .55) continue
    const px = x + (rnd() - .5) * 2, pz = z + (rnd() - .5) * 2
    if (shore(px, pz) < 3 || rnd() < .14) continue
    if (inner && list.slice(0, real).some(b => Math.abs(b.x - px) < b.w * .7 + 1.6 && Math.abs(b.z - pz) < b.d * .7 + 1.6)) continue
    const tall = rnd() < .05 ? 2.6 + rnd() * 2 : 1
    list.push({ x: px, z: pz, w: 1.8 + rnd() * 2, d: 1.8 + rnd() * 2, a: .06 + (rnd() < .2 ? .4 : 0), h: (1.1 + rnd() * 1.7) * tall })
  }

  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0)
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .82, metalness: 0 })
  const mesh = new THREE.InstancedMesh(geo, mat, list.length)
  const size = new Float32Array(list.length * 4)
  const o = new THREE.Object3D()
  list.forEach((b, i) => {
    o.position.set(b.x, 0, b.z); o.rotation.y = -b.a; o.scale.set(b.w, b.h, b.d); o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
    size.set([b.w, b.h, b.d, rnd()], i * 4)
  })
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 4))
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false

  mat.onBeforeCompile = shader => {
    airPerspective(shader, u)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSize; varying vec4 vSize; varying vec3 vBox, vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSize = aSize; vBox = position; vFace = normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSize; varying vec3 vBox, vFace;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float side = 1. - abs(vFace.y);
        vec2 wall = vec2(abs(vFace.x) > .5 ? vBox.z * vSize.z : vBox.x * vSize.x, vBox.y * vSize.y);
        float halfW = (abs(vFace.x) > .5 ? vSize.z : vSize.x) * .5;
        // procedural masonry: stained stone, floor bands
        float stain = fbm(wall * vec2(3., 1.1) + vSize.w * 50.);
        float hueId = hash11(vSize.w * 53.7);
        vec3 paint = hueId < .42 ? vec3(.90, .88, .83) : hueId < .56 ? vec3(.93, .74, .55) : hueId < .67 ? vec3(.95, .62, .52) : hueId < .77 ? vec3(.56, .80, .90) : hueId < .86 ? vec3(.60, .86, .74) : hueId < .94 ? vec3(.97, .80, .38) : vec3(.90, .62, .74);
        diffuseColor.rgb *= paint * mix(.86, 1.04, vSize.w) * (.84 + .3 * stain);
        // edge wear: corners and parapets rubbed back to pale stone, broken up by noise
        float edge = max(smoothstep(halfW - .16, halfW, abs(wall.x)), smoothstep(vSize.y - .16, vSize.y, wall.y)) * side;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.97, .96, .93), edge * smoothstep(.40, .62, fbm(wall * 7. + vSize.w * 9.)) * .8);
        // contact occlusion where walls meet the street
        diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.46, .54, .66), vec3(1.), smoothstep(0., .9, wall.y)), side);
        // window grid
        vec2 cell = vec2(.30, .32), id = floor(wall / cell), f = fract(wall / cell);
        float faceId = vFace.x * 3. + vFace.z * 7. + vSize.w * 91.;
        float style = step(.5, hash11(vSize.w * 17.3));
        vec2 lo = mix(vec2(.24, .26), vec2(.06, .34), style), hi = mix(vec2(.76, .80), vec2(.94, .82), style);
        vec2 aa = fwidth(wall / cell) + 1e-4;
        vec2 wm = smoothstep(lo - aa, lo + aa, f) * (1. - smoothstep(hi - aa, hi + aa, f));
        float fade = 1. - smoothstep(.35, .9, max(aa.x, aa.y));
        float win = wm.x * wm.y * side * step(.3, wall.y) * step(wall.y, vSize.y - .18);
        float occupied = hash21(id + faceId);
        float lit = step(1. - mix(.10, .52, smoothstep(.25, .9, uNight)), occupied);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.16, .36, .56), vec3(.34, .60, .80), hash21(id + 2.3)), win * .9 * mix(.45, 1., fade));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .16, win * fade);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float hue = hash21(id * 1.7 + faceId);
        vec3 lamp = hue > .92 ? vec3(.40, .90, 1.) : hue > .84 ? vec3(1., .50, .66) : mix(vec3(1., .66, .24), vec3(1., .86, .56), hue);
        float curtain = .45 + .55 * vnoise(wall * 14. + faceId);
        float glow = 2.3 * smoothstep(.25, .85, uNight) * (.35 + hash21(id + 4.7));
        totalEmissiveRadiance += lamp * lit * glow * mix(win * curtain, .16 * side * step(.3, wall.y), 1. - fade);`)
  }
  return { mesh, list }
}

/** Rooftop clutter: water tanks, cooler boxes, stair heads and masts, all instanced from one box. */
export function buildRoofs(list: { x: number; z: number; w: number; d: number; a: number; h: number }[], u: WorldUniforms, low: boolean) {
  const rnd = seeded(7)
  const near = list.filter(b => Math.hypot(b.x, b.z) < (low ? 60 : 125))
  const items: THREE.Matrix4[] = []
  const o = new THREE.Object3D()
  for (const b of near) {
    const n = 1 + Math.floor(rnd() * 4)
    for (let i = 0; i < n; i++) {
      const lx = (rnd() - .5) * b.w * .74, lz = (rnd() - .5) * b.d * .74, c = Math.cos(b.a), s = Math.sin(b.a), k = rnd()
      o.position.set(b.x + lx * c - lz * s, b.h, b.z + lx * s + lz * c)
      o.rotation.y = -b.a
      if (k < .12) o.scale.set(.035, .7 + rnd() * .9, .035)
      else if (k < .3) o.scale.set(.42, .30, .36)
      else o.scale.set(.10 + rnd() * .16, .10 + rnd() * .12, .10 + rnd() * .16)
      o.updateMatrix(); items.push(o.matrix.clone())
    }
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0xe6ecf0, roughness: .7, metalness: .1 })
  mat.onBeforeCompile = s => airPerspective(s, u)
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), mat, items.length)
  items.forEach((x, i) => m.setMatrixAt(i, x))
  m.castShadow = true
  m.frustumCulled = false
  m.layers.set(1) // skipped by the mirror pass
  return m
}

/** Procedural leaf cluster, used as an alpha mask. */
function leafMask() {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')!, rnd = seeded(19)
  g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round'
  const branch = (x: number, y: number, a: number, l: number, w: number) => {
    const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l
    g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke()
    if (l > 13) for (const k of [-.55, .1, .6]) branch(x2, y2, a + k + (rnd() - .5) * .5, l * (.62 + rnd() * .14), w * .6)
    else for (let i = 0; i < 4; i++) {
      g.save(); g.translate(x2 + (rnd() - .5) * 20, y2 + (rnd() - .5) * 20); g.rotate(rnd() * 6.3)
      g.beginPath(); g.ellipse(0, 0, 5.5, 2.6, 0, 0, 7); g.fill(); g.restore()
    }
  }
  branch(128, 254, -Math.PI / 2, 66, 8)
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  return t
}

/** Plane trees along the plaza and streets: crossed cards cut out by an alpha mask, lit through by the sun. */
export function buildTrees(list: { x: number; z: number; w: number; d: number }[], u: WorldUniforms, low: boolean) {
  const rnd = seeded(23), count = low ? 260 : 900
  const a = new THREE.PlaneGeometry(1.5, 1.7).translate(0, .85, 0), b = a.clone().rotateY(Math.PI / 2)
  const geo = new THREE.BufferGeometry()
  for (const n of ['position', 'normal', 'uv'] as const) {
    const x = a.getAttribute(n), y = b.getAttribute(n), arr = new Float32Array(x.array.length * 2)
    arr.set(x.array as Float32Array); arr.set(y.array as Float32Array, x.array.length)
    geo.setAttribute(n, new THREE.BufferAttribute(arr, x.itemSize))
  }
  const idx = Array.from(a.index!.array); geo.setIndex([...idx, ...idx.map(i => i + 4)])
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: leafMask(), alphaTest: .42, side: THREE.DoubleSide, roughness: .8 })
  mat.onBeforeCompile = s => {
    airPerspective(s, u)
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 v = normalize(vWPos - cameraPosition);
        totalEmissiveRadiance += diffuseColor.rgb * (.22 + vec3(1.2, 1.1, .4) * pow(max(dot(v, uSun), 0.), 8.)) * (1. - .6 * smoothstep(.5, 1., uNight)); }`)
  }
  const m = new THREE.InstancedMesh(geo, mat, count), o = new THREE.Object3D(), tint = new THREE.Color()
  let n = 0, guard = 0
  while (n < count && guard++ < count * 12) {
    const ring = n < count * .16, ang = rnd() * Math.PI * 2, r = ring ? PLAZA - 1.6 + rnd() * 1.2 : PLAZA + rnd() ** 1.5 * 90
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r
    if (shore(x, z) < -2.4) continue
    if (!ring && list.some(q => Math.abs(q.x - x) < q.w * .62 + .3 && Math.abs(q.z - z) < q.d * .62 + .3)) continue
    const k = .8 + rnd() * .9
    o.position.set(x, 0, z); o.rotation.y = rnd() * 6.3; o.scale.set(k, k, k); o.updateMatrix()
    const h = rnd() // mostly greens, with some spring blossom
    m.setColorAt(n, tint.setHSL(...(h < .82 ? [.25 + rnd() * .12, .55 + rnd() * .2, .26 + rnd() * .12] : h < .93 ? [.95, .8, .72] : [.12, .9, .55]) as [number, number, number]))
    m.setMatrixAt(n++, o.matrix)
  }
  m.count = n
  m.castShadow = true
  m.frustumCulled = false
  m.layers.set(1) // skipped by the mirror pass
  return m
}

/** The Alborz: a plane displaced by a ridged multifractal, with snow above the line. */
export function buildAlborz(u: WorldUniforms, low: boolean) {
  const W = 1100, D = 260, sx = low ? 180 : 320, sz = low ? 40 : 72
  const geo = new THREE.PlaneGeometry(W, D, sx, sz).rotateX(-Math.PI / 2)
  const h = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
  const vn = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g)
    return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g
  }
  const ridged = (x: number, y: number) => {
    let a = .5, s = 0, prev = 1
    for (let i = 0; i < 7; i++) { let n = 1 - Math.abs(vn(x, y) * 2 - 1); n *= n; s += n * a * prev; prev = n; [x, y] = [x * 1.62 + y * 1.18, -x * 1.18 + y * 1.62]; a *= .52 }
    return s
  }
  const p = geo.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), rise = THREE.MathUtils.smoothstep(D / 2 - z, 0, D * .62)
    p.setY(i, rise * (8 + 60 * ridged(x * .0095 + 7, z * .0095 + 3)) - 3)
  }
  geo.computeVertexNormals()
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })
  mat.onBeforeCompile = s => {
    airPerspective(s, u, .0015)
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 gn = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
        float snow = smoothstep(26., 44., vWPos.y + 12. * fbm(vWPos.xz * .12)) * smoothstep(.30, .72, abs(gn.y));
        vec3 slope = mix(vec3(.24, .46, .22), vec3(.40, .42, .52), smoothstep(8., 30., vWPos.y + 10. * fbm(vWPos.xz * .08)));
        diffuseColor.rgb = mix(slope * (.7 + .7 * fbm(vWPos.xz * .3)), vec3(.96, .98, 1.), snow); }`)
  }
  const m = new THREE.Mesh(geo, mat)
  m.position.set(0, 0, -330)
  return m
}
