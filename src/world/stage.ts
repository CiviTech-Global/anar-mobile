import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { buildAlborz, buildCity, buildRoofs, buildTrees, type WorldUniforms } from './city'
import { buildGround } from './ground'
import { arilMaterial, buildMotes, buildSky, dressDevice, Flock, studioEnv } from './life'
import { bakeFbm } from './glsl'
import { CinePass, GradeShader } from './post'
import { buildWord } from './word'

export const LAYERS = ['glass', 'display', 'mid', 'board', 'battery', 'camera', 'back'] as const
export type Layer = (typeof LAYERS)[number]
const SPREAD: Record<Layer, number> = { glass: 9.5, display: 6.6, mid: 3.4, board: 0, battery: 0, camera: -3.6, back: -7.4 }

/** Everything the scroll timeline can move. */
export interface StageState {
  dist: number; camY: number; camX: number; off: number; offY: number
  rx: number; ry: number; rz: number; py: number; explode: number; lift: number
  night: number; aperture: number; smoke: number; beams: number; focusDim: number; word: number
  follow: Record<Layer | 'whole', number>
}

const QUALITY = [
  { dpr: .8, ao: false, dof: false, volume: false, taps: 0 },
  { dpr: 1.25, ao: false, dof: false, volume: true, taps: 0 },
  { dpr: 1.15, ao: true, dof: true, volume: true, taps: 26 },
  { dpr: 1.6, ao: true, dof: true, volume: true, taps: 44 },
]

const BLUE = new THREE.Color(0x2f62ff), GOLD = new THREE.Color(0xffa050), RUBY = new THREE.Color(0xe00a1e)

export class Stage {
  state: StageState
  level: number
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(30, 1, .5, 1200)
  private u: WorldUniforms = { uTime: { value: 0 }, uNight: { value: 0 }, uSun: { value: new THREE.Vector3() }, uFbm: { value: bakeFbm() } }
  private phone = new THREE.Group(); private layers = {} as Record<Layer, THREE.Object3D>; private mats = {} as Record<Layer, THREE.MeshStandardMaterial[]>
  private sun = new THREE.DirectionalLight(0x2f62ff, 7); private hemi = new THREE.HemisphereLight(0x3a5cff, 0x02030c, .9); private key = new THREE.DirectionalLight(0xdfe8ff, .55)
  private cine: CinePass; private bloom: UnrealBloomPass; private composer: EffectComposer; private grade: ShaderPass
  private flock: Flock; private word?: THREE.Mesh; private arils?: THREE.InstancedMesh; private arilHome: { p: THREE.Vector3; s: number; w: number }[] = []
  private pixel = { value: 900 }; private pointer = new THREE.Vector2(); private drift = new THREE.Vector2()
  private look = new THREE.Vector3(); private tmp = new THREE.Vector3(); private o = new THREE.Object3D()
  private raf = 0; private last = 0; private slow = 0; private frames = 0; private fixed: boolean
  private w = 1; private h = 1
  /** Camera distance on arrival; the title is sized against it. */
  baseDist = 41

