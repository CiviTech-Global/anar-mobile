import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { FBM, NOISE, SKY } from './glsl'
import type { WorldUniforms } from './city'

/** Direction field for the water: a slow vortex round the monolith plus divergence-free turbulence. */
function flowMap(n = 128) {
  const d = new Uint8Array(n * n * 4)
  const psi = (x: number, y: number) => Math.sin(x * 5.1 + Math.sin(y * 3.7)) * .5 + Math.sin(y * 6.3 + x * 2.1) * .35 + Math.sin((x + y) * 11) * .12
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n * 2 - 1, y = j / n * 2 - 1, r = Math.hypot(x, y) + 1e-3, e = .01
    const swirl = Math.exp(-r * 2.4) * 1.5
    const fx = -y / r * swirl + (psi(x, y + e) - psi(x, y - e)) / (2 * e) * .09
    const fy = x / r * swirl - (psi(x + e, y) - psi(x - e, y)) / (2 * e) * .09
    const k = (j * n + i) * 4
    d[k] = 128 + 127 * Math.tanh(fx); d[k + 1] = 128 + 127 * Math.tanh(fy); d[k + 2] = 0; d[k + 3] = 255
  }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true
  return t
}

/** Tiling ripple normals built from summed waves. */
function rippleMap(n = 256) {
  const H = new Float32Array(n * n), waves: number[][] = []
  let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < 46; i++) { const f = 2 + Math.floor(rnd() * 17); const a = rnd() * 6.283; waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), rnd() * 6.283, 1 / (f + 2)]) }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let h = 0; for (const [u, v, p, a] of waves) h += Math.sin((u * i + v * j) / n * 6.2832 + p) * a; H[j * n + i] = h }
  const d = new Uint8Array(n * n * 4), at = (i: number, j: number) => H[((j + n) % n) * n + (i + n) % n]
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (j * n + i) * 4
    d[k] = 128 + Math.max(-127, Math.min(127, (at(i - 1, j) - at(i + 1, j)) * 200)); d[k + 1] = 128 + Math.max(-127, Math.min(127, (at(i, j - 1) - at(i, j + 1)) * 200)); d[k + 2] = 255; d[k + 3] = 255
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true
  return t
}

/** Clear shallow water over pale stone: a planar reflection, bent by flow-mapped ripples and broken into puddles by fractal noise. */
export function buildGround(u: WorldUniforms, low: boolean) {
  const res = low ? 384 : 720
  const geo = new THREE.PlaneGeometry(700, 700)
  const ground = new Reflector(geo, {
    textureWidth: res, textureHeight: res, clipBias: .002, multisample: 0,
    shader: {
      name: 'WetStone',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tFlow: { value: null }, tRipple: { value: null }, uTime: { value: 0 }, uNight: { value: 0 }, uSun: { value: null }, uFbm: { value: null } },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
        void main(){ vUv = textureMatrix * vec4(position, 1.); vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse, tFlow, tRipple; uniform float uTime, uNight; uniform vec3 uSun; varying vec4 vUv; varying vec3 vW;
        ${NOISE}
        ${FBM}
        ${SKY}
        vec2 ripple(vec2 p, vec2 flow){               // two-phase flow so the pattern never visibly stretches
          float a = fract(uTime * .11), b = fract(a + .5), w = abs(a * 2. - 1.);
          vec2 n1 = texture2D(tRipple, p - flow * a * .5).rg - .5, n2 = texture2D(tRipple, p - flow * b * .5 + .37).rg - .5;
          return mix(n1, n2, w);
        }
        void main(){
          vec3 ray = vW - cameraPosition; float dist = length(ray); ray /= dist;
          float r = length(vW.xz);
          vec2 flow = texture2D(tFlow, vW.xz / 84. + .5).rg * 2. - 1.;
          vec2 n = ripple(vW.xz * .085, flow) + .5 * ripple(vW.zx * .23, flow.yx);
          float puddle = smoothstep(.36, .56, fbm(vW.xz * .13 + 3.)); puddle = max(puddle, 1. - smoothstep(12., 20., r));
          float grit = fbm(vW.xz * 5.);
          float rough = mix(.05, .010, puddle);
          vec2 uv = vUv.xy / vUv.w + n * mix(.035, .085, puddle) * smoothstep(0., 18., dist);
          vec3 refl = vec3(0.); float tw = 0.;
          for(int i = -2; i <= 2; i++){ float f = float(i), w = exp(-f * f * .3); refl += texture2D(tDiffuse, uv + vec2(0., f * 1.5 * rough * (.35 + grit))).rgb * w; tw += w; }
          refl /= tw;
          float fres = .06 + .94 * pow(1. - max(-ray.y, 0.), 4.2);
          vec3 light = mix(mix(vec3(1.), vec3(1., .80, .64), smoothstep(.1, .5, uNight)), vec3(.62, .52, .74), smoothstep(.5, 1., uNight));
          vec3 water = mix(vec3(.05, .50, .62), vec3(.012, .28, .50), smoothstep(4., 40., r) * .8) + .05 * grit;   // clear shallows, deeper further out
          vec3 stone = mix(vec3(.60, .60, .56) * (.75 + .5 * grit), water, puddle) * light;
          vec2 slab = abs(fract(vW.xz / 2.4) - .5); stone *= mix(.86 + .14 * smoothstep(.0, .03, .5 - max(slab.x, slab.y)), 1., puddle * .7);
          stone += vec3(.9, 1., 1.) * pow(max(0., 1. - abs(n.x + n.y) * 9.), 6.) * .10 * puddle * light;          // caustic glints
          float mirror = clamp(fres, 0., 1.) * mix(.25, .92, puddle);
          vec3 col = stone * (1. - mirror) + refl * mirror;
          float air = 1. - exp(-pow(dist * .0036, 1.5));
          gl_FragColor = vec4(mix(col, skyBase(vec3(ray.x, .015, ray.z), uSun, uNight), air), 1.);
        }`,
    },
  })
  const m = ground.material as THREE.ShaderMaterial
  m.uniforms.tFlow.value = flowMap(); m.uniforms.tRipple.value = rippleMap()
  m.uniforms.uTime = u.uTime; m.uniforms.uNight = u.uNight; m.uniforms.uSun = u.uSun; m.uniforms.uFbm = u.uFbm
  ground.rotation.x = -Math.PI / 2

  // the mirror refreshes every other frame; ripples hide the difference and it halves the cost
  const mirror = ground.onBeforeRender; let tick = 0
  ground.onBeforeRender = function (...a) { if (tick++ % 2 === 0) mirror.apply(this, a) }

  // soft contact shadows sit on their own transparent layer above the mirror
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), new THREE.ShadowMaterial({ color: 0x0b3a66, opacity: .34 }))
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .02; shadow.receiveShadow = true
  return { ground, shadow }
}
