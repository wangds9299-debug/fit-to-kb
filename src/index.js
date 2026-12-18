/*!
 * fit-to-kb — compress an image in the browser to fit a target file size.
 * Zero dependencies. MIT License.
 * https://github.com/wangds9299-debug/fit-to-kb
 */

const DEFAULTS = {
  maxDimension: 0,      // 0 = keep original size unless needed to hit the target
  format: 'auto',       // 'auto' | 'jpeg' | 'webp' | 'png'
  minQuality: 0.14,
  maxQuality: 0.92,
  iterations: 7,        // binary-search steps per size attempt
  maxScaleSteps: 6,     // how many times we may downscale
  minSide: 120,         // never shrink the shorter side below this (px)
  background: '#ffffff' // fill for formats without alpha (jpeg)
};

const MIME = { jpeg: 'image/jpeg', jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };

function pickMime(inputType, format) {
  if (format && format !== 'auto') {
    const m = MIME[String(format).toLowerCase()];
    if (!m) throw new Error('fit-to-kb: unknown format "' + format + '"');
    return m;
  }
  if (inputType === 'image/webp') return 'image/webp';
  if (inputType === 'image/png') return 'image/png';
  return 'image/jpeg';
}

async function decode(input) {
  if (typeof ImageBitmap !== 'undefined' && input instanceof ImageBitmap) return input;
  if (typeof HTMLImageElement !== 'undefined' && input instanceof HTMLImageElement) {
    if (!input.complete) await new Promise((r, j) => { input.onload = r; input.onerror = j; });
    return input;
  }
  if (typeof HTMLCanvasElement !== 'undefined' && input instanceof HTMLCanvasElement) return input;
  if (typeof Blob !== 'undefined' && input instanceof Blob) {
    if (typeof createImageBitmap === 'function') {
      try { return await createImageBitmap(input, { imageOrientation: 'from-image' }); } catch (_) { /* fall through */ }
    }
    if (typeof Image === 'undefined') throw new Error('fit-to-kb: cannot decode image in this environment');
    const url = URL.createObjectURL(input);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  throw new TypeError('fit-to-kb: input must be a Blob/File, HTMLImageElement, HTMLCanvasElement or ImageBitmap');
}

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toBlob(canvas, type, quality) {
  if (canvas.convertToBlob) return canvas.convertToBlob({ type, quality });
  return new Promise((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('fit-to-kb: canvas export failed'))), type, quality);
  });
}

/**
 * Compress an image so that its encoded size is <= the target.
 * Keeps the highest quality that fits; downscales only when even the lowest
 * acceptable quality is still too big.
 */
export async function fitToKB(input, options) {
  const opts = Object.assign({}, DEFAULTS, typeof options === 'number' ? { maxKB: options } : options);
  const target = opts.maxBytes != null ? opts.maxBytes : (opts.maxKB != null ? opts.maxKB * 1024 : null);
  if (!(target > 0)) throw new Error('fit-to-kb: pass maxKB or maxBytes');

  const inputType = (typeof Blob !== 'undefined' && input instanceof Blob) ? input.type : '';
  const inputSize = (typeof Blob !== 'undefined' && input instanceof Blob) ? input.size : undefined;
  let mime = pickMime(inputType, opts.format);

  const src = await decode(input);
  const ow = src.naturalWidth || src.width;
  const oh = src.naturalHeight || src.height;
  let w = ow, h = oh;

  if (opts.maxDimension > 0 && (w > opts.maxDimension || h > opts.maxDimension)) {
    const r = opts.maxDimension / Math.max(w, h);
    w = Math.max(1, Math.round(w * r));
    h = Math.max(1, Math.round(h * r));
  }

  // Already small enough, same size, same format: return the original untouched.
  if (inputSize != null && inputSize <= target && w === ow && h === oh && inputType === mime) {
    return { blob: input, width: ow, height: oh, type: inputType, quality: 1, attempts: 0, resized: false, originalSize: inputSize };
  }

  // PNG has no quality knob; if it's too big, switch to JPEG unless the caller forced PNG.
  if (mime === 'image/png' && opts.format !== 'png' && (inputSize == null || inputSize > target)) mime = 'image/jpeg';

  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  let attempts = 0;

  async function render(tw, th, q) {
    attempts++;
    if (canvas.width !== tw || canvas.height !== th) { canvas.width = tw; canvas.height = th; }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (mime === 'image/jpeg') { ctx.fillStyle = opts.background; ctx.fillRect(0, 0, tw, th); }
    else ctx.clearRect(0, 0, tw, th);
    ctx.drawImage(src, 0, 0, tw, th);
    return toBlob(canvas, mime, q);
  }

  let best = null, bestQ = opts.minQuality;
  const lossy = mime !== 'image/png';

  for (let step = 0; step <= opts.maxScaleSteps; step++) {
    const hiBlob = await render(w, h, opts.maxQuality);
    if (hiBlob.size <= target) { best = hiBlob; bestQ = opts.maxQuality; break; }

    const loBlob = lossy ? await render(w, h, opts.minQuality) : hiBlob;
    best = loBlob; bestQ = opts.minQuality;

    if (loBlob.size > target) {
      if (Math.min(w, h) <= opts.minSide || step === opts.maxScaleSteps) break;
      const ratio = Math.max(0.5, Math.min(0.9, Math.sqrt(target / loBlob.size) * 0.95));
      w = Math.max(1, Math.round(w * ratio));
      h = Math.max(1, Math.round(h * ratio));
      continue;
    }

    // Binary search the highest quality that still fits.
    let lo = opts.minQuality, hi = opts.maxQuality;
    for (let i = 0; i < opts.iterations; i++) {
      const mid = (lo + hi) / 2;
      const b = await render(w, h, mid);
      if (b.size <= target) { best = b; bestQ = mid; lo = mid; } else { hi = mid; }
    }
    break;
  }

  if (src.close && src !== input) src.close();

  return {
    blob: best,
    width: w,
    height: h,
    type: mime,
    quality: Math.round(bestQ * 1000) / 1000,
    attempts,
    resized: w !== ow || h !== oh,
    originalSize: inputSize,
    fits: best.size <= target
  };
}

/** Compress many files with the same target, in sequence. */
export async function fitAllToKB(inputs, options, onProgress) {
  const out = [];
  let i = 0;
  for (const f of inputs) {
    const r = await fitToKB(f, options);
    out.push(r);
    if (onProgress) onProgress(++i, inputs.length, r);
  }
  return out;
}

export default fitToKB;
