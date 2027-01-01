# Frontend Moonwitness XV

## Kontrak

- Shell React mengelola hash URL, landing, autentikasi, dashboard dan panel navigasi. Panel akses dan simulator adalah halaman khusus. Modul data memakai renderer bersama.
- Semua permintaan data dari aplikasi React melalui `@moonwitness/client`. Klien publik membaca health dan session. Klien workspace mengikat ID perusahaan pada header X-XV-Company. Cookie HttpOnly tetap dikelola browser. Kredensial dan record tidak disimpan di localStorage.
- GET /api/v1/metadata/workspace mengembalikan array menu, view, field dan form create yang dapat digunakan. API memeriksa izin kembali pada setiap operasi. Metadata bukan batas keamanan. Permintaan dari tab dengan konteks perusahaan lama ditolak dengan 409.
- Tambahkan model, view list dan menu di manifest addon. Gunakan layout board untuk kartu dengan judul dan isi sebagai dua field pertama. Untuk tabel, columns dapat memilih satu key dari field JSON dan memformat persentase dalam satuan 0–100 atau status. Detail memperlihatkan field terproyeksi.
- Tautkan form melalui view.form. Registry memvalidasi tipe dan model yang sama. Server harus memvalidasi nilai serta menetapkan data sensitif. Lihat package/addon-community/src/manifest.ts. Form generik mendukung string, text, boolean, integer dan JSON. Relasi masih memakai ID. Recordset menyaring perusahaan dan pemilik sebelum pagination.
- Pencarian aplikasi hanya meliputi menu yang tersedia. Pencarian record hanya pada halaman aktif dengan 10 baris, diurutkan dari ID terbesar. Dashboard menampilkan tiga kiriman terakhir.

## Verifikasi

Jalankan pnpm test. Gunakan tests/auth.mjs hanya pada server uji dengan database baru dan XV_TEST_SETUP. Skrip membuat superuser, memeriksa ACL, pemisahan perusahaan dan kepemilikan record. Uji manual di browser dengan dua akun dan dua perusahaan sebelum peluncuran.

## Tahap berikutnya

1. Pencarian sisi server lintas halaman, filter tersimpan per pengguna dan pemilih relasi melalui metadata.
2. Moderasi komunitas dan balasan berutas sebelum membuka akses ke audiens yang lebih luas.
3. Dashboard yang dapat disusun per peran, riwayat audit yang dapat ditelusuri, dan pemberitahuan.
