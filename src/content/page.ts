import { COPY, STORIES, readingTime } from './copy'
import { DEVICES, PHONES, glance, num, type Lang } from './devices'
import { compareTable, scaleDrawing, scaleLegend } from './compare'

const MARK = `<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 13.5c-9.8 0-17 6.9-17 15.8C7 38.1 14.3 45 24 45s17-6.9 17-15.7c0-8.9-7.2-15.8-17-15.8ZM15.5 2l4 3.8L24 1.5l4.5 4.3 4-3.8-1.8 10a21 21 0 0 0-13.4 0Z"/></svg>`
const words = (s: string) => s.split(' ').map(w => `<span>${w}</span>`).join(' ')

export function head(l: Lang, base: string) {
  const c = COPY[l], o = l === 'fa' ? 'l' : 'r'
  return `<title>${c.title}</title><meta name="description" content="${c.desc}">
  <meta name="theme-color" content="#05061a"><meta property="og:title" content="${c.title}"><meta property="og:description" content="${c.desc}"><meta property="og:type" content="website"><meta property="og:locale" content="${l === 'fa' ? 'fa_IR' : 'en_GB'}">
  <link rel="icon" href="/mark.svg" type="image/svg+xml">
  <link vite-ignore rel="alternate" hreflang="fa" href="${base}"><link vite-ignore rel="alternate" hreflang="en" href="${base}en/">
  <link rel="preload" as="image" href="/renders/hero-${o}.webp" media="(min-aspect-ratio: 9/10)">`
}

