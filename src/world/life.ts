import * as THREE from 'three'
import { FBM, FBM_LIVE, NOISE, SKY } from './glsl'
import type { WorldUniforms } from './city'

export function buildSky(u: WorldUniforms) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...u },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vD; uniform float uTime, uNight; uniform vec3 uSun;
      ${NOISE}
      ${FBM}
      ${SKY}
      void main(){
        vec3 d = normalize(vD);
        vec3 c = skyBase(d, uSun, uNight);
        float low = smoothstep(.15, .45, uNight), eve = smoothstep(.55, 1., uNight);
        float mu = dot(d, uSun);
        float dawn = low * (1. - eve);
        c += vec3(7., 4.2, 1.8) * smoothstep(.9992, .9996, mu) * dawn;
        c += vec3(1.1, .55, .18) * pow(max(mu, 0.), 220.) * dawn + vec3(.012, .06, .42) * pow(max(mu, 0.), 26.) * (1. - dawn);
        // fractal cloud: domain-warped fbm on a flat ceiling, lit from below by the sun
        float h = max(d.y, .012);
        vec2 p = d.xz / (h + .10) * .9 + vec2(uTime * .006, 0.);
        float q = fbm(p * vec2(.55, 1.5) + 1.4 * vec2(fbm(p), fbm(p + 5.2)));
        float cl = smoothstep(.50, .68, q) * smoothstep(.02, .10, d.y) * (1. - smoothstep(.40, .80, d.y));
        vec3 white = mix(vec3(.05, .11, .52), vec3(.85, .40, .22), dawn * pow(max(mu, 0.), 6.));
        vec3 belly = vec3(.012, .018, .12);
        c = mix(c, mix(white, belly, smoothstep(.56, .84, q)), cl * .45);
        // stars
        vec2 g = vec2(atan(d.x, d.z) * 190., d.y * 210.), id = floor(g), f = fract(g) - .5;
        float s = hash21(id);
        c += vec3(1., .9, .86) * step(.985, s) * smoothstep(.16, .0, length(f)) * smoothstep(.12, .35, d.y) * (1. - cl) * (.35 + .65 * eve) * (.5 + .5 * sin(uTime * 1.4 + s * 900.));
        gl_FragColor = vec4(c, 1.);
      }`,
  })
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat)
  m.frustumCulled = false; m.renderOrder = -10
  return m
}

/** Reynolds flocking: separation, alignment, cohesion, plus an orbit round the monolith. */
export class Flock {
  mesh: THREE.InstancedMesh
  private p: Float32Array; private v: Float32Array; private o = new THREE.Object3D(); private t = new THREE.Vector3()
  constructor(private n: number, u: WorldUniforms) {
    const g = new THREE.BufferGeometry()
    // body + two wings; x is span so the vertex shader knows how far to beat
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      0, 0, .34, .05, 0, 0, 0, 0, -.30, 0, 0, .34, 0, 0, -.30, -.05, 0, 0,
      .03, 0, .13, .62, 0, -.10, .03, 0, -.10, -.03, 0, .13, -.03, 0, -.10, -.62, 0, -.10]), 3))
    g.computeVertexNormals()
    const phase = new Float32Array(n).map(() => Math.random() * 6.28)
    g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1))
    const mat = new THREE.MeshBasicMaterial({ color: 0x8fb0ff, side: THREE.DoubleSide })
    mat.onBeforeCompile = s => {
      s.uniforms.uTime = u.uTime
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPhase; uniform float uTime;')
        .replace('#include <begin_vertex>', `vec3 transformed = position;
          float beat = sin(uTime * 9. + aPhase) * smoothstep(-.6, .5, sin(uTime * .7 + aPhase * 3.));
          transformed.y += abs(position.x) * beat * .85; transformed.x *= 1. - .22 * abs(beat);`)
    }
    this.mesh = new THREE.InstancedMesh(g, mat, n); this.mesh.frustumCulled = false
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, r = 16 + Math.random() * 10
      this.p.set([Math.cos(a) * r, 15 + Math.random() * 7, Math.sin(a) * r - 36], i * 3); this.v.set([-Math.sin(a) * 5, 0, Math.cos(a) * 5], i * 3)
    }
  }
  step(dt: number, time: number) {
    const { p, v, n, o, t } = this
    dt = Math.min(dt, .04)
    for (let i = 0; i < n; i++) {
      const a = i * 3, x = p[a], y = p[a + 1], z = p[a + 2]
      let sx = 0, sy = 0, sz = 0, ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, k = 0
      for (let j = 0; j < n; j++) {
        if (j === i) continue
        const b = j * 3, dx = p[b] - x, dy = p[b + 1] - y, dz = p[b + 2] - z, d2 = dx * dx + dy * dy + dz * dz
        if (d2 > 22) continue
        if (d2 < 2.2) { const w = 1 / (d2 + .05); sx -= dx * w; sy -= dy * w; sz -= dz * w }
        ax += v[b]; ay += v[b + 1]; az += v[b + 2]; cx += dx; cy += dy; cz += dz; k++
      }
      let fx = sx * 2.4, fy = sy * 2.4, fz = sz * 2.4
      if (k) { fx += (ax / k - v[a]) * .9 + cx / k * .55; fy += (ay / k - v[a + 1]) * .9 + cy / k * .55; fz += (az / k - v[a + 2]) * .9 + cz / k * .55 }
      const oz = z + 36, r = Math.hypot(x, oz) + .001, want = 19 + 5 * Math.sin(time * .13)
      fx += (-oz / r) * 1.3 - x / r * (r - want) * .38; fz += (x / r) * 1.3 - oz / r * (r - want) * .38
      fy += (18.5 + 3 * Math.sin(time * .21 + x * .05) - y) * .5
      v[a] += fx * dt; v[a + 1] += fy * dt; v[a + 2] += fz * dt
      const s = Math.hypot(v[a], v[a + 1], v[a + 2]), c = Math.max(4.2, Math.min(7.5, s)) / s
      v[a] *= c; v[a + 1] *= c; v[a + 2] *= c
      p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt
      o.position.set(p[a], p[a + 1], p[a + 2]); o.lookAt(t.set(p[a] + v[a], p[a + 1] + v[a + 1], p[a + 2] + v[a + 2])); o.updateMatrix()
      this.mesh.setMatrixAt(i, o.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** Motes of light carried on a curl-like field; bright enough to feed the bloom. */
export function buildMotes(u: WorldUniforms, n: number, pixel: { value: number }) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), s = new Float32Array(n)
  for (let i = 0; i < n; i++) { a.set([(Math.random() - .5) * 64, Math.random() * 30, (Math.random() - .5) * 60], i * 3); s[i] = Math.random() }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(s, 1))
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...u, uPixel: pixel },
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uTime, uNight, uPixel; varying float vA; varying vec3 vC;
      void main(){
        vec3 p = position; float t = uTime * (.25 + aSeed * .35);
        p.y = mod(p.y - t * .8, 30.);
        p += vec3(sin(p.y * .35 + aSeed * 40. + t) + .5 * sin(p.z * .6 + t * 1.7), .5 * sin(p.x * .5 + t), cos(p.y * .28 + aSeed * 23. - t) + .5 * cos(p.x * .5 - t * 1.3)) * 1.3;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = uPixel * mix(.05, .12, fract(aSeed * 17.)) / -mv.z;
        vA = smoothstep(0., 3., p.y) * (1. - smoothstep(23., 30., p.y)) * smoothstep(3., 8., -mv.z) * .9;
        float k = fract(aSeed * 7.3); vC = k < .94 ? mix(vec3(.10, .28, 1.6), vec3(.7, .9, 1.8), k) : vec3(2.6, .10, .14);
        vA *= .5 + .5 * sin(uTime * (1. + aSeed * 3.) + aSeed * 60.);
      }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * smoothstep(.5, .0, length(gl_PointCoord - .5)), max(vA, 0.)); }`,
  })
  const pts = new THREE.Points(g, m); pts.frustumCulled = false
  return pts
}

