# Lumen — GPU Image Editor & Enhancer

A fast, Canva-style, **100% client-side** image editor built on a custom **WebGL2 shader pipeline**. Upload, paste, or deep-link an image and adjust it in real time — plus scene-aware auto-optimisation that tunes the enhancement to the *kind* of photo you have.

> No backend, no uploads leave the browser. Deploy the static build anywhere.

---

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173  (also fetches the AI model)
npm run build    # static bundle in dist/
```

> The Real-ESRGAN model (~5 MB) is downloaded into `public/models/` by
> `scripts/fetch-model.mjs` (run automatically by `dev`/`build`, or via
> `npm run fetch:model`). It's gitignored, so it never lands in the repo but is
> bundled into the deploy. Override the model at runtime with `?upscaleModel=<url>`.

## Deep-linking (redirect from any app)

Any application can hand an image to Lumen via URL params:

```
https://your-host/?image=<encoded-image-url>
https://your-host/?image=<url>&scene=interior      # auto-applies a scene on load
```

Accepted param aliases: `image`, `src`, `url`. Optional: `scene` (`auto|nature|beach|interior|portrait|food|night`).
The image URL must be CORS-accessible for export to work (otherwise it displays but can't be saved).

### White-labelling & theming via URL (for embedding)

Any host app can brand and theme the editor purely through the URL — no build changes:

| Param | Values | Effect |
|-------|--------|--------|
| `whitelabel` / `wl` | `1`, `true`, `yes`, or bare `?wl` | Hides the logo and product name entirely |
| `brand` | any string, e.g. `brand=Acme%20Studio` | Replaces "Lumen" with your name; logo uses your accent |
| `theme` | `dark` \| `light` | Forces the colour scheme |
| `accent` | hex: `%23e11d48`, `e11d48`, or `f43` | Forces the accent colour to match your app |

Example:

```
https://your-host/?whitelabel=1&theme=light&accent=e11d48&image=<url>
https://your-host/?brand=Acme%20Studio&theme=dark&accent=10b981
```

URL theme/brand values override the user's saved preferences for that session and aren't persisted, so each embed load reflects exactly what the host passes.

---

## Features

- **Real-time GPU adjustments** — exposure, brightness, contrast, highlights, shadows, whites, blacks, gamma, temperature, tint, vibrance, saturation, hue, clarity, sharpness, vignette, film grain.
- **AI Enhance** — client-side **Real-ESRGAN** super-resolution (2× / 4×) that reconstructs detail and removes noise/compression artefacts. Runs in a Web Worker via ONNX Runtime Web (WebGPU, WASM fallback), tiled to stay within GPU limits; the upscaled image feeds back into the live editing pipeline so your adjustments still apply. The ~5 MB model is fetched on first use.
- **Scene Optimiser** (the "better than Canva" bit) — pick the photo type and Lumen analyses the histogram to auto-set exposure / contrast / black & white points / gray-world white balance, then layers a scene-specific recipe. See below.
- **One-click filters** with live per-filter thumbnails (Vivid, Noir, Warm, Cool, Faded, Film, Cinematic, Sunset…).
- **Live RGB histogram** that updates as you edit.
- **Import 4 ways** — upload, drag & drop, clipboard paste (`⌘/Ctrl+V`), image URL, and URL params.
- **Transform** — rotate 90°, flip H/V (baked at full resolution).
- **Export** — PNG / JPEG / WebP, quality control, resize to long-edge cap, download or copy-to-clipboard.
- **Non-destructive** with full undo/redo (`⌘Z` / `⇧⌘Z`) and hold-to-compare (button or hold `Space`).
- **Customisable theme** — light/dark + any accent colour, persisted to `localStorage`.

---

## Scene-aware auto-optimisation

Manual "auto enhance" is one-size-fits-all. Lumen instead computes image statistics and applies a **per-scene recipe** on top:

1. **Histogram analysis** (GPU → 256×256 readback): per-channel means, luminance mean, 1st/99th percentiles.
2. **Auto-levels**: exposure is driven toward a scene-specific target mean; contrast stretches flat/hazy images; black & white points recovered from the percentiles.
3. **Gray-world auto white balance**: neutralises colour casts (strength varies per scene — strongest for *Interior*).
4. **Creative recipe** layered per scene:

| Scene | What it emphasises |
|-------|--------------------|
| ✨ Auto | Balanced general-purpose |
| 🌲 Nature | Green/foliage saturation, vibrance, clarity, crisp detail |
| 🏖️ Beach | Highlight recovery, clean whites, cooler/vivid blues |
| 🛋️ Interior | Strong white-balance correction, shadow lift, gentle contrast |
| 🙂 Portrait | Softer clarity, gentle contrast, warm skin tone |
| 🍽️ Food | Warm, saturated, high micro-contrast/texture |
| 🌙 Night | Shadow lift, mood-preserving contrast, warmth |

The recipes live in [`src/lib/scenes.ts`](src/lib/scenes.ts) and are data-driven — add a scene by adding an object.

**Feasibility note / roadmap:** the core is pure heuristics (instant, no model download). A drop-in extension is an optional **TensorFlow.js MobileNet** scene *auto-detector* so the app can guess the scene for you — the recipe layer stays identical; only the scene selection becomes automatic.

---

## Requirements

### Functional
- Load images via upload, drag-drop, clipboard, URL, and URL params.
- Real-time, non-destructive tonal/colour/detail adjustments.
- Scene-aware auto enhancement + one-click creative filters.
- Crop-adjacent transforms (rotate/flip), before/after compare, histogram.
- Export to PNG/JPEG/WebP with quality + resize; copy to clipboard.
- Undo/redo, reset, deep-linkable state.
- Runtime-customisable theme.

### Non-functional
- **Privacy**: all processing on-device; no network egress of image data.
- **Performance**: GPU pipeline → real-time on large images; histogram readback debounced.
- **Portability**: static SPA, deployable to any CDN/host.
- **Accessibility**: keyboard shortcuts, focusable controls, ARIA labels on sliders/swatches.
- **Resilience**: graceful errors for bad URLs, CORS, unsupported files; source capped at 4096px on the long edge for memory safety.

---

## Tech stack

| Concern | Choice |
|---|---|
| Framework | React 18 + TypeScript + Vite |
| Rendering | Custom **WebGL2** GLSL ES 3.00 shader pipeline (2 passes: colour → detail) |
| State | Zustand (with history stack) |
| Styling | Tailwind CSS + CSS-variable theming |
| Icons | lucide-react |

## Architecture

```
src/
  engine/
    shaders.ts     GLSL: colour pass + detail (clarity/sharpen/vignette/grain) pass
    renderer.ts    WebGL2 renderer: FBO pipeline, geometry, histogram/stats, export
    types.ts       Adjustments & Geometry models
  lib/
    scenes.ts      Scene profiles + histogram-driven computeAuto()
    presets.ts     Creative filters + CSS-filter preview approximation
    adjustments.ts Slider metadata (grouped)
    imageLoad.ts   file / URL / clipboard / URL-param loading
    theme.ts       theme apply + persistence
  store/editorStore.ts   Zustand store: edit state, history, render scheduling
  components/      TopBar, Viewport, Sidebar + panels (Adjust/Filters/Scene/Transform/Export/Theme)
```

### Rendering pipeline
`source texture → [Pass 1: colour/tone] → FBO A → [Pass 2: clarity/sharpen/vignette/grain] → FBO B → copy to canvas`.
The canvas backs at full image resolution, so `toBlob`/`toDataURL` export at full quality. Geometry (rotate/flip) is baked into the source texture via a 2D canvas so it composes cleanly with the shader passes.

## Possible next steps
- Interactive crop rectangle with aspect presets.
- Curves & HSL-per-channel controls.
- TensorFlow.js scene auto-detection (see feasibility note).
- Local-contrast (CLAHE) clarity and selective/radial masks.