export function body(l: Lang, base: string, shopCount: number) {
  const c = COPY[l], n = (x: number) => num(x, l), other = l === 'fa' ? `${base}en/` : base, otherLang = l === 'fa' ? 'en' : 'fa'
  const navA = `<a href="#devices">${c.devices}</a><a href="#compare">${c.compare}</a>`, navB = `<a href="#journal">${c.journal}</a><a href="#shops">${c.shops}</a>`, nav = navA + navB
  const lang = `<a class="lang" href="${other}" lang="${otherLang}" hreflang="${otherLang}">${c.other}</a>`
  const option = (id: string) => PHONES.map(d => `<option value="${d.id}"${d.id === id ? ' selected' : ''}>${d.name}</option>`).join('')
  const [a, b] = [PHONES[0], PHONES[4]]

  return `
<a class="skip" href="#devices">${c.skip}</a>
<header class="top" data-tone="night">
  <a class="brand" href="#top" aria-label="${c.home}">${MARK}<span>${c.brand}</span></a>
  <nav class="top__a" aria-label="${c.nav}">${navA}${navB}</nav>
  <div class="top__end"><button class="find" type="button" data-search>${c.search}</button>${lang}<button class="burger" type="button" aria-expanded="false" aria-controls="menu"><i></i><i></i><span class="sr">${c.menu}</span></button></div>
</header>
<div class="menu" id="menu" hidden><nav aria-label="${c.nav}">${nav}</nav>${lang}</div>

<main>
  <section class="cinema" id="top" data-tone="night">
    <div class="cinema__pin">
      <picture class="poster"><source media="(max-aspect-ratio: 9/10)" srcset="/renders/hero-p.webp"><img src="/renders/hero-${l === 'fa' ? 'l' : 'r'}.webp" width="1920" height="1080" alt="${c.posterAlt}" fetchpriority="high"></picture>
      <canvas class="world" aria-hidden="true"></canvas>
      <div class="scrim" aria-hidden="true"></div>
      <div class="hero">
        <h1><span class="line"><span>${c.h1[0]}</span></span> <span class="line"><span>${c.h1[1]}</span></span></h1>
        <div class="acts"><a class="btn" href="#devices">${c.ctaA}</a><a class="btn glass" href="#compare">${c.ctaB}</a></div>
        <div class="hero__r"><p>${c.lead}</p>
          <a class="chip" href="#device-${a.id}"><strong lang="en">${a.name}</strong><span>${a.blurb[l]}</span><em>${c.open}</em></a></div>
      </div>
      <div class="anatomy">
        <h2>${c.inside}</h2>
        <img class="anatomy__still" src="/renders/exploded.webp" width="1400" height="1100" loading="lazy" alt="">
        <ol>${c.steps.map(([k, t, p]) => `<li><h3><small>${k}</small>${t}</h3><p>${p}</p></li>`).join('')}</ol>
      </div>
      <div class="flood" aria-hidden="true"></div>
    </div>
  </section>

  <section class="manifesto" data-tone="cobalt"><p>${words(c.manifesto)}</p></section>

  <section class="panel from-cobalt" id="devices" data-tone="paper"><div class="panel__in paper">
    <div class="wrap">
      <div class="bar"><h2>${c.colTitle}</h2>
        <form class="search" role="search"><label class="sr" for="q">${c.search}</label><input id="q" type="search" placeholder="${c.searchPh}" autocomplete="off" enterkeyhint="search"></form></div>
      <div class="tools"><div class="chips" role="group" aria-label="${c.filterLabel}">${Object.entries(c.filters).map(([k, v], i) => `<button type="button" data-filter="${k}" aria-pressed="${i === 0}">${v}</button>`).join('')}</div><output class="count" aria-live="polite">${c.count(n(DEVICES.length))}</output></div>
      <ul class="grid">${DEVICES.map(d => `
        <li class="card tone-${d.tone}" style="--span:${d.span}" data-id="${d.id}" data-tags="${[d.kind === 'watch' ? 'watch' : d.tier, d.isNew ? 'new' : ''].join(' ')}" data-find="${`${d.brand} ${d.name}`.toLowerCase()}">
          <a class="tile" href="#device-${d.id}" aria-label="${d.brand} ${d.name}، ${c.open}">${d.isNew ? `<span class="tag">${c.newTag}</span>` : ''}
            <img class="r1" src="/renders/${d.id}-back.webp" width="760" height="950" loading="lazy" alt=""><img class="r2" src="/renders/${d.id}-front.webp" width="760" height="950" loading="lazy" alt=""></a>
          <div class="card__b"><h3 lang="en"><small>${d.brand}</small>${d.name}</h3><p>${d.blurb[l]}</p>
            <p class="facts">${glance(d, l).map(x => `<span>${x}</span>`).join('')}</p>
            ${d.kind === 'phone' ? `<button class="link" type="button" data-compare="${d.id}">${c.addCompare}<span class="sr"> ${d.name}</span></button>` : ''}</div>
        </li>`).join('')}</ul>
      <div class="none" hidden><p>${c.empty}</p><button class="link" type="button" data-reset>${c.reset}</button></div>
      <p class="fine">${c.finish}</p>
    </div></div></section>

  <section class="panel from-paper" id="compare" data-tone="night"><div class="panel__in night"><span class="ghost" aria-hidden="true">${c.compare}</span>
    <div class="wrap cmp">
      <div class="cmp__side"><h2>${c.cmpTitle[0]}<br><em>${c.cmpTitle[1]}</em></h2><p>${c.cmpLead}</p>
        <div class="scale">${scaleDrawing(a, b, l)}</div><ul class="legend">${scaleLegend(a, b, l)}</ul></div>
      <div class="cmp__main">
        <div class="picks"><label><span>${c.first}</span><select data-slot="0">${option(a.id)}</select></label><button type="button" class="swap" aria-label="${c.swap}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/></svg></button><label><span>${c.second}</span><select data-slot="1">${option(b.id)}</select></label></div>
        <div class="table">${compareTable(a, b, l)}</div></div>
    </div></div></section>

  <section class="panel from-night" id="journal" data-tone="paper"><div class="panel__in paper"><div class="wrap">
    <h2>${c.jTitle}</h2>
    <div class="stories">${STORIES.map((s, i) => `<article class="story${i ? '' : ' lead'}"><a href="#story-${s.id}"><div class="story__i"><img src="/renders/${s.img}.webp" width="${s.w}" height="${s.h}" loading="lazy" alt="${s.alt[l]}"></div><p>${s.kind[l]}، ${c.minutes(n(readingTime(s, l)))}</p><h3>${s.title[l]}</h3></a></article>`).join('').replaceAll('، ', l === 'fa' ? '، ' : ', ')}</div>
  </div></div></section>

  <section class="panel from-paper" id="shops" data-tone="night"><div class="panel__in night"><span class="ghost" aria-hidden="true">${c.shops}</span><div class="wrap">
    <div class="shops__head"><h2>${c.mapTitle}</h2><p>${c.mapLead(n(shopCount))} ${c.mapNote}</p></div>
    <div class="shops">
      <div class="shops__list"><div class="shops__tools"><label class="sr" for="sq">${c.mapSearch}</label><input id="sq" type="search" placeholder="${c.mapSearch}" autocomplete="off"><button type="button" class="btn small" data-near>${c.near}</button></div>
        <div class="chips markets" role="group" aria-label="${c.markets}"></div><p class="msg" role="status"></p><ul class="list" tabindex="0" aria-label="${c.shops}"></ul></div>
      <div class="map" role="region" aria-label="${c.mapAria}"></div>
    </div></div></div></section>
</main>

<footer class="panel from-night" data-tone="cobalt"><div class="panel__in cobalt"><div class="wrap">
  <p class="foot__lead">${c.footLead}</p>
  <div class="foot"><nav aria-label="${c.nav}">${nav}</nav><div><p>${c.credits}</p><p>${c.privacy}</p></div></div>
  <p class="foot__mark" aria-hidden="true">${c.brand}</p></div></div></footer>

<dialog class="device" aria-labelledby="dn"><button class="x" type="button" data-close aria-label="${c.close}"></button>
  <div class="device__v"><canvas tabindex="-1" role="img" aria-label="${c.viewerAria}"></canvas><p class="device__s" role="status">${c.loading}</p>
    <div class="turn"><button type="button" data-turn="back">${c.back}</button><button type="button" data-turn="side">${c.side}</button><button type="button" data-turn="front">${c.front}</button></div></div>
  <div class="device__i"></div></dialog>
<dialog class="reader"><button class="x" type="button" data-close aria-label="${c.close}"></button><article></article></dialog>
<div class="toast" role="status"></div>`
}
