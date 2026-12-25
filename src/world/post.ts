import * as THREE from 'three'
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import type { WorldUniforms } from './city'

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const DEPTH = /* glsl */ `
uniform sampler2D tDepth; uniform mat4 uProjInv, uViewInv; uniform vec2 uNF;
float rawDepth(vec2 uv){ return texture2D(tDepth, uv).x; }
vec3 viewPos(vec2 uv, float d){ vec4 p = uProjInv * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }
float linearZ(vec2 uv){ float z = rawDepth(uv) * 2. - 1.; return 2. * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`

/** Tiling 3D fractal noise: the body of the smoke. */
function smokeVolume(n = 40) {
  const R = new Float32Array(n ** 3).map(() => Math.random()), d = new Uint8Array(n ** 3)
  const at = (x: number, y: number, z: number, m: number) => {
    const s = (v: number) => ((v % m) + m) % m, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
    const f = (t: number) => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k), g = (p: number, q: number, r: number) => R[s(p) + s(q) * n + s(r) * n * n]
    const l = (p: number, q: number, t: number) => p + (q - p) * t
    return l(l(l(g(i, j, k), g(i + 1, j, k), a), l(g(i, j + 1, k), g(i + 1, j + 1, k), a), b), l(l(g(i, j, k + 1), g(i + 1, j, k + 1), a), l(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), a), b), c)
  }
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, a = .55, m = 5
    for (let o = 0; o < 4; o++) { v += a * at(x / n * m, y / n * m, z / n * m, m); a *= .5; m *= 2 }
    d[x + y * n + z * n * n] = Math.min(255, v * 255)
  }
  const t = new THREE.Data3DTexture(d, n, n, n)
  t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true
  return t
}

export interface PostState { focus: number; aperture: number; smoke: number; beams: number }

