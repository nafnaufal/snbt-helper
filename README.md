# snbt-helper

Alat bantu menyiapkan pas foto SNBT langsung di browser, dari Laiblab.
File tidak diunggah ke server, tidak disimpan, dan tidak masuk analitik.

Demo: https://snbt.laiblab.my.id/

![snbt-helper](docs/screenshot.png)

> Bukan layanan resmi SNPMB. Preset foto awal (4x6 rasio 2:3, minimal
> 200x300 px, JPG/JPEG, 40-100 KB, latar polos) dilaporkan media dari
> sosialisasi SNPMB 2026 dan dapat diubah. Selalu periksa pengumuman resmi
> SNPMB tahun berjalan sebelum mengunggah berkas.

## Fitur MVP

- Cek gambar terhadap preset: rasio, resolusi, format sumber, ukuran file, orientasi.
- Preset bawaan: pas foto SNBT, foto 3x4, scan KTP, scan ijazah A4 landscape.
  Preset generik adalah nilai awal untuk kemudahan, bukan syarat resmi.
- Preset buatan pengguna tersimpan lokal di browser (metadata saja, bukan
  foto), bisa dipilih dan dihapus, bertahan sesudah reload.
- Putar, crop mengikuti rasio preset dengan geser horizontal/vertikal, resize
  tanpa upscale, konversi ke JPG.
- Preset ukuran file dapat diubah; hasil pemeriksaan diperbarui langsung
  tanpa reload.
- Kompres JPEG menuju rentang 40-100 KB dengan pencarian kualitas terbatas;
  status target ukuran ditampilkan pada hasil.
- Unduh hasil sebagai `pas-foto-snbt.jpg`.

Latar polos dan posisi wajah tidak diperiksa otomatis.

## Roadmap

- Pemeriksaan PDF (ukuran, jumlah halaman, format).
- Gambar ke PDF serta gabung/pisah PDF dengan pdf-lib.
- Checklist persiapan berkas generik.
- PWA/offline dan pemrosesan gambar besar di Web Worker.

Kompres PDF tidak dijanjikan sebelum terbukti pada berkas nyata: pemrosesan
ulang PDF dapat membesarkan file atau merusak teks, formulir, metadata, dan
tanda tangan.

## Pengembangan

Stack: Vite + React + TypeScript, deploy statis ke Cloudflare dengan
subdomain `laiblab.my.id`.

```bash
npm install
npm run dev
npm test
npm run build
```

Logika validasi, crop, dan pencarian kualitas kompresi ada di
`src/lib/photo.ts` sebagai modul bebas framework dan diuji di
`src/lib/photo.test.ts`.
