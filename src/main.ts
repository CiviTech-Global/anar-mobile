import './styles/main.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Flip } from 'gsap/Flip'
import Lenis from 'lenis'
import { COPY, STORIES, readingTime } from './content/copy'
import { DEVICES, ROWS, byId, num, type Lang } from './content/devices'
import { compareTable, scaleLegend, scaleRects } from './content/compare'
import { buildCinema } from './cinema'

gsap.registerPlugin(ScrollTrigger, Flip)
const $ = <E extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<E>(s)!
const $$ = <E extends HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<E>(s)]
const lang = document.documentElement.lang as Lang, c = COPY[lang], BASE = import.meta.env.BASE_URL
const side: 1 | -1 = lang === 'fa' ? 1 : -1
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const small = matchMedia('(pointer: coarse), (max-width: 760px)').matches
const params = new URLSearchParams(location.search)

/* ---------------------------------------------------------------- scrolling */
const lenis = calm ? null : new Lenis({ lerp: .11, wheelMultiplier: .95 })
if (lenis) { lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0) }
const goTo = (el: Element) => { if (lenis) lenis.scrollTo(el as HTMLElement, { duration: 1.5, offset: el.id === 'top' ? 0 : 1 }); else el.scrollIntoView() }

/* ---------------------------------------------------------------- the city */
const webgl = (() => { try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false } })()
if (!calm && webgl) {
  document.documentElement.classList.add('cinematic')
  const canvas = $<HTMLCanvasElement>('.world')
  import('./world/stage').then(async ({ Stage }) => {
    const stage = new Stage(canvas, side, small, c.word, params.has('q') ? +params.get('q')! : undefined)
    buildCinema(stage, side)
    order()
    await stage.load(BASE)
    canvas.classList.add('on')
    new IntersectionObserver(([e]) => (e.isIntersecting && !document.querySelector('dialog[open]') ? stage.start() : stage.stop())).observe($('.cinema__pin'))
    addEventListener('anar:dialog', e => ((e as CustomEvent<boolean>).detail ? stage.stop() : ScrollTrigger.isInViewport($('.cinema__pin')) && stage.start()))
    addEventListener('resize', () => stage.resize())
    if (import.meta.env.DEV || params.has('q')) Object.assign(window, { stage })
  }).catch(err => { console.error(err); document.documentElement.classList.remove('cinematic'); ScrollTrigger.refresh() })
}