/** Renders the scene, then ambient occlusion, ray-marched light and smoke, and a gathered depth of field. */
export class CinePass extends Pass {
  ao = true; volume = true; dof = true; taps = 40
  state: PostState = { focus: 30, aperture: 1, smoke: 1, beams: 0 }
  occluder = new THREE.Matrix4()
  occlude = { value: 1 }
  private rt: THREE.WebGLRenderTarget; private aoRT: THREE.WebGLRenderTarget; private volRT: THREE.WebGLRenderTarget; private mixRT: THREE.WebGLRenderTarget
  private aoM: THREE.ShaderMaterial; private volM: THREE.ShaderMaterial; private mixM: THREE.ShaderMaterial; private dofM: THREE.ShaderMaterial
  private q = new FullScreenQuad()
  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, u: WorldUniforms, msaa: number) {
    super()
    const hdr = { type: THREE.HalfFloatType, depthBuffer: false }
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: msaa })
    this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
    this.aoRT = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.volRT = new THREE.WebGLRenderTarget(4, 4, hdr); this.mixRT = new THREE.WebGLRenderTarget(4, 4, hdr)
    const base = { tDepth: { value: this.rt.depthTexture }, uProjInv: { value: camera.projectionMatrixInverse }, uViewInv: { value: camera.matrixWorld }, uNF: { value: new THREE.Vector2(camera.near, camera.far) }, uPx: { value: new THREE.Vector2() } }
    const M = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms: { ...base, uPx: { value: new THREE.Vector2() }, ...uniforms }, depthTest: false, depthWrite: false })

    this.aoM = M(/* glsl */ `varying vec2 vUv; uniform vec2 uPx; uniform mat4 uProj; ${DEPTH}
      void main(){
        float d = rawDepth(vUv); if(d > .99995){ gl_FragColor = vec4(1.); return; }
        vec3 p = viewPos(vUv, d);
        vec3 r = viewPos(vUv + vec2(uPx.x, 0.), rawDepth(vUv + vec2(uPx.x, 0.))) - p, l = p - viewPos(vUv - vec2(uPx.x, 0.), rawDepth(vUv - vec2(uPx.x, 0.)));
        vec3 t = viewPos(vUv + vec2(0., uPx.y), rawDepth(vUv + vec2(0., uPx.y))) - p, b = p - viewPos(vUv - vec2(0., uPx.y), rawDepth(vUv - vec2(0., uPx.y)));
        vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
        float R = mix(.55, 2.2, smoothstep(20., 90., -p.z)), rot = ign(gl_FragCoord.xy) * 6.2832, o = 0.;
        vec2 scale = R * vec2(uProj[0][0], uProj[1][1]) * .5 / -p.z;
        for(int i = 0; i < 14; i++){
          float k = (float(i) + .5) / 14., a = rot + float(i) * 2.39996; vec2 uv = vUv + vec2(cos(a), sin(a)) * sqrt(k) * scale;
          vec3 v = viewPos(uv, rawDepth(uv)) - p; float dd = dot(v, v);
          o += max(dot(v, n) / sqrt(dd + 1e-5) - .12, 0.) * smoothstep(R * R * 1.6, 0., dd);
        }
        gl_FragColor = vec4(vec3(clamp(1. - o / 14. * 2.6, 0., 1.)), 1.);
      }`, { uProj: { value: camera.projectionMatrix } })

    this.volM = M(/* glsl */ `precision highp sampler3D; varying vec2 vUv; uniform sampler3D tNoise; uniform float uTime, uNight, uOcc, uSmoke, uBeams; uniform vec3 uSun; uniform mat4 uBox; ${DEPTH}
      float lit(vec3 p){                                           // analytic shadow volume of the monolith
        vec3 o = (uBox * vec4(p, 1.)).xyz, d = (uBox * vec4(uSun, 0.)).xyz, e = vec3(4.07, 8.25, .33);
        vec3 a = (-e - o) / d, b = (e - o) / d, lo = min(a, b), hi = max(a, b);
        float n = max(max(lo.x, lo.y), lo.z), f = min(min(hi.x, hi.y), hi.z);
        return 1. - uOcc * step(n, f) * step(0., f);
      }
      float beam(vec3 p, vec3 o, vec3 dir){ vec3 v = p - o; float h = dot(v, dir); float r = length(v - dir * h); return h < 0. ? 0. : exp(-pow(r / (.35 + h * .050), 2.) * 2.) / (1. + h * .035); }
      void main(){
        float d = rawDepth(vUv); vec3 vp = viewPos(vUv, d);
        vec3 ro = uViewInv[3].xyz, rd = mat3(uViewInv) * vp; float far = min(length(rd), 130.); rd = normalize(rd);
        const int N = 22; float ds = far / float(N), t = ds * ign(gl_FragCoord.xy), tr = 1.; vec3 s = vec3(0.);
        float mu = dot(rd, uSun), g = .78, hg = (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5) * .009;
        float low = smoothstep(.12, .5, uNight), eve = smoothstep(.5, 1., uNight);
        vec3 sunC = mix(mix(vec3(.30, .30, .28), vec3(3.0, 1.7, .75), low), vec3(1.6, .60, .62), eve) * (hg * 1.4 + .25);
        vec3 amb = mix(mix(vec3(.50, .72, .92), vec3(.62, .46, .46), low), vec3(.34, .26, .48), eve);
        vec3 b1 = normalize(vec3(.42 + .12 * sin(uTime * .16), 1., .10)), b2 = normalize(vec3(-.42 - .12 * sin(uTime * .13 + 2.), 1., -.05));
        for(int i = 0; i < N; i++){
          vec3 p = ro + rd * t;
          vec3 w = vec3(uTime * .010, -uTime * .006, uTime * .004);
          float n1 = texture(tNoise, p * .021 + w).r, n2 = texture(tNoise, p * .067 + w * 2.6 + n1 * .5).r;
          float wisp = smoothstep(.40, .78, n1 * .62 + n2 * .48);
          float dens = mix(.08, .20, low) * (.0014 + exp(-max(p.y, 0.) * .27) * (.002 + wisp * .050) * uSmoke + wisp * .006 * exp(-max(p.y - 6., 0.) * .09));
          vec3 L = amb + sunC * lit(p);
          L += uBeams * (vec3(2.4, 1.5, .35) * beam(p, vec3(-15., 0., -9.), b1) + vec3(.35, 1.5, 2.2) * beam(p, vec3(15., 0., -11.), b2));
          float a = exp(-dens * ds); s += tr * L * (1. - a); tr *= a; t += ds;
        }
        gl_FragColor = vec4(s, tr);
      }`, { tNoise: { value: smokeVolume() }, uTime: u.uTime, uNight: u.uNight, uSun: u.uSun, uBox: { value: this.occluder }, uOcc: this.occlude, uSmoke: { value: 1 }, uBeams: { value: 0 } })

    this.mixM = M(/* glsl */ `varying vec2 vUv; uniform sampler2D tScene, tAO, tVol; uniform vec2 uPx; uniform float uAO, uVol; ${DEPTH}
      void main(){
        vec3 c = texture2D(tScene, vUv).rgb; float z = linearZ(vUv);
        float ao = 0., wa = 0.; vec4 vol = vec4(0.); float wv = 0.;
        for(int y = -2; y < 2; y++) for(int x = -2; x < 2; x++){
          vec2 o = (vec2(x, y) + .5) * uPx; float w = 1. / (1e-3 + abs(linearZ(vUv + o) - z) / z * 30.);
          w = min(w, 40.);
          ao += texture2D(tAO, vUv + o).r * w; wa += w; vol += texture2D(tVol, vUv + o * 1.6) * w; wv += w;
        }
        ao /= wa; vol /= wv;
        float bright = smoothstep(.5, 1.6, max(c.r, max(c.g, c.b)));   // light sources are never occluded
        c *= mix(1., mix(ao, 1., bright), uAO);
        c = mix(c, c * vol.a + vol.rgb, uVol);
        gl_FragColor = vec4(c, z);
      }`, { tScene: { value: this.rt.texture }, tAO: { value: this.aoRT.texture }, tVol: { value: this.volRT.texture }, uAO: { value: 1 }, uVol: { value: 1 } })

    this.dofM = M(/* glsl */ `varying vec2 vUv; uniform sampler2D tMix; uniform vec2 uPx; uniform float uFocus, uAperture, uMax; uniform int uTaps;
      float coc(float z){ return clamp((z - uFocus) / z * uAperture, -1., 1.) * uMax; }
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
      void main(){
        vec4 c0 = texture2D(tMix, vUv); float me = coc(c0.a); vec3 s = c0.rgb; float w = 1., rot = ign(gl_FragCoord.xy) * 6.2832;
        for(int i = 0; i < 48; i++){ if(i >= uTaps) break;
          float r = sqrt((float(i) + .5) / float(uTaps)), a = float(i) * 2.39996 + rot; float R = r * uMax;
          vec4 c = texture2D(tMix, vUv + vec2(cos(a), sin(a)) * R * uPx); float k = coc(c.a);
          float reach = k > 0. ? min(k, max(abs(me), 0.) + (c.a < c0.a ? k : 0.)) : -k;   // the far field may not bleed over a sharp subject
          float g = smoothstep(R - 1.2, R + .4, reach); float hl = 1. + 2.5 * smoothstep(1., 3., max(c.r, c.g)); s += c.rgb * g * hl; w += g * hl;
        }
        gl_FragColor = vec4(s / w, 1.);
      }`, { tMix: { value: this.mixRT.texture }, uFocus: { value: 30 }, uAperture: { value: 1 }, uMax: { value: 12 }, uTaps: { value: 40 } })
  }
  setSize(w: number, h: number) {
    this.rt.setSize(w, h); this.mixRT.setSize(w, h)
    const a = [Math.ceil(w / 2), Math.ceil(h / 2)] as const, v = [Math.ceil(w / 3), Math.ceil(h / 3)] as const
    this.aoRT.setSize(...a); this.volRT.setSize(...v)
    this.aoM.uniforms.uPx.value.set(1 / w, 1 / h); this.mixM.uniforms.uPx.value.set(2 / w, 2 / h); this.dofM.uniforms.uPx.value.set(1 / w, 1 / h)
    this.dofM.uniforms.uMax.value = h * .0135
  }
  private draw(r: THREE.WebGLRenderer, m: THREE.Material, t: THREE.WebGLRenderTarget | null) { this.q.material = m; r.setRenderTarget(t); this.q.render(r) }
  render(r: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget) {
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.camera)
    if (this.ao) this.draw(r, this.aoM, this.aoRT)
    if (this.volume) { this.volM.uniforms.uSmoke.value = this.state.smoke; this.volM.uniforms.uBeams.value = this.state.beams; this.draw(r, this.volM, this.volRT) }
    this.mixM.uniforms.uAO.value = +this.ao; this.mixM.uniforms.uVol.value = +this.volume
    this.draw(r, this.mixM, this.mixRT)
    this.dofM.uniforms.uTaps.value = this.dof ? this.taps : 0
    this.dofM.uniforms.uFocus.value = this.state.focus; this.dofM.uniforms.uAperture.value = this.state.aperture
    this.draw(r, this.dofM, this.renderToScreen ? null : write)
  }
  dispose() { for (const t of [this.rt, this.aoRT, this.volRT, this.mixRT]) t.dispose(); for (const m of [this.aoM, this.volM, this.mixM, this.dofM]) m.dispose(); this.q.dispose() }
}

/** Film curve, vignette, a touch of colour, lens fringing and grain. */
export const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: VERT,
  fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uTime;
    vec3 film(vec3 x){ return (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); }
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main(){
      vec2 q = vUv - .5; float r2 = dot(q, q); vec2 ca = q * r2 * .006;
      vec3 c = vec3(texture2D(tDiffuse, vUv + ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - ca).b);
      c = clamp(film(max(c, 0.) * .92), 0., 1.);
      c = clamp(mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.22), 0., 1.);
      c *= 1. - r2 * .16;
      c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
      gl_FragColor = vec4(c + (h(gl_FragCoord.xy) - .5) * .010, 1.);
    }`,
}
