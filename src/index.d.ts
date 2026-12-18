export type FitInput = Blob | File | HTMLImageElement | HTMLCanvasElement | ImageBitmap;

export interface FitOptions {
  /** Target size in KB (1 KB = 1024 bytes). */
  maxKB?: number;
  /** Target size in bytes (wins over maxKB). */
  maxBytes?: number;
  /** Longest side limit in px. 0 = no limit. */
  maxDimension?: number;
  /** Output format. 'auto' keeps JPEG/WebP; PNG becomes JPEG when it must shrink. */
  format?: 'auto' | 'jpeg' | 'webp' | 'png';
  minQuality?: number;
  maxQuality?: number;
  iterations?: number;
  maxScaleSteps?: number;
  minSide?: number;
  /** Background for JPEG (no alpha). Default '#ffffff'. */
  background?: string;
}

export interface FitResult {
  blob: Blob;
  width: number;
  height: number;
  type: string;
  quality: number;
  attempts: number;
  resized: boolean;
  originalSize?: number;
  /** false only if the target could not be reached within the downscale limits */
  fits?: boolean;
}

export function fitToKB(input: FitInput, options: FitOptions | number): Promise<FitResult>;
export function fitAllToKB(
  inputs: FitInput[],
  options: FitOptions | number,
  onProgress?: (done: number, total: number, last: FitResult) => void
): Promise<FitResult[]>;
export default fitToKB;
