import { SNBT_PHOTO_PRESET, type PhotoPreset } from './photo'

/**
 * Preset bawaan adalah konstanta terpisah: tidak disalin ke localStorage
 * dan tidak bisa dihapus. Yang tersimpan hanya preset buatan pengguna
 * (metadata saja, bukan foto) dan id preset yang dipilih.
 */
/**
 * Preset generik adalah nilai awal untuk kemudahan, bukan syarat resmi
 * instansi mana pun. Semua dapat diubah dan disimpan sebagai preset baru.
 */
export const BUILTIN_PRESETS: PhotoPreset[] = [
  SNBT_PHOTO_PRESET,
  {
    id: 'builtin:foto-3x4',
    name: 'Foto 3x4 (generik, dapat diubah)',
    aspectWidth: 3,
    aspectHeight: 4,
    minWidth: 300,
    minHeight: 400,
    targetWidth: 600,
    minBytes: 40_000,
    maxBytes: 500_000,
    formats: ['image/jpeg'],
  },
  {
    id: 'builtin:scan-ktp',
    name: 'Scan KTP (generik, dapat diubah)',
    aspectWidth: 85.6,
    aspectHeight: 54,
    minWidth: 800,
    minHeight: 500,
    targetWidth: 1200,
    minBytes: 100_000,
    maxBytes: 2_000_000,
    formats: ['image/jpeg'],
  },
  {
    id: 'builtin:scan-ijazah',
    name: 'Scan ijazah A4 landscape (generik, dapat diubah)',
    aspectWidth: 297,
    aspectHeight: 210,
    minWidth: 1000,
    minHeight: 700,
    targetWidth: 1600,
    minBytes: 100_000,
    maxBytes: 5_000_000,
    formats: ['image/jpeg'],
  },
]

export const PRESETS_STORAGE_KEY = 'snbt-helper:presets:v1'

export interface PresetState {
  selectedId: string
  customPresets: PhotoPreset[]
}

export interface PresetStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function defaultPresetState(): PresetState {
  return { selectedId: SNBT_PHOTO_PRESET.id, customPresets: [] }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** Validasi satu preset dari data tak tepercaya. Null bila tidak valid. */
export function validatePreset(value: unknown): PhotoPreset | null {
  if (typeof value !== 'object' || value === null) return null
  const p = value as Record<string, unknown>
  if (typeof p.id !== 'string' || !p.id.startsWith('custom:')) return null
  if (typeof p.name !== 'string' || !p.name.trim() || p.name.trim().length > 80) return null
  if (!isFiniteNumber(p.aspectWidth) || p.aspectWidth <= 0 || p.aspectWidth > 1000) return null
  if (!isFiniteNumber(p.aspectHeight) || p.aspectHeight <= 0 || p.aspectHeight > 1000) return null
  if (!isFiniteNumber(p.minWidth) || p.minWidth < 1 || p.minWidth > 20_000) return null
  if (!isFiniteNumber(p.minHeight) || p.minHeight < 1 || p.minHeight > 20_000) return null
  if (!isFiniteNumber(p.targetWidth) || p.targetWidth < 1 || p.targetWidth > 10_000) return null
  if (!isFiniteNumber(p.minBytes) || p.minBytes < 1 || p.minBytes > 50_000_000) return null
  if (!isFiniteNumber(p.maxBytes) || p.maxBytes < p.minBytes || p.maxBytes > 50_000_000) return null
  if (
    !Array.isArray(p.formats) ||
    p.formats.length === 0 ||
    !p.formats.every((f) => typeof f === 'string' && f.startsWith('image/'))
  ) {
    return null
  }
  return {
    id: p.id,
    name: p.name.trim(),
    aspectWidth: p.aspectWidth,
    aspectHeight: p.aspectHeight,
    minWidth: Math.round(p.minWidth),
    minHeight: Math.round(p.minHeight),
    targetWidth: Math.round(p.targetWidth),
    minBytes: Math.round(p.minBytes),
    maxBytes: Math.round(p.maxBytes),
    formats: [...p.formats],
  }
}

/**
 * Baca state dari JSON tersimpan. Data rusak, versi tak dikenal, atau
 * entri tidak valid tidak membuat aplikasi gagal: entri rusak dibuang,
 * pilihan yang hilang kembali ke preset bawaan SNBT.
 */
export function parsePresetState(raw: string | null): PresetState {
  if (!raw) return defaultPresetState()
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return defaultPresetState()
  }
  if (typeof data !== 'object' || data === null) return defaultPresetState()
  const record = data as Record<string, unknown>
  if (record.version !== 1 || !Array.isArray(record.customPresets)) {
    return defaultPresetState()
  }
  const customPresets = record.customPresets
    .map(validatePreset)
    .filter((p): p is PhotoPreset => p !== null)
  const selectedId =
    typeof record.selectedId === 'string' &&
    [...BUILTIN_PRESETS, ...customPresets].some((p) => p.id === record.selectedId)
      ? record.selectedId
      : SNBT_PHOTO_PRESET.id
  return { selectedId, customPresets }
}

