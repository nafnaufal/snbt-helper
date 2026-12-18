import { useRef, useState } from 'react'
import {
  cropBox,
  checkPhoto,
  findQualityForRange,
  formatBytes,
  outputSize,
  type PhotoPreset,
} from './lib/photo'
import {
  addCustomPreset,
  allPresets,
  loadPresetState,
  removeCustomPreset,
  savePresetState,
  selectedPreset,
  type PresetState,
} from './lib/presets'
import './App.css'

interface LoadedPhoto {
  file: File
  bitmap: ImageBitmap
  url: string
}

interface ResultPhoto {
  blob: Blob
  url: string
  width: number
  height: number
  quality: number
  inRange: boolean
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Gagal membuat JPEG'))),
      'image/jpeg',
      quality,
    )
  })
}

export default function App() {
  const [photo, setPhoto] = useState<LoadedPhoto | null>(null)
  const [result, setResult] = useState<ResultPhoto | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [rotation, setRotation] = useState(0)
  const [presetState, setPresetState] = useState<PresetState>(() =>
    loadPresetState(window.localStorage),
  )
  const [preset, setPreset] = useState<PhotoPreset>(() => selectedPreset(presetState))
  const [presetName, setPresetName] = useState('')
  const [presetError, setPresetError] = useState('')
  const [offsetX, setOffsetX] = useState(0.5)
  const [offsetY, setOffsetY] = useState(0.5)
  const inputRef = useRef<HTMLInputElement>(null)


  const checks = photo
    ? checkPhoto(
        { width: photo.bitmap.width, height: photo.bitmap.height, bytes: photo.file.size, type: photo.file.type },
        preset,
      )
    : []

  function persistPresetState(next: PresetState) {
    setPresetState(next)
    if (!savePresetState(window.localStorage, next)) {
      setPresetError('Preset tidak bisa disimpan di browser ini (penyimpanan lokal gagal).')
    }
  }

  function choosePreset(id: string) {
    const next = { ...presetState, selectedId: id }
    setPresetError('')
    persistPresetState(next)
    setPreset(selectedPreset(next))
    setResult(null)
  }

  function saveAsPreset() {
    const added = addCustomPreset(presetState, presetName, preset)
    if (!added.ok) {
      setPresetError(added.error)
      return
    }
    setPresetError('')
    setPresetName('')
    persistPresetState(added.state)
    setPreset(added.preset)
  }

  function deletePreset() {
    const next = removeCustomPreset(presetState, presetState.selectedId)
    setPresetError('')
    persistPresetState(next)
    setPreset(selectedPreset(next))
    setResult(null)
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setError('')
    setResult(null)
    setRotation(0)
    try {
      const bitmap = await createImageBitmap(file)
      if (photo) URL.revokeObjectURL(photo.url)
      setPhoto({ file, bitmap, url: URL.createObjectURL(file) })
    } catch {
      setError('File tidak bisa dibaca sebagai gambar di browser ini. Coba JPG atau PNG.')
    }
  }

  async function process() {
    if (!photo) return
    setBusy(true)
    setError('')
    try {
      const rotated = rotation % 180 !== 0
      const sourceWidth = rotated ? photo.bitmap.height : photo.bitmap.width
      const sourceHeight = rotated ? photo.bitmap.width : photo.bitmap.height
      const crop = cropBox(
        sourceWidth,
        sourceHeight,
        preset.aspectWidth,
        preset.aspectHeight,
        offsetX,
        offsetY,
      )
      const { width: targetWidth, height: targetHeight } = outputSize(crop.width, preset)

      const rotatedCanvas = document.createElement('canvas')
      rotatedCanvas.width = sourceWidth
      rotatedCanvas.height = sourceHeight
      const rctx = rotatedCanvas.getContext('2d')
      if (!rctx) throw new Error('Canvas tidak tersedia')
      rctx.translate(sourceWidth / 2, sourceHeight / 2)
      rctx.rotate((rotation * Math.PI) / 180)
      rctx.drawImage(photo.bitmap, -photo.bitmap.width / 2, -photo.bitmap.height / 2)

      const canvas = document.createElement('canvas')
      canvas.width = targetWidth
      canvas.height = targetHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas tidak tersedia')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, targetWidth, targetHeight)
      ctx.drawImage(rotatedCanvas, crop.x, crop.y, crop.width, crop.height, 0, 0, targetWidth, targetHeight)

      const found = await findQualityForRange(
        async (quality) => (await canvasToBlob(canvas, quality)).size,
        preset.minBytes,
        preset.maxBytes,
      )
      const blob = await canvasToBlob(canvas, found.quality)
      if (result) URL.revokeObjectURL(result.url)
      setResult({
        blob,
        url: URL.createObjectURL(blob),
        width: targetWidth,
        height: targetHeight,
        quality: found.quality,
        inRange: found.inRange,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memproses foto.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main>
      <header>
        <p className="brand">Laiblab</p>
        <h1>snbt-helper</h1>
        <p>
          Siapkan pas foto SNBT langsung di browser. File tidak diunggah ke server,
          tidak disimpan, dan tidak masuk analitik.
        </p>
      </header>

      <section aria-labelledby="foto">
        <h2 id="foto">Cek dan perbaiki pas foto</h2>
        <p className="note">
          Preset awal pas foto SNBT: 4x6 rasio 2:3, minimal 200 x 300 px,
          JPG/JPEG, 40-100 KB, latar polos. Preset generik lain (foto 3x4, scan
          KTP, scan ijazah) adalah nilai awal untuk kemudahan, bukan syarat
          resmi instansi mana pun. Semua preset dapat diubah; selalu periksa
          pengumuman resmi tahun berjalan. Alat ini bukan layanan resmi SNPMB.
        </p>

        <fieldset>
          <legend>Preset</legend>
          <label>
            Pilih preset
            <select
              value={presetState.selectedId}
              onChange={(e) => choosePreset(e.target.value)}
            >
              {allPresets(presetState).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nama preset baru
            <input
              type="text"
              value={presetName}
              maxLength={80}
              placeholder="Misalnya: pas foto lamaran"
              onChange={(e) => setPresetName(e.target.value)}
            />
          </label>
          <div className="actions">
            <button type="button" onClick={saveAsPreset}>
              Simpan sebagai preset baru
            </button>
            {presetState.selectedId.startsWith('custom:') && (
              <button type="button" onClick={deletePreset}>
                Hapus preset ini
              </button>
            )}
          </div>
          {presetError && <p role="alert">{presetError}</p>}
          <p className="note">
            Preset buatanmu tersimpan lokal di browser ini (metadata saja, bukan
            foto) dan bertahan sesudah reload. Mengubah ukuran minimum/maksimum
            tidak mengubah preset bawaan; simpan sebagai preset baru untuk
            menyimpannya.
          </p>
        </fieldset>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <button type="button" onClick={() => inputRef.current?.click()}>
          Pilih foto
        </button>
        {error && <p role="alert">{error}</p>}

        {photo && (
          <div className="grid">
            <figure>
              <img src={photo.url} alt="Foto asli yang dipilih" />
              <figcaption>
                Asli: {photo.bitmap.width} x {photo.bitmap.height} px,{' '}
                {formatBytes(photo.file.size)}, {photo.file.type || 'format tidak diketahui'}
              </figcaption>
            </figure>
            <div>
              <ul className="checks">
                {checks.map((check) => (
                  <li key={check.label} data-ok={check.ok}>
                    <span>{check.ok ? 'Sesuai' : 'Belum'}</span> {check.label}: {check.detail}
                  </li>
                ))}
              </ul>
              <p className="note">
                Latar polos dan posisi wajah tidak diperiksa otomatis; periksa sendiri
                sebelum mengunggah.
              </p>
              <fieldset>
                <legend>Preset (dapat diubah)</legend>
                <label>
                  Ukuran minimum (KB)
                  <input type="number" min={1} value={preset.minBytes / 1000}
                    onChange={(e) => setPreset({ ...preset, minBytes: Number(e.target.value) * 1000 })} />
                </label>
                <label>
                  Ukuran maksimum (KB)
                  <input type="number" min={1} value={preset.maxBytes / 1000}
                    onChange={(e) => setPreset({ ...preset, maxBytes: Number(e.target.value) * 1000 })} />
                </label>
                <label>
                  Geser crop horizontal
                  <input type="range" min={0} max={100} value={offsetX * 100}
                    onChange={(e) => setOffsetX(Number(e.target.value) / 100)} />
                </label>
                <label>
                  Geser crop vertikal
                  <input type="range" min={0} max={100} value={offsetY * 100}
                    onChange={(e) => setOffsetY(Number(e.target.value) / 100)} />
                </label>
              </fieldset>
              <div className="actions">
                <button type="button" onClick={() => setRotation((r) => (r + 90) % 360)}>
                  Putar 90°
                </button>
                <button type="button" onClick={() => void process()} disabled={busy}>
                  {busy
                    ? 'Memproses…'
                    : `Crop ${preset.aspectWidth}:${preset.aspectHeight}, resize, kompres JPG`}
                </button>
              </div>
            </div>
          </div>
        )}

        {result && (
          <div className="grid">
            <figure>
              <img src={result.url} alt="Hasil pas foto" />
              <figcaption>
                Hasil: {result.width} x {result.height} px, {formatBytes(result.blob.size)},
                kualitas JPEG {Math.round(result.quality * 100)}%
              </figcaption>
            </figure>
            <div>
              <p>
                {result.inRange
                  ? `Ukuran hasil masuk rentang preset ${formatBytes(preset.minBytes)}-${formatBytes(preset.maxBytes)}.`
                  : `Ukuran hasil belum masuk rentang preset ${formatBytes(preset.minBytes)}-${formatBytes(preset.maxBytes)}. Coba foto lain atau ubah preset.`}
              </p>
              <a
                href={result.url}
                download={preset.id === 'builtin:snbt' ? 'pas-foto-snbt.jpg' : 'hasil-gambar.jpg'}
              >
                Unduh hasil JPG
              </a>
            </div>
          </div>
        )}
      </section>

      <footer>
        <p>Roadmap: pemeriksaan PDF, gambar ke PDF, gabung/pisah PDF, checklist berkas.</p>
      </footer>
    </main>
  )
}
