import { describe, expect, it } from 'vitest'
import { SNBT_PHOTO_PRESET } from './photo'
import {
  addCustomPreset,
  defaultPresetState,
  loadPresetState,
  parsePresetState,
  removeCustomPreset,
  savePresetState,
  selectedPreset,
  serializePresetState,
  type PresetStorage,
} from './presets'

function memoryStorage(initial: Record<string, string> = {}): PresetStorage & {
  data: Record<string, string>
} {
  const data = { ...initial }
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value
    },
  }
}

describe('preset tersimpan', () => {
  it('simpan dan baca kembali preset buatan pengguna', () => {
    const added = addCustomPreset(defaultPresetState(), 'Foto lamaran', SNBT_PHOTO_PRESET, 'custom:1')
    expect(added.ok).toBe(true)
    if (!added.ok) return
    const storage = memoryStorage()
    expect(savePresetState(storage, added.state)).toBe(true)
    const loaded = loadPresetState(storage)
    expect(loaded.customPresets).toHaveLength(1)
    expect(selectedPreset(loaded).name).toBe('Foto lamaran')
  })

  it('data rusak diabaikan dengan aman', () => {
    expect(parsePresetState('bukan json')).toEqual(defaultPresetState())
    expect(parsePresetState('{"version":99,"customPresets":[]}')).toEqual(defaultPresetState())
    const sebagianRusak = JSON.stringify({
      version: 1,
      selectedId: 'custom:hilang',
      customPresets: [
        { id: 'custom:rusak', name: '', aspectWidth: -1 },
        { ...SNBT_PHOTO_PRESET, id: 'custom:baik', name: 'Baik' },
      ],
    })
    const parsed = parsePresetState(sebagianRusak)
    expect(parsed.customPresets.map((p) => p.name)).toEqual(['Baik'])
    expect(parsed.selectedId).toBe(SNBT_PHOTO_PRESET.id)
  })

  it('nama kosong dan duplikat ditolak', () => {
    expect(addCustomPreset(defaultPresetState(), '   ', SNBT_PHOTO_PRESET).ok).toBe(false)
    expect(
      addCustomPreset(defaultPresetState(), SNBT_PHOTO_PRESET.name, SNBT_PHOTO_PRESET).ok,
    ).toBe(false)
    const added = addCustomPreset(defaultPresetState(), 'Punya saya', SNBT_PHOTO_PRESET, 'custom:1')
    if (!added.ok) throw new Error('seharusnya berhasil')
    expect(addCustomPreset(added.state, 'punya  saya', SNBT_PHOTO_PRESET).ok).toBe(false)
  })

  it('menghapus preset aktif kembali ke bawaan', () => {
    const added = addCustomPreset(defaultPresetState(), 'Sementara', SNBT_PHOTO_PRESET, 'custom:1')
    if (!added.ok) throw new Error('seharusnya berhasil')
    const removed = removeCustomPreset(added.state, 'custom:1')
    expect(removed.customPresets).toHaveLength(0)
    expect(selectedPreset(removed).id).toBe(SNBT_PHOTO_PRESET.id)
  })

  it('serialisasi hanya metadata preset, tanpa data foto', () => {
    const added = addCustomPreset(defaultPresetState(), 'Metadata', SNBT_PHOTO_PRESET, 'custom:1')
    if (!added.ok) throw new Error('seharusnya berhasil')
    const raw = serializePresetState(added.state)
    expect(raw).not.toContain('data:image')
    expect(JSON.parse(raw).version).toBe(1)
  })
})
