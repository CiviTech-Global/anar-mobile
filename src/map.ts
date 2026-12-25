import { Map as LibreMap, NavigationControl, Marker, setWorkerUrl, type GeoJSONSource, type StyleSpecification, type LngLatBoundsLike } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { COPY } from './content/copy'
import { num, type Lang } from './content/devices'

interface Shop { id: number; lat: number; lon: number; name: string; en?: string; street?: string; hours?: string; phone?: string }
const MARKETS: { name: Record<Lang, string>; at: [number, number] }[] = [
  { name: { fa: 'علاءالدین', en: 'Alaeddin' }, at: [51.4069789, 35.6951498] },
  { name: { fa: 'چارسو', en: 'Charsou' }, at: [51.4123488, 35.6946698] },
  { name: { fa: 'پایتخت', en: 'Paytakht' }, at: [51.4109867, 35.762792] },
  { name: { fa: 'برج تماس', en: 'Tamas Tower' }, at: [51.2167778, 35.7563504] },
]
const BOUNDS: LngLatBoundsLike = [[50.95, 35.48], [51.75, 35.92]]

function style(l: Lang): StyleSpecification {
  const name = l === 'fa' ? ['coalesce', ['get', 'name:fa'], ['get', 'name']] : ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']]
  const road = (id: string, classes: string[], color: string, w: [number, number], minzoom = 0) => ({
    id, type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom, filter: ['in', ['get', 'class'], ['literal', classes]], layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 9, w[0], 18, w[1]] } })
  return {
    version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#060817' } },
      { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'landcover', paint: { 'fill-color': '#080c22' } },
      { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#0a1130' } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#0c1f7a' } },
      road('r3', ['minor', 'service', 'track'], '#131b42', [.2, 9], 12), road('r2', ['secondary', 'tertiary'], '#1b2760', [.4, 13], 10), road('r1', ['primary', 'trunk'], '#2742b8', [.8, 17]), road('r0', ['motorway'], '#3f6bff', [1, 20]),
      { id: 'b3d', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 14, paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#111838', 40, '#1f2d72', 120, '#4463d8'], 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-opacity': .9 } },
      { id: 'streets', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 14, layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 12 }, paint: { 'text-color': '#93a8e6', 'text-halo-color': '#060817', 'text-halo-width': 1.6 } },
      { id: 'places', type: 'symbol', source: 'omt', 'source-layer': 'place', filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'suburb', 'quarter', 'neighbourhood']]], layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': ['match', ['get', 'class'], 'city', 20, 'town', 16, 13], 'text-max-width': 8 }, paint: { 'text-color': '#e6edff', 'text-halo-color': '#060817', 'text-halo-width': 1.8 } },
    ],
  } as unknown as StyleSpecification
}

const DAYS: Record<Lang, Record<string, string>> = {
  fa: { sa: 'شنبه', su: 'یکشنبه', mo: 'دوشنبه', tu: 'سه‌شنبه', we: 'چهارشنبه', th: 'پنجشنبه', fr: 'جمعه', ph: 'تعطیلات رسمی', off: 'تعطیل' },
  en: { sa: 'Sat', su: 'Sun', mo: 'Mon', tu: 'Tue', we: 'Wed', th: 'Thu', fr: 'Fri', ph: 'holidays', off: 'closed' },
}
/** OpenStreetMap stores hours as codes such as "Sa-Th 10:00-21:00". Spell them out. */
function hoursText(h: string, l: Lang) {
  if (h.trim() === '24/7') return l === 'fa' ? 'شبانه‌روزی' : 'Open 24 hours'
  const t = h.replace(/\b(?:(sa|su|mo|tu|we|th|fr)[a-z]{0,7}|ph|off)(?![a-z])/gi, (d, day?: string) => ` ${DAYS[l][(day ?? d).toLowerCase()]} `).replace(/ +/g, " ").trim().replace(/\s*-\s*/g, l === 'fa' ? ' تا ' : ' to ').replace(/\s*;\s*/g, l === 'fa' ? '؛ ' : '; ').replace(/,\s*/g, l === 'fa' ? '، ' : ', ')
  return l === 'fa' ? t.replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d]) : t
}
const metres = (a: [number, number], s: Shop) => Math.hypot((s.lon - a[0]) * 90400, (s.lat - a[1]) * 111000)
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