/** Pomegranate seeds, the one red accent, with approximated subsurface scattering: light entering the far side leaves through the thin parts. */
export function arilMaterial(u: WorldUniforms, env: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .12, clearcoat: 1, clearcoatRoughness: .05, envMap: env, envMapIntensity: .9 })
  m.onBeforeCompile = s => {
    s.uniforms.uSun = u.uSun; s.uniforms.uNight = u.uNight
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN; varying float vTip;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q = vec4(transformed, 1.); vec3 nn = objectNormal;
          #ifdef USE_INSTANCING
            q = instanceMatrix * q; nn = mat3(instanceMatrix) * nn;
          #endif
          vW = (modelMatrix * q).xyz; vWN = normalize(mat3(modelMatrix) * nn); vTip = length(position); }`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN; varying float vTip; uniform vec3 uSun; uniform float uNight;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 V = normalize(cameraPosition - vW), N = normalize(vWN);
          float nv = max(dot(N, V), 0.);
          float thin = 1. - nv * .82;                                         // rims are thin, the middle is not
          vec3 tint = vColor.rgb;
          vec3 through = pow(max(tint, .02), vec3(.35 + (1. - thin) * 1.1));    // absorption: thick parts keep only the seed's own colour
          float back = pow(clamp(dot(V, -normalize(uSun + N * .35)), 0., 1.), 2.2);
          float wrap = clamp((dot(N, uSun) + .6) / 1.6, 0., 1.);
          vec3 sunC = vec3(1.5, 1.2, 1.2);
          totalEmissiveRadiance += through * sunC * (back * 1.1 + wrap * .34);
          float core = smoothstep(.80, .97, nv);                              // the pale seed seen through the flesh
          totalEmissiveRadiance += mix(tint, vec3(1.), .5) * core * (.25 + back) * .35; }`)
  }
  return m
}

