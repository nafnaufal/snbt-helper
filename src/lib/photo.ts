export interface PhotoPreset {
  id: string
  name: string
  aspectWidth: number
  aspectHeight: number
  minWidth: number
  minHeight: number
  targetWidth: number
  minBytes: number
  maxBytes: number
  formats: string[]
}

/**
 * Preset awal berdasarkan ketentuan pas foto SNBT yang dilaporkan media dari
 * sosialisasi SNPMB 2026. Situs resmi hanya menyebut pas foto berwarna
 * terbaru, jadi preset ini dapat diubah dan bukan syarat resmi final.
 */
export const SNBT_PHOTO_PRESET: PhotoPreset = {
  id: 'builtin:snbt',
  name: 'Pas foto SNBT (preset, dapat diubah)',
  aspectWidth: 2,
  aspectHeight: 3,
  minWidth: 200,
  minHeight: 300,
  targetWidth: 600,
  minBytes: 40_000,
  maxBytes: 100_000,
  formats: ['image/jpeg'],
}

export interface PhotoInfo {
  width: number
  height: number
  bytes: number
  type: string
}

export interface PhotoCheck {
  label: string
  ok: boolean
  detail: string
}

export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`
  return `${(bytes / 1000).toFixed(1).replace('.', ',')} KB`
}

function formatAspect(value: number): string {
  return Number.isInteger(value) ? String(value) : String(value).replace('.', ',')
}

export function checkPhoto(info: PhotoInfo, preset: PhotoPreset): PhotoCheck[] {
  const ratio = info.width / info.height
  const targetRatio = preset.aspectWidth / preset.aspectHeight
  const ratioOk = Math.abs(ratio - targetRatio) / targetRatio <= 0.02
  const landscape = preset.aspectWidth > preset.aspectHeight
  const orientationOk = landscape ? info.width > info.height : info.height > info.width
  return [
    {
      label: `Rasio ${formatAspect(preset.aspectWidth)}:${formatAspect(preset.aspectHeight)}`,
      ok: ratioOk,
      detail: `${info.width} x ${info.height} px`,
    },
    {
      label: `Resolusi minimal ${preset.minWidth} x ${preset.minHeight} px`,
      ok: info.width >= preset.minWidth && info.height >= preset.minHeight,
      detail: `${info.width} x ${info.height} px`,
    },
    {
      label: 'Format sumber JPG/JPEG (hasil selalu JPG)',
      ok: preset.formats.includes(info.type),
      detail: info.type || 'tidak diketahui',
    },
    {
      label: `Ukuran file ${formatBytes(preset.minBytes)}-${formatBytes(preset.maxBytes)}`,
      ok: info.bytes >= preset.minBytes && info.bytes <= preset.maxBytes,
      detail: formatBytes(info.bytes),
    },
    {
      label: landscape ? 'Orientasi horizontal' : 'Orientasi vertikal',
      ok: orientationOk,
      detail: info.width > info.height ? 'horizontal' : 'vertikal',
    },
  ]
}

/**
 * Ukuran hasil dari lebar crop sumber. targetWidth adalah batas target,
 * bukan ukuran paksa: tidak pernah upscale melewati crop sumber, dan
 * minWidth hanya dipenuhi bila sumber memang mampu.
 */
export function outputSize(
  cropWidth: number,
  preset: PhotoPreset,
): { width: number; height: number } {
  const width = Math.max(
    Math.min(preset.targetWidth, cropWidth),
    Math.min(preset.minWidth, cropWidth),
  )
  return { width, height: Math.round((width * preset.aspectHeight) / preset.aspectWidth) }
}

/** Kotak crop tengah terbesar dengan rasio target di dalam gambar. */
export function centerCrop(
  width: number,
  height: number,
  aspectWidth: number,
  aspectHeight: number,
): { x: number; y: number; width: number; height: number } {
  const target = aspectWidth / aspectHeight
  if (width / height > target) {
    const cropWidth = Math.floor(height * target)
    return { x: Math.floor((width - cropWidth) / 2), y: 0, width: cropWidth, height }
  }
  const cropHeight = Math.floor(width / target)
  return { x: 0, y: Math.floor((height - cropHeight) / 2), width, height: cropHeight }
}

/** Kotak crop rasio target dengan posisi geser 0..1 pada sumbu bebas. */
export function cropBox(
  width: number,
  height: number,
  aspectWidth: number,
  aspectHeight: number,
  offsetX = 0.5,
  offsetY = 0.5,
): { x: number; y: number; width: number; height: number } {
  const base = centerCrop(width, height, aspectWidth, aspectHeight)
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
  return {
    ...base,
    x: Math.round((width - base.width) * clamp01(offsetX)),
    y: Math.round((height - base.height) * clamp01(offsetY)),
  }
}

export interface QualityResult {
  quality: number
  bytes: number
  inRange: boolean
}

/**
 * Cari kualitas JPEG yang ukuran hasilnya masuk rentang target.
 * encode(quality) mengembalikan ukuran byte hasil encode pada kualitas itu.
 * Pencarian biner terbatas; status rentang dikembalikan apa adanya.
 */
export async function findQualityForRange(
  encode: (quality: number) => Promise<number>,
  minBytes: number,
  maxBytes: number,
): Promise<QualityResult> {
  let lo = 0.1
  let hi = 0.98
  let best: QualityResult | null = null
  for (let i = 0; i < 12; i++) {
    const quality = (lo + hi) / 2
    const bytes = await encode(quality)
    const inRange = bytes >= minBytes && bytes <= maxBytes
    if (inRange && (!best || quality > best.quality)) {
      best = { quality, bytes, inRange }
    }
    if (bytes > maxBytes) hi = quality
    else if (bytes < minBytes) lo = quality
    else lo = quality
  }
  if (best) return best
  const quality = hi
  const bytes = await encode(quality)
  return { quality, bytes, inRange: bytes >= minBytes && bytes <= maxBytes }
}