  constructor(private canvas: HTMLCanvasElement, private side: 1 | -1, private low: boolean, private title: string, level?: number) {
    this.fixed = level !== undefined
    this.cam.layers.enable(1)
    this.level = level ?? (low ? 1 : 3)
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    this.r.toneMapping = THREE.NoToneMapping
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap
    this.r.info.autoReset = false
    this.state = {
      dist: 41, camY: 4.4, camX: 0, word: 1, off: 0, offY: 0, rx: 0, ry: Math.PI - .46 * side, rz: 0, py: 8.25, explode: 0, lift: 0,
      night: 0, aperture: .5, smoke: 1, beams: 0, focusDim: 0,
      follow: { whole: 1, glass: 0, display: 0, mid: 0, board: 0, battery: 0, camera: 0, back: 0 },
    }
    this.u.uSun.value.set(.085 * side, .165, -1).normalize()
    this.scene.add(this.cam, buildSky(this.u), this.phone, this.hemi, this.key, this.key.target, this.sun, this.sun.target)
    this.sun.position.copy(this.u.uSun.value).multiplyScalar(120)
    this.sun.castShadow = true
    const sc = this.sun.shadow; sc.mapSize.setScalar(low ? 1024 : 2048); sc.radius = 5; sc.bias = -.0006; sc.normalBias = .06; sc.autoUpdate = false
    Object.assign(sc.camera, { left: -46, right: 46, top: 40, bottom: -30, near: 20, far: 220 }); sc.camera.updateProjectionMatrix()

    this.flock = new Flock(low ? 60 : 150, this.u)
    this.scene.add(this.flock.mesh, buildMotes(this.u, low ? 500 : 1500, this.pixel))

    this.cine = new CinePass(this.scene, this.cam, this.u, 4)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .42, .7, 1.0)
    this.grade = new ShaderPass(GradeShader)
    this.composer = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }))
    for (const p of [this.cine, this.bloom, this.grade]) this.composer.addPass(p)
    addEventListener('pointermove', e => this.pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1), { passive: true })
  }

  async load(base: string) {
    const gl = new GLTFLoader(), get = (n: string) => gl.loadAsync(`${base}models/${n}.glb`)
    const [mate, milad, aril, city] = await Promise.all([get('mate'), get('milad'), get('aril'), fetch(`${base}data/city.json`).then(r => r.json() as Promise<number[][]>)])
    const env = studioEnv(this.r)
    for (const k of LAYERS) {
      const l = mate.scene.getObjectByName(`L_${k}`)!
      this.layers[k] = l; this.mats[k] = dressDevice(l, env)
    }
    this.phone.add(mate.scene)

    const { mesh, list } = buildCity(city, this.u, this.low)
    const { ground, shadow } = buildGround(this.u, this.low)
    this.scene.add(mesh, buildRoofs(list, this.u, this.low), buildTrees(list, this.u, this.low), buildAlborz(this.u, this.low), ground, shadow)
    const tower = milad.scene; tower.position.set(-108 * this.side, 0, -205); tower.scale.setScalar(1.15)
    this.scene.add(tower)

    let seed: THREE.BufferGeometry | undefined
    aril.scene.traverse(o => { if (o instanceof THREE.Mesh) seed = o.geometry })
    const n = this.low ? 14 : 26
    this.arils = new THREE.InstancedMesh(seed!, arilMaterial(this.u, env), n)
    this.arils.castShadow = true; this.arils.frustumCulled = false
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, r = 5.4 + (i % 9) * 1.05, lying = i % 4 === 0
      this.arilHome.push({ p: new THREE.Vector3(Math.cos(a) * r, lying ? .3 : 1.2 + (i * 7.3 % 15), Math.sin(a) * r * .9 + 1), s: lying ? .38 : .22 + (i * 3.7 % 1) * .30, w: lying ? 0 : .3 + (i * 1.7 % 1) * .6 })
      this.arils.setColorAt(i, RUBY)
    }
    this.scene.add(this.arils)
    this.scene.add(this.word = await buildWord(this.title))
    this.resize()
    await this.r.compileAsync(this.scene, this.cam)
    this.frame(performance.now(), true)
  }

  resize() {
    const q = QUALITY[this.level], w = this.canvas.clientWidth, h = this.canvas.clientHeight, d = Math.min(devicePixelRatio, q.dpr) * (q.dpr < 1 ? 1 : 1)
    if (!w || !h) return
    this.w = w; this.h = h
    const dpr = q.dpr < 1 ? q.dpr : d
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false)
    this.composer.setPixelRatio(dpr); this.composer.setSize(w, h)
    this.cam.aspect = w / h
    this.pixel.value = h * dpr / (2 * Math.tan(this.cam.fov * Math.PI / 360))
    Object.assign(this.cine, { ao: q.ao, dof: q.dof, volume: q.volume, taps: q.taps })
  }

  private frame(now: number, still = false) {
    const s = this.state, dt = Math.min((now - this.last) / 1000, .05), t = (this.u.uTime.value += still ? 0 : dt)
    this.last = now
    this.u.uNight.value = s.night
    // the glow sits behind the phone, dips to the horizon for golden hour, then lifts again
    const dawn = THREE.MathUtils.smoothstep(s.night, .12, .5) * (1 - THREE.MathUtils.smoothstep(s.night, .55, .85))
    this.u.uSun.value.set(.12 * dawn * this.side, .17 - .12 * dawn, -1).normalize()
    this.sun.position.copy(this.u.uSun.value).multiplyScalar(120); this.sun.position.y = Math.max(this.sun.position.y, 6)
    this.sun.color.copy(BLUE).lerp(GOLD, dawn); this.sun.intensity = 7
    this.hemi.intensity = .9; this.key.intensity = 1.1
    this.drift.lerp(this.pointer, 1 - Math.exp(-dt * 2.4))

    this.phone.position.set(0, s.py + Math.sin(t * .8) * .16 * Math.min(1, (s.py - 8.25) * .3), 0)
    this.phone.rotation.set(s.rx, s.ry + Math.sin(t * .35) * .05 + this.drift.x * .09, s.rz)
    for (const k of LAYERS) {
      const l = this.layers[k], out = k === 'back' || k === 'camera'
      l.position.set(0, out ? s.lift * 19 : 0, SPREAD[k] * s.explode - (out ? s.lift * 5 : 0))
      l.visible = !(out && s.lift > .97)
      const on = 1 - s.focusDim * (1 - Math.min(1, s.follow[k] * 1.4))
      for (const m of this.mats[k]) { m.envMapIntensity = THREE.MathUtils.lerp(.35, 1, on) * (/^(Plate|Steel|OledBack)$/.test(m.name) ? .4 : 1); if (m.name.startsWith('Screen_')) m.emissiveIntensity = THREE.MathUtils.lerp(.6, 1.1, on) }
    }
    if (this.word) { // the title stands behind the phone and sinks into the water as the phone lifts
      const span = 2 * (this.baseDist + 7) * Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect, narrow = this.cam.aspect < .9, k = span * (narrow ? .9 : .86)
      this.word.scale.setScalar(k); this.word.visible = s.word > .01
      this.word.position.set(0, (narrow ? 19.4 : 10.2) - (1 - s.word) * 26, -7)
    }
    this.phone.updateMatrixWorld(true)
    this.look.set(0, s.py, 0).multiplyScalar(s.follow.whole)
    let sum = s.follow.whole
    for (const k of LAYERS) if (s.follow[k] > .001) {
      this.tmp.set(0, k === 'camera' ? 4.4 : k === 'board' ? 2.4 : k === 'battery' ? -2.4 : 0, 0).applyMatrix4(this.layers[k].matrixWorld)
      this.look.addScaledVector(this.tmp, s.follow[k]); sum += s.follow[k]
    }
    this.look.divideScalar(sum || 1)
    this.cam.position.set(this.look.x + s.camX - this.drift.x * 1.1, Math.max(1.1, this.look.y + s.camY - 8.25 * s.follow.whole * (1 - s.explode) + this.drift.y * .7), this.look.z + s.dist)
    this.cam.lookAt(this.look)
    this.cam.setViewOffset(this.w, this.h, s.off * this.side * this.w, s.offY * this.h, this.w, this.h)
    this.cam.updateMatrixWorld()

    this.cine.state.focus = this.cam.position.distanceTo(this.look); this.cine.state.aperture = s.aperture
    this.cine.state.smoke = s.smoke; this.cine.state.beams = s.beams
    this.cine.occluder.copy(this.phone.matrixWorld).invert(); this.cine.occlude.value = Math.max(0, 1 - s.explode * 4)
    if (!still || !this.frames) this.flock.step(still ? .016 : dt, t)
    if (this.arils) {
      const fade = Math.max(0, 1 - s.explode * 1.6)
      this.arils.visible = fade > 0
      this.arilHome.forEach(({ p, s: k, w }, i) => {
        this.o.position.set(p.x + Math.sin(t * w + i) * .3 * w, p.y + Math.sin(t * w * 1.3 + i * 2) * .7 * w + (w ? (1 - fade) * 12 : 0), p.z)
        this.o.rotation.set(i + t * w * .5, i * 2 + t * w * .4, i * 3); this.o.scale.setScalar(k * fade); this.o.updateMatrix()
        this.arils!.setMatrixAt(i, this.o.matrix)
      })
      this.arils.instanceMatrix.needsUpdate = true
    }
    this.grade.uniforms.uTime.value = t % 10
    if (this.frames % 2 === 0) this.sun.shadow.needsUpdate = true
    this.r.info.reset()
    this.composer.render(dt)
    this.frames++
    if (!still) this.watchBudget(dt)
  }

  /** Step quality down when frames run long, so slower machines keep a smooth scroll. */
  private watchBudget(dt: number) {
    if (this.fixed || !this.level || this.frames < 45) return
    this.slow = this.slow ? this.slow * .96 + dt * 40 : dt * 1000
    if (this.slow > [0, 36, 28, 19][this.level]) { this.level--; this.frames = 0; this.slow = 0; this.resize() }
  }

  start() { if (!this.raf) { this.last = performance.now(); const loop = (n: number) => { this.raf = requestAnimationFrame(loop); this.frame(n) }; this.raf = requestAnimationFrame(loop) } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0 }
  get stats() { return { calls: this.r.info.render.calls, tris: this.r.info.render.triangles, level: this.level, ms: +this.slow.toFixed(1) } }
}
