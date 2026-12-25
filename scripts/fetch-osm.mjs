// Refreshes the OpenStreetMap snapshots used by the site (ODbL, © OpenStreetMap contributors).
//   npm run data            fetch from the Overpass API
//   npm run data -- <dir>   build from saved responses (shops.json, buildings.json) instead
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const API = 'https://overpass-api.de/api/interpreter'
const CENTER = [35.6951498, 51.4069789] // Alaeddin bazaar
const from = process.argv[2]

async function load(name, query) {
  if (from) return JSON.parse(await readFile(join(from, name), 'utf8'))
  const res = await fetch(`${API}?data=${encodeURIComponent(query)}`, { headers: { 'User-Agent': 'map-snapshot-script/1.0' } })
  if (!res.ok) throw new Error(`Overpass answered ${res.status} for ${name}`)
  return res.json()
}

const shopsRaw = await load('shops.json', '[out:json][timeout:60];node["shop"="mobile_phone"](35.55,51.10,35.85,51.65);out body;')
const shops = shopsRaw.elements.filter(e => e.tags.name).map(({ id, lat, lon, tags: t }) => {
  const s = { id, lat: +lat.toFixed(6), lon: +lon.toFixed(6), name: t.name.trim() }
  if (t['name:en'] && t['name:en'] !== t.name) s.en = t['name:en']
  const street = t['addr:street']; if (street) s.street = street
  if (t.opening_hours) s.hours = t.opening_hours
  const phone = t.phone || t['contact:phone']; if (phone) s.phone = phone.split(';')[0].trim()
  return s
})
await writeFile('public/data/shops.json', JSON.stringify({ date: shopsRaw.osm3s.timestamp_osm_base.slice(0, 10), shops }))

// Building footprints -> oriented boxes. 1 scene unit = 10 m, north = -z.
const raw = await load('buildings.json', '[out:json][timeout:90];way["building"](35.6860,51.3960,35.7080,51.4260);out tags geom;')
const mx = 111320 * Math.cos(CENTER[0] * Math.PI / 180) / 10, mz = 110574 / 10
const boxes = []
for (const { geometry, tags } of raw.elements) {
  const p = geometry.map(g => [(g.lon - CENTER[1]) * mx, -(g.lat - CENTER[0]) * mz])
  let best = null
  for (let i = 0; i < p.length - 1; i++) {
    const a = Math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]), c = Math.cos(a), s = Math.sin(a)
    const u = p.map(([x, z]) => x * c + z * s), v = p.map(([x, z]) => -x * s + z * c)
    const u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v)
    const area = (u1 - u0) * (v1 - v0)
    if (!best || area < best.area) best = { area, a, w: u1 - u0, d: v1 - v0, x: (u0 + u1) / 2 * c - (v0 + v1) / 2 * s, z: (u0 + u1) / 2 * s + (v0 + v1) / 2 * c }
  }
  if (best.w < .4 || best.d < .4) continue
  const h = parseFloat(tags.height) || parseFloat(tags['building:levels']) * 3.2 || 0 // 0 = unmapped, the scene picks one
  boxes.push([best.x, best.z, best.w, best.d, best.a * 100, h / 10].map(n => Math.round(n * 10)))
}
await writeFile('public/data/city.json', JSON.stringify(boxes))
console.log(`${shops.length} shops, ${boxes.length} buildings, ${boxes.filter(b => b[5]).length} with a mapped height`)