/** Reflective studio used for lacquer, glass and steel: one soft key and cobalt rims in a dark room. */
export function studioEnv(renderer: THREE.WebGLRenderer, warm = 1) {
  const s = new THREE.Scene()
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { w: { value: warm } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 d; uniform float w; void main(){ float y = normalize(d).y; vec3 c = vec3(.012, .06, .62) * exp(-abs(y - .02) * 5.) * w + vec3(.004, .006, .030); gl_FragColor = vec4(c, 1.); }',
  })))
  const box = (x: number, y: number, z: number, w: number, h: number, c: THREE.Color) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m)
  }
  const W = (k: number) => new THREE.Color(k, k * .97, k * .95)
  const C = (k: number) => new THREE.Color(.10 * k, .30 * k, 1.5 * k)
  box(-15, 12, 16, 9, 10, W(13)); box(19, 4, 8, 2.4, 28, C(7)); box(0, 24, 6, 24, 5, C(2.4)); box(4, 3, -24, 30, 3, C(3)); box(-24, 0, 2, 2.4, 26, C(6)); box(24, 2, -8, 2.5, 24, C(6))
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .012).texture
  g.dispose(); s.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
  return t
}

/** Give a loaded device its studio reflections and worn, polished metal edges. */
export function dressDevice(root: THREE.Object3D, env: THREE.Texture) {
  const mats: THREE.MeshStandardMaterial[] = []
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    o.castShadow = o.receiveShadow = true
    const m = (o.material as THREE.MeshStandardMaterial).clone()
    m.envMap = env
    if (/Metal|Titanium|Aluminium/.test(m.name)) m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _wear; varying float vWear; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = _wear; vObj = position;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vWear; varying vec3 vObj;\n${NOISE}\n${FBM_LIVE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float worn = smoothstep(.44, .62, vWear * (fbm(vObj.xy * 2.3 + vObj.z * 5.) + .12 * vnoise(vObj.xy * 40.))) * .75;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .72, .95), worn);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .34, worn);')
    }
    o.material = m; mats.push(m)
  })
  return mats
}
