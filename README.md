# fit-to-kb

**Compress an image in the browser so it fits a file-size limit — at the highest quality that still fits.**

[中文说明](./README.zh-CN.md) · [Live demo](https://wangds9299-debug.github.io/fit-to-kb/) · Zero dependencies · ~3 KB · MIT

Marketplaces, forms and CMSs love rules like *"main image must be under 500 KB"*. Setting `quality: 0.7` and hoping is not a strategy: you either overshoot the limit or throw away quality you didn't need to. `fit-to-kb` binary-searches the encoder quality to land just under your target, and only downscales when even the lowest acceptable quality is still too big.

```js
import { fitToKB } from 'fit-to-kb';

const { blob, quality, width, height } = await fitToKB(file, { maxKB: 500 });
// blob.size <= 500 * 1024, with the best quality that fits
```

## Why

- **Exact target, best quality.** Tries max quality first, then binary-searches `[minQuality, maxQuality]` (7 steps ≈ 1% precision).
- **Downscales only when needed**, proportionally, with a floor so images never become thumbnails.
- **Leaves already-small files untouched** — no needless re-encode.
- **PNG aware.** PNG has no quality knob, so an oversized PNG becomes JPEG (or keep PNG with `format: 'png'`). JPEG gets a white background instead of black where the PNG was transparent.
- **Runs anywhere modern**: main thread or Web Worker (uses `OffscreenCanvas` + `createImageBitmap` when available, honours EXIF orientation).
- **Private by design.** Nothing leaves the browser.

## Install

```bash
npm i github:wangds9299-debug/fit-to-kb
```

Or with no build step:

```html
<script type="module">
  import { fitToKB } from 'https://cdn.jsdelivr.net/gh/wangds9299-debug/fit-to-kb/src/index.js';
</script>
```

## API

### `fitToKB(input, options) → Promise<FitResult>`

`input`: `File` / `Blob`, `HTMLImageElement`, `HTMLCanvasElement` or `ImageBitmap`.
`options` can be a number (KB) or an object:

| Option | Default | |
|---|---|---|
| `maxKB` / `maxBytes` | — | Target size (one is required). 1 KB = 1024 bytes |
| `maxDimension` | `0` | Longest side limit in px (0 = keep) |
| `format` | `'auto'` | `'auto'`, `'jpeg'`, `'webp'`, `'png'` |
| `minQuality` / `maxQuality` | `0.14` / `0.92` | Quality search range |
| `iterations` | `7` | Binary search steps |
| `maxScaleSteps` | `6` | Max downscale rounds |
| `minSide` | `120` | Don't shrink the short side below this |
| `background` | `'#ffffff'` | Fill for JPEG output |

Returns `{ blob, width, height, type, quality, attempts, resized, originalSize, fits }`.

### `fitAllToKB(inputs, options, onProgress?)`

Same thing for a batch, sequentially, with a progress callback.

## Recipes

```js
// Amazon / Shopify / Taobao main image: max 2000px, under 1 MB, WebP
await fitToKB(file, { maxKB: 1024, maxDimension: 2000, format: 'webp' });

// Avatar upload limit of 200 KB, in a Web Worker
const bmp = await createImageBitmap(file);
await fitToKB(bmp, 200);

// Upload form
input.onchange = async () => {
  const { blob } = await fitToKB(input.files[0], { maxKB: 500 });
  const fd = new FormData(); fd.append('image', blob, 'photo.jpg');
  await fetch('/upload', { method: 'POST', body: fd });
};
```

## Examples

- [examples/index.html](./examples/index.html) — pick an image, compress it to 200 KB and read back the resulting size, quality and dimensions. One file, no build step, no dependency other than `src/index.js`.
- [Live demo](https://wangds9299-debug.github.io/fit-to-kb/) — the same thing as a page you can click around.

## Tests

- [test/test.html](./test/test.html) — in-browser self test. It draws deterministic images on a `<canvas>`, runs them through `fitToKB()` and asserts `blob.size <= target` for `maxBytes`, the `maxKB` shorthand, a tight target that needs downscaling, forced WebP output and already-small inputs. Serve the repository (`npx serve .`) and open the page: no build step and no test framework.

## Origin

Extracted from [OpenEcom AI Studio](https://github.com/wangds9299-debug/OpenEcom-AI-Studio), a local-first image workbench for online sellers, where it powers the batch "compress to X KB" tool.

## License

MIT

## Used in

- [OpenEcom AI Studio](https://github.com/wangds9299-debug/OpenEcom-AI-Studio) — local-first AI image studio for e-commerce sellers (where fit-to-kb came from).
