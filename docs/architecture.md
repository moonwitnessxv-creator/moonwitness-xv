# MĪZĀN · Meaning, Interpretation, Zoning, Assessment, Normalization

## Arah dependensi

apps/web → package/ts-client → services/api → package/go-mizan ← apps/cli.
PostgreSQL hanya diakses dari service. Modul domain Go tidak bergantung pada HTTP, database atau model AI.
Konten asli dan contoh BEFORE berada di apps/web/sample.json. Editor hanya mengubah salinan dalam memori. Setiap pengiriman membuat baris baru jika database aktif. Tidak ada riwayat per pengguna pada tahap ini.

## Kontrak v1

- GET /health mengembalikan formula dan status konfigurasi penyimpanan.
- POST /v1/score menerima JSON positive, negative, neutral, unresolved. Jumlah masing-masing bilangan bulat 0–1.000.000. Nilai yang tidak dikirim dianggap nol. Total harus positif.
- POST /v1/analyses menerima reference, source, atoms dan bonds sesuai contoh. Hasil berupa id (null untuk mode tanpa database) dan score. Kunci unik per analisis, evidence harus substring persis, kedua ujung bond harus ada. Operator didokumentasikan tanpa otomatis membalik polaritas.
- Batas request 256 KiB. HTTP 400 untuk JSON tidak sesuai, 422 untuk data domain tidak valid, 503 jika penyimpanan gagal.

## MIZAN_4357_V1

Kiri 43 (Az-Zukhruf, Au dan Ag), kanan 57 (Al-Hadid, Fe), penghubung simbolis H₂O. Rasio adalah pilihan desain. Pertahankan versi ini saat menambah formula baru.

P positif, N negatif, U netral, Q belum diputuskan.

| Field | Rumus |
| --- | --- |
| raw | P − N |
| npi | 100 × raw / (P + N + U) |
| active | 100 × raw / (P + N) |
| weighted | (57P − 43N) / 100 |
| index | 100 × (57P − 43N) / (57P + 43N) |
| coverage | 100 × (P + N + U) / (P + N + U + Q) |
| minimum, maximum | indeks jika seluruh Q negatif, lalu seluruh Q positif |

Pembagi nol menghasilkan null. HOLD jika Q positif atau selisih berbobot nol. Selain itu REVIEW untuk negatif dan VERIFY untuk positif. Status tidak memvalidasi kebenaran tafsir. Cakupan hanya mengukur jumlah unit yang sudah diberi label. Pemeriksaan substring tidak memastikan ketepatan makna atau mendeteksi semua overlap.

## Tahap lanjutan

1. Simpan versi sumber, rentang Unicode, revisi, alasan dan reviewer. Tambahkan autentikasi dan batas workspace sebelum akses publik.
2. Buat editor atom/bond, perbandingan BEFORE dan AFTER, ekspor serta benchmark terhadap label manual dan bobot 50:50.
3. Tambahkan adapter Atlas dan Rockway, worker NLP Python bila dibutuhkan. Tinjau setiap usulan AI dengan bukti. Pisahkan pemetaan atribut eksplisit dan interpretatif.
4. Isolasi eksperimen 3:4, 4:3, massa dan nomor atom dari scoring produksi. Evaluasi Rust/WASM hanya setelah profiling.
