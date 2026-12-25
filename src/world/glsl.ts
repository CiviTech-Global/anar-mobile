import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping } from 'three'

/** Shared GLSL: hashes, value noise and fractal sums used by every procedural surface. */
export const NOISE = /* glsl */ `
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1,0)), f.x), mix(hash21(i + vec2(0,1)), hash21(i + vec2(1,1)), f.x), f.y);
}
`

/** Fractal sum evaluated per pixel. Only for small surfaces; everything large samples the baked version. */
export const FBM_LIVE = /* glsl */ `
float fbm(vec2 p){ float a = .5, s = 0.; for(int i = 0; i < 5; i++){ s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
`
export const FBM = /* glsl */ `
uniform sampler2D uFbm;
float fbm(vec2 p){ return texture2D(uFbm, p * .0625).r; }
`

/** The same five-octave fractal, baked once into a tiling texture so the GPU pays one fetch instead of twenty hashes. */
export function bakeFbm(n = 512, cells = 16) {
  const h = (x: number, y: number, o: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + o * 74.7) * 43758.5453; return s - Math.floor(s) }
  const out = new Float32Array(n * n)
  for (let o = 0, m = cells, a = .5; o < 5; o++, m *= 2, a *= .5) {
    const lat = new Float32Array(m * m); for (let i = 0; i < m * m; i++) lat[i] = h(i % m, Math.floor(i / m), o)
    for (let j = 0; j < n; j++) {
      const y = j / n * m, y0 = Math.floor(y), y1 = (y0 + 1) % m; let v = y - y0; v = v * v * (3 - 2 * v)
      for (let i = 0; i < n; i++) {
        const x = i / n * m, x0 = Math.floor(x), x1 = (x0 + 1) % m; let u = x - x0; u = u * u * (3 - 2 * u)
        out[j * n + i] += a * ((lat[y0 * m + x0] * (1 - u) + lat[y0 * m + x1] * u) * (1 - v) + (lat[y1 * m + x0] * (1 - u) + lat[y1 * m + x1] * u) * v)
      }
    }
  }
  const t = new DataTexture(Uint8Array.from(out, v => v * 255), n, n, RedFormat)
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true
  return t
}

/** One night over Tehran. t: 0 = cobalt, .5 = a thin golden hour on the horizon, 1 = deep indigo. */
export const SKY = /* glsl */ `
vec3 skyBase(vec3 d, vec3 sun, float t){
  float h = max(d.y, 0.);
  float toward = pow(max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(sun.x, 0., sun.z))) * .5 + .5, 0.), 14.);
  vec3 low  = mix(vec3(.004, .010, .060), vec3(.012, .085, .78), toward), high = vec3(.022, .014, .085);
  vec3 blue = mix(low, high, smoothstep(0., .30, h));
  vec3 gold = mix(mix(vec3(.010, .020, .16), vec3(1.0, .42, .12), pow(toward, 1.6) * smoothstep(.13, 0., h)), vec3(.010, .030, .26), smoothstep(0., .16, h));
  vec3 deep = mix(mix(vec3(.004, .008, .050), vec3(.020, .050, .50), toward), vec3(.012, .007, .050), smoothstep(0., .30, h));
  return t < .5 ? mix(blue, gold, smoothstep(.12, .5, t)) : mix(gold, deep, smoothstep(.5, .85, t));
}
`