/* ---------------------------------------------------------------- entrances */
if (!calm) {
  document.fonts.ready.then(() => gsap.from('.hero .line > span', { yPercent: 105, duration: 1.5, ease: 'expo.out', stagger: .14 }))
  gsap.from('.hero p, .hero .acts', { opacity: 0, y: 26, duration: 1.2, ease: 'power3.out', delay: .6, stagger: .12, clearProps: 'transform' })
  gsap.fromTo('.manifesto span', { opacity: .16 }, { opacity: 1, stagger: .5, ease: 'none', scrollTrigger: { trigger: '.manifesto p', start: 'top 78%', end: 'bottom 48%', scrub: true } })
  for (const p of $$('.panel')) gsap.fromTo($('.panel__in', p), { clipPath: 'inset(10vh 4vw 0vh 4vw)' }, { clipPath: 'inset(0vh 0vw 0vh 0vw)', ease: 'none', scrollTrigger: { trigger: p, start: 'top 92%', end: 'top 12%', scrub: true } })
  for (const i of $$('.story__i img')) gsap.fromTo(i, { yPercent: -5, scale: 1.12 }, { yPercent: 5, scale: 1.12, ease: 'none', scrollTrigger: { trigger: i.parentElement!, scrub: true } })
  for (const t of $$('.tile')) gsap.fromTo(t, { clipPath: 'inset(22% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: t, start: 'top 90%', once: true } })
  for (const g of $$('.ghost')) gsap.fromTo(g, { xPercent: 12 * side }, { xPercent: -12 * side, ease: 'none', scrollTrigger: { trigger: g.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } })
  gsap.from('.foot__mark', { yPercent: 55, ease: 'none', scrollTrigger: { trigger: 'footer', start: 'top 70%', end: 'bottom bottom', scrub: true } })
}
/** The cinema timeline is created after the others but sits first on the page. */
function order() { ScrollTrigger.sort((a: ScrollTrigger, b: ScrollTrigger) => a.trigger!.compareDocumentPosition(b.trigger!) & 4 ? -1 : 1); ScrollTrigger.refresh() }

/* ---------------------------------------------------------------- header */
const top = $('.top'), menu = $('#menu'), burger = $('.burger'), links = $$<HTMLAnchorElement>('.top nav a')
for (const s of $$('[data-tone]').filter(e => e !== top)) ScrollTrigger.create({ trigger: s, start: 'top 36px', end: 'bottom 36px', onToggle: t => {
  if (!t.isActive) return
  top.dataset.tone = s.dataset.tone
  for (const a of links) if (a.hash === `#${s.id}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current')
} })
let lastY = scrollY
addEventListener('scroll', () => {
  const y = scrollY, d = y - lastY
  if (Math.abs(d) < 6) return
  const inCinema = y < $('.cinema').offsetHeight - innerHeight
  top.classList.toggle('away', d > 0 && y > 200 && !top.contains(document.activeElement) && !!menu.hidden)
  top.classList.toggle('solid', !inCinema && y > 200)
  lastY = y
}, { passive: true })
top.addEventListener('focusin', () => top.classList.remove('away'))
function toggleMenu(open: boolean) {
  burger.setAttribute('aria-expanded', String(open)); top.classList.toggle('solid', false)
  if (open) { menu.hidden = false; top.dataset.tone = 'cobalt'; lenis?.stop(); if (!calm) gsap.fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .8, ease: 'expo.out' }) }
  else { menu.hidden = true; lenis?.start(); ScrollTrigger.update() }
}
burger.addEventListener('click', () => toggleMenu(!!menu.hidden))
$('[data-search]').addEventListener('click', () => { goTo($('#devices')); $('#q').focus({ preventScroll: true }) })

/* ---------------------------------------------------------------- collection */
const grid = $('.grid'), cards = $$('.card'), q = $<HTMLInputElement>('#q'), none = $('.none')
let filter = 'all'
function applyFilter() {
  const t = q.value.trim().toLowerCase(), state = calm ? null : Flip.getState(cards)
  let n = 0
  for (const k of cards) { const ok = (filter === 'all' || k.dataset.tags!.split(' ').includes(filter)) && (!t || k.dataset.find!.includes(t)); k.hidden = !ok; n += +ok }
  grid.classList.toggle('found', n < cards.length); none.hidden = n > 0
  $('.count').textContent = c.count(num(n, lang))
  $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)))
  if (state) Flip.from(state, { duration: .8, ease: 'expo.out', onEnter: e => gsap.fromTo(e, { opacity: 0 }, { opacity: 1, duration: .5 }), onComplete: () => ScrollTrigger.refresh() }); else ScrollTrigger.refresh()
}
$('.chips').addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-filter]'); if (b) { filter = b.dataset.filter!; applyFilter() } })
q.addEventListener('input', applyFilter)
$('.search').addEventListener('submit', e => { e.preventDefault(); applyFilter() })
$('[data-reset]').addEventListener('click', () => { q.value = ''; filter = 'all'; applyFilter(); q.focus() })

/* ---------------------------------------------------------------- compare */
const selects = $$<HTMLSelectElement>('[data-slot]')
const KEY = 'anar-compare'
let pair: [string, string] = [selects[0].value, selects[1].value], nextSlot = 0
function setPair(p: [string, string]) {
  if (p[0] === p[1]) return
  pair = p
  const [a, b] = p.map(id => byId(id)!), r = scaleRects(a, b)
  selects.forEach((s, i) => { s.value = p[i]; for (const o of s.options) o.disabled = o.value === p[1 - i] })
  $('.table').innerHTML = compareTable(a, b, lang); $('.legend').innerHTML = scaleLegend(a, b, lang)
  for (const [k, attr] of Object.entries(r)) gsap.to(`[data-r="${k}"]`, { attr, duration: calm ? 0 : 1, ease: 'expo.out' })
  if (!calm) gsap.from('.table tbody tr', { opacity: 0, x: -14 * side, duration: .5, stagger: .025, ease: 'power2.out' })
  try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* private mode: the choice simply isn't remembered */ }
}
try { const p = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (Array.isArray(p) && p.length === 2 && p.every(id => byId(id)?.kind === 'phone')) pair = p as [string, string] } catch { /* ignore a damaged value */ }
setPair(pair)
selects.forEach((s, i) => s.addEventListener('change', () => { const p = [...pair] as [string, string]; p[i] = s.value; nextSlot = 1 - i; setPair(p) }))
$('.swap').addEventListener('click', () => setPair([pair[1], pair[0]]))
function addToCompare(id: string) {
  if (!pair.includes(id)) { const p = [...pair] as [string, string]; p[nextSlot] = id; nextSlot = 1 - nextSlot; setPair(p) }
  const [a, b] = pair.map(x => byId(x)!.name)
  toast(`<span>${c.added(a, b)}</span><a class="link" href="#compare">${c.see}</a>`)
}
let toastTimer = 0
function toast(html: string) { const t = $('.toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => t.classList.remove('on'), 6000) }

/* ---------------------------------------------------------------- dialogs, addressed by hash */
const deviceDlg = $<HTMLDialogElement>('.device'), reader = $<HTMLDialogElement>('.reader')
let viewer: import('./world/viewer').Viewer | null = null, opener: HTMLElement | null = null
const TURN: Record<string, number> = { front: 0, side: Math.PI / 2, back: Math.PI }

function openDialog(d: HTMLDialogElement, from: gsap.TweenVars) {
  opener = document.activeElement as HTMLElement
  $('.toast').classList.remove('on')
  d.showModal(); d.scrollTop = 0; lenis?.stop(); dispatchEvent(new CustomEvent('anar:dialog', { detail: true }))
  if (!calm) gsap.fromTo(d, from, { clipPath: 'inset(0% 0% 0% 0%)', duration: .95, ease: 'expo.out', clearProps: 'clipPath' })
}
async function showDevice(id: string) {
  const d = byId(id); if (!d) return
  const info = $('.device__i'), status = $('.device__s'), old = $<HTMLCanvasElement>('.device canvas')
  info.innerHTML = `<h2 id="dn" lang="en"><small>${d.brand}</small>${d.name}</h2><p>${d.blurb[lang]}</p>${d.kind === 'phone' ? `<button class="btn" type="button" data-compare="${d.id}">${c.addCompare}</button>` : ''}
    <dl>${ROWS.filter(r => d.kind === 'phone' || !['hz', 'ram', 'cam', 'front', 'wired', 'wireless'].includes(r.key)).map(r => `<div><dt>${r.label[lang]}</dt><dd>${r.value(d, lang)}</dd></div>`).join('')}</dl>
    <p class="src">${c.sources}: ${d.sources.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener" lang="en">${n}</a>`).join(lang === 'fa' ? '، ' : ', ')}</p><p class="src">${c.finish}</p>`
  const canvas = old.cloneNode() as HTMLCanvasElement; canvas.classList.remove('on'); old.replaceWith(canvas) // a fresh canvas for a fresh context
  status.textContent = c.loading
  if (!deviceDlg.open) openDialog(deviceDlg, { clipPath: 'inset(100% 0% 0% 0%)' })
  viewer?.dispose(); viewer = null
  try {
    const { Viewer } = await import('./world/viewer')
    if (!deviceDlg.open) return
    const v = (viewer = new Viewer(canvas, calm)); await v.show(`${BASE}models/${id}.glb`, id === 'watch' ? -.5 * side : Math.PI - .45)
    if (viewer === v) { canvas.classList.add('on'); status.textContent = '' }
  } catch (e) { console.error(e); status.textContent = c.viewFail }
}
function showStory(id: string) {
  const s = STORIES.find(x => x.id === id); if (!s) return
  $('article', reader).innerHTML = `<img src="${BASE}renders/${s.img}.webp" width="${s.w}" height="${s.h}" alt="${s.alt[lang]}"><p class="k">${s.kind[lang]}${lang === 'fa' ? '،' : ','} ${c.minutes(num(readingTime(s, lang), lang))}</p><h2 id="rt">${s.title[lang]}</h2>${s.body[lang].map(p => (p.startsWith('## ') ? `<h3>${p.slice(3)}</h3>` : `<p>${p}</p>`)).join('')}`
  reader.setAttribute('aria-labelledby', 'rt')
  if (!reader.open) openDialog(reader, { clipPath: lang === 'fa' ? 'inset(0% 100% 0% 0%)' : 'inset(0% 0% 0% 100%)' })
}
for (const d of [deviceDlg, reader]) {
  d.addEventListener('close', () => {
    viewer?.dispose(); viewer = null; lenis?.start(); dispatchEvent(new CustomEvent('anar:dialog', { detail: false }))
    if (/^#(device|story)-/.test(location.hash)) history.pushState(null, '', location.pathname + location.search)
    opener?.focus({ preventScroll: true }); opener = null
  })
  d.addEventListener('click', e => { if (e.target === d || (e.target as Element).closest('[data-close]')) d.close() })
}
$('.turn').addEventListener('click', e => { const t = (e.target as Element).closest<HTMLElement>('[data-turn]'); if (t) viewer?.turnTo(TURN[t.dataset.turn!]) })

function route() {
  const m = /^#(device|story)-(\w+)$/.exec(location.hash)
  if (m) { if (m[1] === 'device') void showDevice(m[2]); else showStory(m[2]) }
  else { if (deviceDlg.open) deviceDlg.close(); if (reader.open) reader.close() }
}
addEventListener('popstate', route)
document.addEventListener('click', e => {
  const t = e.target as Element, cmp = t.closest<HTMLElement>('[data-compare]')
  if (cmp) { if (deviceDlg.open) deviceDlg.close(); addToCompare(cmp.dataset.compare!); return }
  const a = t.closest<HTMLAnchorElement>('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey) return
  e.preventDefault()
  if (!menu.hidden) toggleMenu(false)
  if (/^#(device|story)-/.test(a.hash)) { history.pushState(null, '', a.hash); route(); return }
  $('.toast').classList.remove('on')
  const el = $(a.hash); goTo(el); if (a.classList.contains('skip')) { el.tabIndex = -1; el.focus({ preventScroll: true }) }
})
for (const a of $$<HTMLAnchorElement>('.lang')) a.addEventListener('click', () => { a.href = a.pathname + location.hash })
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { toggleMenu(false); burger.focus() } })
if (DEVICES.some(d => location.hash === `#device-${d.id}`) || location.hash.startsWith('#story-')) route()

/* ---------------------------------------------------------------- shops: loaded as the section approaches */
const shops = $('#shops')
$('.list').setAttribute('data-lenis-prevent', '')
$$('.device__i, .reader').forEach(e => e.setAttribute('data-lenis-prevent', ''))
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); void import('./map').then(m => m.initShops(shops, lang, calm)).catch(err => { console.error(err); $('.msg').textContent = c.mapFail }) } }, { rootMargin: '900px' }).observe(shops)
