import { ROWS, num, winner, type Device, type Lang } from './devices'
import { COPY } from './copy'

/** Shared by the build (first paint) and the browser (every later change). */
export function compareTable(a: Device, b: Device, l: Lang) {
  const c = COPY[l], cell = (d: Device, r: (typeof ROWS)[number], win: boolean) => `<td${win ? ' class="win"' : ''}>${r.value(d, l)}${win ? `<span class="sr"> (${c.better})</span>` : ''}</td>`
  return `<table><caption class="sr">${a.brand} ${a.name} / ${b.brand} ${b.name}</caption><thead><tr><th scope="col"><span class="sr">${c.spec}</span></th><th scope="col"><bdi>${a.name}</bdi></th><th scope="col"><bdi>${b.name}</bdi></th></tr></thead><tbody>${ROWS.map(r => { const w = winner(r, a, b); return `<tr><th scope="row">${r.label[l]}</th>${cell(a, r, w < 0)}${cell(b, r, w > 0)}</tr>` }).join('')}</tbody></table>`
}

/** Rectangles in millimetres, so the browser can animate from one pair to the next. */
export function scaleRects(a: Device, b: Device) {
  const base = 178, mid = 62
  const front = (d: Device) => ({ x: mid - d.mm[1] / 2, y: base - d.mm[0], width: d.mm[1], height: d.mm[0], rx: d.id === 'ultra' ? 7 : 11 })
  const edge = (d: Device, x: number) => ({ x, y: base - d.mm[0], width: d.mm[2], height: d.mm[0], rx: d.mm[2] / 2.4 })
  return { a: front(a), b: front(b), ae: edge(a, 128), be: edge(b, 143) }
}
export function scaleDrawing(a: Device, b: Device, l: Lang) {
  const r = scaleRects(a, b), at = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(' ')
  const c = COPY[l]
  return `<svg viewBox="0 0 172 192" role="img" aria-label="${c.scaleAlt}"><line x1="6" x2="166" y1="178.6" y2="178.6" class="floor"/>
    <rect data-r="a" class="sa" ${at(r.a)}/><rect data-r="b" class="sb" ${at(r.b)}/><rect data-r="ae" class="sa" ${at(r.ae)}/><rect data-r="be" class="sb" ${at(r.be)}/>
    <text x="62" y="188" text-anchor="middle">${c.facing}</text><text x="139.6" y="188" text-anchor="middle">${c.edge}</text></svg>`
}
export function scaleLegend(a: Device, b: Device, l: Lang) {
  const m = (d: Device) => d.mm.map(x => num(x, l, 1)).join(' × ')
  const unit = l === 'fa' ? 'میلی‌متر' : 'mm'
  return `<li class="ka"><bdi>${a.name}</bdi><span>${m(a)} ${unit}</span></li><li class="kb"><bdi>${b.name}</bdi><span>${m(b)} ${unit}</span></li>`
}
