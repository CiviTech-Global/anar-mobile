import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { dressDevice, studioEnv } from './life'

/** A single device on a turntable. Drag to turn, or use the view buttons. */
export class Viewer {
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(24, 1, .5, 300)
  private ctl: OrbitControls; private raf = 0; private ro: ResizeObserver; private goal: number | null = null; private dead = false
  constructor(private canvas: HTMLCanvasElement, private still: boolean) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05
    this.ctl = new OrbitControls(this.cam, canvas)
    Object.assign(this.ctl, { enableZoom: false, enablePan: false, enableDamping: true, minPolarAngle: 1.1, maxPolarAngle: 1.9, autoRotate: !still, autoRotateSpeed: 1.1 })
    canvas.style.touchAction = 'pan-y'
    this.ctl.addEventListener('start', () => { this.goal = null; this.ctl.autoRotate = false })
    const k = new THREE.DirectionalLight(0xffffff, 1.6); k.position.set(-8, 12, 16)
    const b = new THREE.DirectionalLight(0xffffff, 1.3); b.position.set(8, 8, -16)
    this.scene.add(k, b, new THREE.HemisphereLight(0xffffff, 0xcfe6f5, 1.1))
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(canvas)
  }
  private size = new THREE.Vector3(8, 16, 1)
  private fit() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return
    this.r.setSize(w, h, false); this.cam.aspect = w / h
    const t = Math.tan(this.cam.fov * Math.PI / 360), across = Math.hypot(this.size.x, this.size.z)
    const d = Math.max(this.size.y / 2 / t, across / 2 / t / this.cam.aspect) * 1.38 + this.size.z / 2
    this.cam.position.setLength(d || 60); this.cam.updateProjectionMatrix()
  }
  async show(url: string, startAngle: number) {
    const g = await new GLTFLoader().loadAsync(url)
    if (this.dead) return
    dressDevice(g.scene, studioEnv(this.r))
    const box = new THREE.Box3().setFromObject(g.scene); box.getSize(this.size); g.scene.position.sub(box.getCenter(new THREE.Vector3()))
    this.scene.add(g.scene)
    this.cam.position.set(Math.sin(startAngle), .12, Math.cos(startAngle)); this.fit()
    const loop = () => {
      this.raf = requestAnimationFrame(loop)
      if (this.goal !== null) {
        const a = this.ctl.getAzimuthalAngle(); let d = this.goal - a; d = Math.atan2(Math.sin(d), Math.cos(d))
        const step = this.still ? d : d * .09, r = Math.hypot(this.cam.position.x, this.cam.position.z)
        this.cam.position.x = Math.sin(a + step) * r; this.cam.position.z = Math.cos(a + step) * r
        if (Math.abs(d) < .003) this.goal = null
      }
      this.ctl.update(); this.r.render(this.scene, this.cam)
    }
    loop()
  }
  turnTo(angle: number) { this.ctl.autoRotate = false; this.goal = angle }
  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.ctl.dispose()
    this.scene.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); const m = o.material as THREE.MeshStandardMaterial; m.emissiveMap?.dispose(); m.map?.dispose(); m.dispose() } })
    this.r.dispose(); this.r.forceContextLoss()
  }
}