export function serializePresetState(state: PresetState): string {
  return JSON.stringify({ version: 1, ...state })
}

export function loadPresetState(storage: PresetStorage): PresetState {
  try {
    return parsePresetState(storage.getItem(PRESETS_STORAGE_KEY))
  } catch {
    return defaultPresetState()
  }
}

/** Simpan state. False bila penyimpanan gagal (kuota, mode privat, dll). */
export function savePresetState(storage: PresetStorage, state: PresetState): boolean {
  try {
    storage.setItem(PRESETS_STORAGE_KEY, serializePresetState(state))
    return true
  } catch {
    return false
  }
}

export function allPresets(state: PresetState): PhotoPreset[] {
  return [...BUILTIN_PRESETS, ...state.customPresets]
}

export function selectedPreset(state: PresetState): PhotoPreset {
  return allPresets(state).find((p) => p.id === state.selectedId) ?? SNBT_PHOTO_PRESET
}

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

export type AddPresetResult =
  | { ok: true; state: PresetState; preset: PhotoPreset }
  | { ok: false; error: string }

/**
 * Simpan salinan preset saat ini sebagai preset buatan pengguna.
 * Nama kosong dan nama duplikat (termasuk bentrok dengan bawaan) ditolak.
 */
export function addCustomPreset(
  state: PresetState,
  name: string,
  base: PhotoPreset,
  id = `custom:${Date.now().toString(36)}`,
): AddPresetResult {
  const trimmed = name.trim().replace(/\s+/g, ' ')
  if (!trimmed) return { ok: false, error: 'Nama preset tidak boleh kosong.' }
  if (trimmed.length > 80) return { ok: false, error: 'Nama preset maksimal 80 karakter.' }
  if (allPresets(state).some((p) => normalizeName(p.name) === normalizeName(trimmed))) {
    return { ok: false, error: 'Sudah ada preset dengan nama itu.' }
  }
  const preset: PhotoPreset = { ...base, id, name: trimmed, formats: [...base.formats] }
  if (!validatePreset(preset)) {
    return { ok: false, error: 'Nilai preset saat ini tidak valid untuk disimpan.' }
  }
  return {
    ok: true,
    preset,
    state: { selectedId: id, customPresets: [...state.customPresets, preset] },
  }
}

/** Hapus preset buatan pengguna. Pilihan aktif yang terhapus kembali ke bawaan. */
export function removeCustomPreset(state: PresetState, id: string): PresetState {
  const customPresets = state.customPresets.filter((p) => p.id !== id)
  return {
    customPresets,
    selectedId: state.selectedId === id ? SNBT_PHOTO_PRESET.id : state.selectedId,
  }
}
