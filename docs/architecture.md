# MĪZĀN · Meaning, Interpretation, Zoning, Assessment, Normalization

## Arah dependensi

CLI dan Fastify memuat manifest melalui package/ts-kernel. Resolver memeriksa dependensi dan konflik sebelum package/ts-orm mengompilasi EntitySchema untuk MikroORM. Model dapat dideklarasikan sebagai objek atau kelas dengan @model. @extend menambah field tanpa mengganti definisi asli. Environment menyediakan transaction melalui AsyncLocalStorage, model, search, searchRead, browse, create, write dan unlink.

Base mendefinisikan res.* dan ir.* beserta izin per operasi. Web menyajikan dist/public yang dibangun Vite. React membaca menu dan kolom daftar dari metadata. MĪZĀN menyediakan formula, validasi, metadata riwayat, ekstensi reviewer dan endpoint kompatibilitas. Hook create menghitung ulang hasil dari payload. Data analisis lama memakai migrasi SQL tersendiri.

## API framework

- GET /api/v1/health, /api/v1/addons, /openapi.json
- GET /api/v1/metadata/models, /api/v1/metadata/models/:model, /api/v1/metadata/views/:id dan /api/v1/metadata/menus
- POST /api/v1/models/:model/search menerima `{"domain":[["active","=",true]],"fields":["id","name"],"limit":20,"offset":0}`. Filter mendukung kesetaraan dan batas 1–500.
- POST /api/v1/models/:model/read menerima `{"id":1}`. POST ke create dan PATCH ke /:id menerima objek field. DELETE ke /:id menghapus record jika diizinkan.
- POST /api/v1/models/mizan.analysis/actions/score menerima jumlah unit. Hanya action eksplisit yang tersedia.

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

1. Simpan versi sumber, rentang Unicode, revisi, alasan dan reviewer. Uji aturan kustom setiap addon sebelum akses publik.
2. Buat editor atom/bond, perbandingan BEFORE dan AFTER, ekspor serta benchmark terhadap label manual dan bobot 50:50.
3. Tambahkan adapter Atlas dan Rockway, worker NLP Python bila dibutuhkan. Tinjau setiap usulan AI dengan bukti. Pisahkan pemetaan atribut eksplisit dan interpretatif.
4. Isolasi eksperimen 3:4, 4:3, massa dan nomor atom dari scoring produksi. Evaluasi Rust/WASM hanya setelah profiling.

## Addon Auth

GET /api/v1/auth/session mengembalikan status onboarding dan identitas sesi. POST ke /api/v1/auth/onboard, login dan logout memakai JSON. Endpoint admin di prefix yang sama hanya untuk superuser. Kode onboarding disimpan sebagai digest dan dikonsumsi secara atomik bersama pembuatan superuser. Kredensial memakai scrypt dengan salt acak. Sesi memakai token acak 256 bit yang disimpan sebagai digest di PostgreSQL.

Setiap request mendapat Environment terpisah berisi aktor dan izin terbaru. Handler model memeriksa ACL pada recordset dan memeriksa izin action secara terpisah. Auth mengelola mutasi pengguna dan grup lewat jalur khusus. Endpoint penyimpanan MĪZĀN memeriksa izin create yang sama. Endpoint skor stateless tetap terbuka.

## Batas data

Satu perusahaan terhubung ke tepat satu workspace. Sesi menyimpan ID perusahaan aktif dan memeriksa kembali keanggotaan, grup serta izin pada setiap permintaan. Jika akses dicabut, sesi tidak beralih otomatis ke perusahaan lain. Superuser memilih perusahaan tanpa memerlukan keanggotaan.

Dengan Auth aktif, registry menandai model bisnis sebagai scoped secara default. XV ORM mengisi xv_company dan xv_owner dari sesi saat create. Search dan browse menambahkan syarat perusahaan dan bila diperlukan pemilik sebelum limit serta offset. Write dan delete memakai syarat yang sama langsung dalam kueri perubahan. Izin grup digabungkan per operasi. Opsi own membatasi akses ke pemilik jika semua grup pemberi izin membatasinya. Model administratif dan data referensi bersama memiliki kebijakan terpisah.

Pembatasan ini berada di lapisan aplikasi. Kueri SQL langsung dari addon tepercaya berada di luar recordset dan perlu pemeriksaan akses sendiri. Jangan memberikan kredensial PostgreSQL kepada pengguna aplikasi.
