import * as THREE from 'three'

/** One giant word drawn to a texture and cut out by alpha, so the phone, the haze and the water all treat it as a solid object. */
export async function buildWord(text: string) {
  const fa = /[\u0600-\u06ff]/.test(text), font = fa ? "800 400px 'Changa'" : "400 400px 'Krona One'"
  await document.fonts.load(font, text)
  const c = document.createElement('canvas'), g = c.getContext('2d')!
  g.font = font
  let m = g.measureText(text)
  const W = 2048, size = 400 * (W - 40) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight)
  g.font = font.replace('400px', size + 'px'); m = g.measureText(text)
  const H = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + 40
  c.width = W; c.height = H
  g.font = font.replace('400px', size + 'px'); g.fillStyle = '#fff'; g.direction = fa ? 'rtl' : 'ltr'; g.textAlign = 'left'
  m = g.measureText(text)
  g.fillText(text, 20 + m.actualBoundingBoxLeft, 20 + m.actualBoundingBoxAscent)
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: t } }, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; void main(){
      float a = texture2D(t, vUv).a; a = clamp((a - .5) / max(fwidth(a), 1e-4) + .5, 0., 1.); if(a < .05) discard;
      vec3 c = mix(vec3(.09, .22, 1.1), vec3(.44, .62, 1.55), smoothstep(-.1, 1., vUv.y + (abs(vUv.x - .5) - .3) * .9));
      gl_FragColor = vec4(c, a); }`,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, H / W), mat); mesh.frustumCulled = false
  return mesh
}
