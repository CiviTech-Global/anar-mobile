import { defineConfig, type Plugin } from 'vite'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { body, head } from './src/content/page'
import type { Lang } from './src/content/devices'

/** Fills the two HTML shells at build time, so both languages ship as complete pages. */
function pages(): Plugin {
  let base = '/'
  return {
    name: 'anar-pages',
    configResolved: c => { base = c.base },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes('<!--body-->')) return html
        const l: Lang = html.includes('lang="en"') ? 'en' : 'fa'
        const shops = JSON.parse(readFileSync('public/data/shops.json', 'utf8')).shops.length
        return html.replace('<!--head-->', () => head(l, base)).replace('<!--body-->', () => body(l, base, shops))
      },
    },
  }
}

export default defineConfig({
  plugins: [pages()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, rollupOptions: { input: { fa: resolve('index.html'), en: resolve('en/index.html') } } },
})