export async function initShops(root: HTMLElement, l: Lang, calm: boolean) {
  const c = COPY[l], list = root.querySelector<HTMLElement>('.list')!, msg = root.querySelector<HTMLElement>('.msg')!, q = root.querySelector<HTMLInputElement>('#sq')!, chips = root.querySelector<HTMLElement>('.markets')!
  const { shops } = (await (await fetch(`${import.meta.env.BASE_URL}data/shops.json`)).json()) as { shops: Shop[] }
  let origin = MARKETS[0].at, active = 0, map: LibreMap | null = null, me: Marker | null = null
  const label = (s: Shop) => (l === 'en' && s.en) || s.name

  const draw = () => {
    const t = q.value.trim().toLowerCase()
    const found = shops.filter(s => !t || [s.name, s.en, s.street].some(x => x?.toLowerCase().includes(t))).map(s => ({ s, d: metres(origin, s) })).sort((a, b) => a.d - b.d)
    msg.textContent = found.length ? '' : c.mapEmpty
    list.innerHTML = found.map(({ s, d }) => `<li data-id="${s.id}"${s.id === active ? ' class="on"' : ''}><button class="go" type="button"><bdi>${esc(label(s))}</bdi></button><div class="meta">${d < 15 ? '' : `<span>${d < 950 ? `${num(Math.round(d / 10) * 10, l)} ${c.m}` : `${num(d / 1000, l, 1)} ${c.km}`}</span>`}${s.street ? `<span>${esc(s.street)}</span>` : ''}${s.hours ? `<span>${esc(hoursText(s.hours, l))}</span>` : ''}${s.phone ? `<a href="tel:${esc(s.phone.replace(/[^\d+]/g, ''))}">${c.call}</a>` : ''}<a href="https://www.openstreetmap.org/directions?to=${s.lat}%2C${s.lon}" target="_blank" rel="noopener">${c.route}</a></div></li>`).join('')
    ;(map?.getSource('shops') as GeoJSONSource | undefined)?.setData(geo(found.map(f => f.s)))
  }
  const geo = (a: Shop[]) => ({ type: 'FeatureCollection' as const, features: a.map(s => ({ type: 'Feature' as const, properties: { id: s.id, name: label(s) }, geometry: { type: 'Point' as const, coordinates: [s.lon, s.lat] } })) })
  const fly = (at: [number, number], zoom: number) => map?.[calm ? 'jumpTo' : 'flyTo']({ center: at, zoom, pitch: 58, bearing: -18 })
  const select = (id: number, scroll = false) => {
    const s = shops.find(x => x.id === id); if (!s) return
    active = id
    list.querySelectorAll('li').forEach(li => { const on = +li.dataset.id! === id; li.classList.toggle('on', on); if (on && scroll) list.scrollTo({ top: li.offsetTop - list.offsetTop - 60, behavior: calm ? 'auto' : 'smooth' }) })
    map?.setFilter('shop-on', ['==', ['get', 'id'], id]); fly([s.lon, s.lat], 16.6)
  }
  const goMarket = (i: number) => { chips.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); if (i >= 0) { origin = MARKETS[i].at; q.value = ''; draw(); list.scrollTop = 0; fly(origin, 15.6) } }

  chips.innerHTML = MARKETS.map((m, i) => `<button type="button" aria-pressed="${!i}">${m.name[l]}</button>`).join('')
  chips.addEventListener('click', e => { const i = [...chips.children].indexOf((e.target as Element).closest('button')!); if (i >= 0) goMarket(i) })
  q.addEventListener('input', draw)
  list.addEventListener('click', e => { const li = (e.target as Element).closest('.go')?.closest('li'); if (li) select(+li.dataset.id!) })
  root.querySelector('[data-near]')!.addEventListener('click', () => {
    if (!navigator.geolocation) { msg.textContent = c.nearFail; return }
    navigator.geolocation.getCurrentPosition(p => {
      goMarket(-1); origin = [p.coords.longitude, p.coords.latitude]; q.value = ''; draw(); list.scrollTop = 0
      if (map) { me ??= new Marker({ color: '#ffffff' }); me.setLngLat(origin).addTo(map) }
      fly(origin, 14.5)
    }, () => { msg.textContent = c.nearFail }, { timeout: 8000 })
  })
  draw()

  try {
    setWorkerUrl(workerUrl)
    map = new LibreMap({ container: root.querySelector<HTMLElement>('.map')!, style: style(l), center: origin, zoom: 15.2, pitch: 58, bearing: -18, maxBounds: BOUNDS, cooperativeGestures: true, attributionControl: { compact: false }, locale: l === 'fa' ? { 'CooperativeGesturesHandler.WindowsHelpText': 'برای بزرگ‌نمایی، Ctrl را نگه دارید و اسکرول کنید', 'CooperativeGesturesHandler.MacHelpText': 'برای بزرگ‌نمایی، ⌘ را نگه دارید و اسکرول کنید', 'CooperativeGesturesHandler.MobileHelpText': 'نقشه را با دو انگشت حرکت دهید', 'NavigationControl.ZoomIn': 'بزرگ‌نمایی', 'NavigationControl.ZoomOut': 'کوچک‌نمایی' } : {} })
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right')
    const m = map
    m.on('load', () => {
      m.addSource('shops', { type: 'geojson', data: geo(shops), cluster: true, clusterRadius: 34, clusterMaxZoom: 14 })
      m.addLayer({ id: 'cluster', type: 'circle', source: 'shops', filter: ['has', 'point_count'], paint: { 'circle-color': '#1a44e8', 'circle-radius': ['step', ['get', 'point_count'], 15, 8, 20, 25, 27], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1 } })
      m.addLayer({ id: 'count', type: 'symbol', source: 'shops', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13 }, paint: { 'text-color': '#fff' } })
      m.addLayer({ id: 'shop', type: 'circle', source: 'shops', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': '#ff2438', 'circle-radius': 7, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } })
      m.addLayer({ id: 'shop-on', type: 'circle', source: 'shops', filter: ['==', ['get', 'id'], active], paint: { 'circle-color': '#fff', 'circle-radius': 11, 'circle-stroke-color': '#ff2438', 'circle-stroke-width': 5 } })
      m.addLayer({ id: 'shop-name', type: 'symbol', source: 'shops', minzoom: 15, filter: ['!', ['has', 'point_count']], layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-max-width': 9 }, paint: { 'text-color': '#e6edff', 'text-halo-color': '#060817', 'text-halo-width': 2 } })
      m.on('click', 'shop', e => { const id = e.features?.[0]?.properties?.id; if (id) { if (!list.querySelector(`[data-id="${id}"]`)) { q.value = ''; draw() } select(+id, true) } })
      m.on('click', 'cluster', async e => { const f = e.features?.[0]; if (!f) return; const z = await (m.getSource('shops') as GeoJSONSource).getClusterExpansionZoom(f.properties!.cluster_id); m.easeTo({ center: e.lngLat, zoom: z + .3 }) })
      for (const k of ['shop', 'cluster']) { m.on('mouseenter', k, () => { m.getCanvas().style.cursor = 'pointer' }); m.on('mouseleave', k, () => { m.getCanvas().style.cursor = '' }) }
      draw()
    })
    let ok = false; m.on('load', () => { ok = true }); m.on('error', () => { if (!ok) msg.textContent = c.mapFail })
  } catch { msg.textContent = c.mapFail }
}
