// Converts Blender stills (blender/out/*.png) into web images.
import sharp from 'sharp'
import { readdir, mkdir } from 'node:fs/promises'
await mkdir('public/renders', { recursive: true })
await Promise.all((await readdir('blender/out')).filter(f => f.endsWith('.png')).map(async f => {
  const n = f.slice(0, -4), i = sharp(`blender/out/${f}`)
  if (/-(back|front)$/.test(n)) await i.resize(760).webp({ quality: 84, alphaQuality: 90 }).toFile(`public/renders/${n}.webp`)
  else await i.webp({ quality: 84 }).toFile(`public/renders/${n}.webp`)
}))
