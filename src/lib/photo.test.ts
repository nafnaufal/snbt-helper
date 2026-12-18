import { describe, expect, it } from 'vitest'
import {
  centerCrop,
  cropBox,
  checkPhoto,
  findQualityForRange,
  formatBytes,
  SNBT_PHOTO_PRESET,
} from './photo'

describe('checkPhoto', () => {
  it('meloloskan foto sesuai preset', () => {
    const checks = checkPhoto(
      { width: 400, height: 600, bytes: 80_000, type: 'image/jpeg' },
      SNBT_PHOTO_PRESET,
    )
    expect(checks.every((c) => c.ok)).toBe(true)
  })

  it('menandai format dan ukuran yang salah', () => {
    const checks = checkPhoto(
      { width: 400, height: 600, bytes: 250_000, type: 'image/png' },
      SNBT_PHOTO_PRESET,
    )
    expect(checks.find((c) => c.label.startsWith('Format'))?.ok).toBe(false)
    expect(checks.find((c) => c.label.startsWith('Ukuran'))?.ok).toBe(false)
  })
})

describe('centerCrop', () => {
  it('memotong gambar lebar ke rasio 2:3 dari tengah', () => {
    expect(centerCrop(1200, 900, 2, 3)).toEqual({ x: 300, y: 0, width: 600, height: 900 })
  })

  it('memotong gambar tinggi ke rasio 2:3 dari tengah', () => {
    expect(centerCrop(600, 1200, 2, 3)).toEqual({ x: 0, y: 150, width: 600, height: 900 })
  })
})

describe('findQualityForRange', () => {
  it('menemukan kualitas dengan ukuran dalam rentang', async () => {
    const result = await findQualityForRange(async (q) => Math.round(q * 120_000), 40_000, 100_000)
    expect(result.inRange).toBe(true)
    expect(result.bytes).toBeGreaterThanOrEqual(40_000)
    expect(result.bytes).toBeLessThanOrEqual(100_000)
  })

  it('menandai rentang yang tidak tercapai', async () => {
    const result = await findQualityForRange(async () => 500_000, 40_000, 100_000)
    expect(result.inRange).toBe(false)
  })
})

describe('formatBytes', () => {
  it('memformat KB dengan koma desimal', () => {
    expect(formatBytes(80_500)).toBe('80,5 KB')
  })
})

describe('cropBox', () => {
  it('menggeser crop mengikuti offset', () => {
    expect(cropBox(1200, 900, 2, 3, 0, 0.5).x).toBe(0)
    expect(cropBox(1200, 900, 2, 3, 1, 0.5).x).toBe(600)
    expect(cropBox(600, 1200, 2, 3, 0.5, 1).y).toBe(300)
  })
})
