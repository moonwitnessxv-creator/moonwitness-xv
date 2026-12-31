# Moonwitness XV

Framework modular TypeScript dengan Fastify, MikroORM dan PostgreSQL 16. Addon bawaan adalah Base, Auth, Web dan MĪZĀN. Editor MĪZĀN tetap memuat Al-Kahf 18:57 dan menghitung indeks 43:57.

## Menjalankan lokal

Gunakan Node.js 24 dan pnpm 11.25.0 dari root. Jika perlu, pasang dengan `npm install -g pnpm@11.25.0`.

```sh
pnpm install --frozen-lockfile
pnpm test
PORT=3100 pnpm start
```

Buka http://127.0.0.1:3100 dan jalankan `PORT=3100 node tests/smoke.mjs` di terminal lain. Port default 8080. Tanpa DATABASE_URL, API memeriksa analisis tanpa menyimpan dan menonaktifkan operasi database. Jalankan `pnpm build` setelah mengubah sumber. `pnpm xv dev` menjalankan backend dari TypeScript dengan aset web hasil build.

## PostgreSQL

Untuk database eksternal, set DATABASE_URL di shell, lalu jalankan perintah berikut. Periksa rencana SQL sebelum menerapkan perubahan dan gunakan database pengembangan khusus. Perintah migrate menjalankan SQL addon yang idempoten, memperbarui skema MikroORM secara aditif dan mengisi metadata. Status hanya menampilkan perbedaan skema yang dikelola MikroORM.

```sh
pnpm xv db status
pnpm xv db migrate
pnpm xv db seed
pnpm xv auth setup
XV_TEST_DATABASE_URL="$DATABASE_URL" pnpm test
PORT=3100 pnpm start
```

Alternatif Docker Compose dengan volume baru dan password yang dipertahankan saat restart:

```sh
test -f .env || (umask 077; echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)" > .env)
XV_PORT=3100 docker compose up -d --build
curl --retry 15 --retry-all-errors --retry-delay 2 -fsS http://127.0.0.1:3100/health
docker compose exec api node dist/apps/cli/xv.js auth setup
```

Tabel analyses lama tetap digunakan. Gunakan tes smoke di atas untuk mode tanpa database. CI menjalankan tests/auth.mjs pada database baru khusus pengujian. Tes tersebut mengambil alih onboarding dan membuat akun uji, sehingga jangan menjalankannya di database pengguna.

## Addon dan CLI

```sh
pnpm xv addon list
pnpm xv model inspect res.user
pnpm xv registry inspect
pnpm xv metadata generate
pnpm xv types generate
pnpm xv addon create demo
pnpm xv addon install demo
pnpm xv addon upgrade demo
pnpm xv addon disable demo
```

Edit package/addon-demo/src/manifest.ts setelah create. Deklarasikan dependensi, model, izin, view dan action di manifest. Loader membaca kode addon tepercaya saat startup. Jangan memasang kode pihak ketiga yang belum diperiksa. Base wajib aktif. Perintah instalasi menyertakan dependensi dan menyimpan pilihan lokal di .xv/addons.json. Gunakan DATABASE_URL yang sama saat mengelola addon dan menjalankan server. Build ulang dan restart setelah mengubah addon. Menonaktifkan addon mempertahankan tabel dan data. Metadata JSON dan tipe hasil generate tersedia di .xv/.

## Akses

### Onboarding superuser

Auth aktif secara default bersama PostgreSQL. Untuk instalasi lama dengan daftar addon lokal, periksa `pnpm xv addon list` lalu jalankan `pnpm xv addon install auth` bila belum aktif. Restart server.

1. Setelah migrasi, jalankan `pnpm xv auth setup` dari terminal yang terhubung ke database yang sama. Untuk Compose gunakan perintah exec di atas. Kode berlaku sekali selama 15 menit. Pembuatan ulang membatalkan kode sebelumnya.
2. Buka aplikasi dan masukkan kode, nama, email serta kata sandi 12–256 karakter. Setelah superuser pertama dibuat, onboarding terkunci. Tidak ada kata sandi bawaan.
3. Di **Kelola pengguna dan hak akses**, buat pengguna dan grup. Tambahkan pengguna ke grup lalu pilih izin satu per satu. Superuser bisa menunjuk superuser tambahan dan mencabut haknya. Akun terakhir dilindungi.
4. Untuk pemulihan kata sandi dari Bash, gunakan terminal operator tepercaya. Penggantian kata sandi mengakhiri seluruh sesi akun itu.

```bash
read -rs -p 'Kata sandi baru: ' XV_PASSWORD
XV_PASSWORD="$XV_PASSWORD" pnpm xv auth password nama@example.org
unset XV_PASSWORD
```

### Izin dan identitas

System Bot adalah aktor internal untuk migrasi dan operasi CLI. Ia tidak dapat login. Aktivitas autentikasi dan permintaan perubahan yang berhasil dicatat di xv_auth_audit. Kredensial dan sesi berada di tabel privat terpisah dari API model. Sesi cookie HttpOnly SameSite Strict berlaku delapan jam. Untuk HTTPS di balik proxy, set XV_SECURE_COOKIE=1 pada server.

Pengguna biasa mendapatkan gabungan izin grup. Perubahan berlaku pada permintaan berikutnya. Contoh untuk akun yang sudah dibuat:

```sh
pnpm xv auth group reviewer
pnpm xv auth add nama@example.org reviewer
pnpm xv auth grant reviewer mizan.analysis read
pnpm xv auth grant reviewer mizan.analysis create
pnpm xv auth grant reviewer mizan.analysis action:score
pnpm xv auth revoke reviewer mizan.analysis create
pnpm xv auth remove nama@example.org reviewer
```

API model dan penyimpanan analisis memerlukan sesi saat Auth aktif. Token XV_ADMIN_TOKEN hanya berlaku pada mode lama tanpa Auth. Skor tanpa penyimpanan, metadata dan health tetap publik. Izin berlaku untuk seluruh model, termasuk semua baris riwayat. Gunakan di lingkungan tepercaya sampai isolasi workspace dan aturan per record tersedia.

Lihat [arsitektur dan kontrak](docs/architecture.md). Implementasi Go tetap tersedia untuk pembanding dengan Go 1.24.6+ melalui `go test ./...` dan `echo '{"positive":4,"negative":7,"neutral":4}' | go run ./apps/cli`.
