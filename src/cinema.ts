import gsap from 'gsap'
import type { Stage } from './world/stage'

/** One scroll timeline drives the city, the phone and the words together. */
export function buildCinema(stage: Stage | null, side: 1 | -1) {
  const root = document.querySelector<HTMLElement>('.cinema')!, $ = (s: string) => root.querySelector<HTMLElement>(s)!
  const steps = [...root.querySelectorAll<HTMLElement>('.anatomy li')]
  const narrow = innerWidth / innerHeight < .9
  const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: .6, invalidateOnRefresh: true } })
  const away = narrow ? 1.42 : 1

  // words
  tl.to($('.hero'), { y: -90, autoAlpha: 0, duration: .8, ease: 'power1.in' }, .15)
    .fromTo($('.anatomy h2'), { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: .5, ease: 'power2.out' }, 1.5)
    .to($('.anatomy h2'), { autoAlpha: 0, y: -50, duration: .35, ease: 'power1.in' }, 2.35)
  steps.forEach((s, i) => {
    const at = 3 + i * 1.8
    tl.fromTo(s, { autoAlpha: 0, y: 70 }, { autoAlpha: 1, y: 0, duration: .45, ease: 'power2.out' }, at)
      .to(s, { autoAlpha: 0, y: -50, duration: .35, ease: 'power1.in' }, at + 1.3)
  })
  tl.to($('.scrim'), { autoAlpha: 0, duration: .8 }, 9.9)
    .to($('.flood'), { clipPath: 'circle(75% at 50% 50%)', duration: .75, ease: 'power2.in' }, 11.25)

  if (stage) {
    const s = stage.state, f = s.follow
    s.offY = narrow ? .03 : 0; s.dist = 41 * (narrow ? 1.5 : 1)
    const side_ = (v: number) => (narrow ? 0 : v)
    // the title sinks; the phone lifts off and comes apart
    s.off = 0; stage.baseDist = s.dist
    tl.to(s, { word: 0, duration: 1.2, ease: 'power2.in' }, .1)
    if (narrow) tl.to(s, { offY: .17, duration: 1.9 }, .2)
    tl.to(s, { night: .1, duration: 2.4, ease: 'none' }, 0)
      .to(s, { py: 17, duration: 1.7 }, .3).to(s, { dist: 60 * away, camY: 5, aperture: .9, off: side_(.13), duration: 1.9 }, .2)
      .to(s, { ry: Math.PI - .95 * side, rx: .2, duration: 1.9 }, .3).to(s, { explode: 1, duration: 1.5 }, .9)
      .to(s, { smoke: .6, duration: 1.4 }, 1.6)
    // display
      .to(s, { ry: .75 * side, rx: .12, dist: 39 * away, camY: 3, aperture: 1.2, night: .24, focusDim: 1, off: side_(.17), duration: 1 }, 2.45).to(f, { whole: 0, glass: 1, duration: .9 }, 2.45)
    // camera
      .to(s, { ry: Math.PI - .5 * side, rx: .16, dist: 31 * away, camY: 2, night: .5, duration: 1 }, 4.25).to(f, { glass: 0, camera: .72, back: .72, duration: .9 }, 4.25)
    // processor: the back and cameras rise out of the way
      .to(s, { lift: 1, ry: Math.PI - .42 * side, rx: .28, dist: 25 * away, camY: 4, night: .72, duration: 1 }, 6.05).to(f, { camera: 0, back: 0, board: 1, duration: .9 }, 6.05)
    // battery
      .to(s, { ry: Math.PI + .38 * side, rx: .06, dist: 28 * away, camY: 1, night: 1, beams: .8, duration: 1 }, 7.85).to(f, { board: 0, battery: 1, duration: .9 }, 7.85)
    // back together, turn, and into the screen
      .to(s, { lift: 0, explode: 0, focusDim: 0, duration: 1.1 }, 9.7).to(f, { battery: 0, whole: 1, duration: .8 }, 9.6)
      .to(s, { ry: side > 0 ? Math.PI * 2 : 0, rx: 0, dist: 44 * away, camY: 8.25, off: 0, offY: 0, duration: 1.2 }, 9.7)
      .to(s, { dist: 6, aperture: .4, duration: 1.15, ease: 'power3.in' }, 10.85)
  }
  tl.to({}, { duration: .05 }, 12)
  return tl
}
