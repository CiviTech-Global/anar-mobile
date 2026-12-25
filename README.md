# Anar (انار)

**Live site: https://civitech-global.github.io/anar-mobile/**

A bilingual (Persian and English) site for exploring phones and watches: a scroll-driven 3D opening over Tehran at night, a device collection with 3D models, a true-scale comparison, a journal, and a map of mobile shops.

## Run it

```bash
npm install
npm run dev       # development, http://localhost:5173
npm run build     # type-check and build to dist/
npm run preview   # serve the build
```

Persian is served at `/`, English at `/en/`. The build is static and can go on any host.

## Publishing

Every push to `main` rebuilds the site and updates the live page, through `.github/workflows/pages.yml`. It takes a minute or two; progress is in the repository's Actions tab. If a build fails, the previous version stays online.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/content/devices.ts` | Every device, its specs and its sources |
| `src/content/copy.ts` | All interface text and journal stories, in both languages |
| `src/content/page.ts` | The page template, rendered to HTML at build time |
| `src/world/` | The 3D city, the post-processing and the product viewer |
| `src/cinema.ts` | The scroll timeline for the opening |
| `src/map.ts` | The shop map |
| `blender/build_devices.py` | Builds all 3D models and stills |

## Add or change a device

1. Add a builder function to `blender/build_devices.py`, using the published millimetre dimensions.
2. Run Blender (5.x), then convert the stills:
   ```bash
   blender -b --factory-startup -P blender/build_devices.py -- glb <id>
   blender -b --factory-startup -P blender/build_devices.py -- render <id>
   npm run images
   ```
3. Add the device to `src/content/devices.ts` with the same `id`. Use `null` for any figure you can't source; the site shows it as "Not published".

## The opening scene

| Effect | Where |
| --- | --- |
| Giant title behind the phone | An alpha-cut plane in the scene (`word.ts`) |
| Displacement mapping, fractals | Alborz mountains, ridged multifractal (`city.ts`); clouds (`life.ts`) |
| Procedural textures, emissive windows, edge wear | Building shader (`city.ts`); worn metal on devices (`life.ts`, `_WEAR` attribute from Blender) |
| Instancing | Buildings, rooftop details, trees, birds, pomegranate seeds |
| Alpha masking | Tree foliage (`city.ts`) |
| Planar reflection, flow map | Black water (`ground.ts`) |
| Soft shadows, ambient occlusion | Sun shadow map (`stage.ts`); screen-space pass (`post.ts`) |
| Volumetric light, smoke | Ray-marched pass with a 3D noise volume (`post.ts`) |
| Emissive bloom, depth of field | `post.ts`, `stage.ts` |
| Flocking, particles | Boids (birds) and drifting motes of light (`life.ts`) |
| Subsurface scattering | Pomegranate seeds: approximated live (`life.ts`), path-traced in the stills (Blender) |
| Golden hour | Sky and light model, cobalt night with a golden hour partway through the scroll (`glsl.ts`, `stage.ts`) |

Quality adapts to the device: when frames run long, resolution drops first, then depth of field and occlusion, then volumetrics. Append `?q=0` to `?q=3` to fix a level for testing. Visitors who prefer reduced motion, or have no WebGL 2, get a static version with the same content.

## Data and rights

- **Specs** come from the sources linked in each device panel. Several of these phones launched in November 2026 and some third-party figures may still change, so check them against the manufacturer before publishing.
- **Models** were made for this site from published dimensions and reference photos. Finishes are Anar's own, not official colours, and the page says so.
- **City and shops** are OpenStreetMap data, © OpenStreetMap contributors, under the ODbL. Building footprints near the centre are real; heights are mapped where available and estimated elsewhere, and the outer city is generated. Refresh the snapshot with `npm run data`.
- **Map tiles** come from OpenFreeMap at runtime. Everything else, fonts included, is served from the site itself.
- **Fonts**: Krona One (Latin headings), Changa (Persian headings) and Estedad (text), all under the SIL Open Font License.
