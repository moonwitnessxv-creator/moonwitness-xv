# Moonwitness XV

Framework modular TypeScript dengan Fastify, MikroORM dan PostgreSQL 16. Addon bawaan adalah Base, Web dan MĪZĀN. Editor MĪZĀN tetap memuat Al-Kahf 18:57 dan menghitung indeks 43:57.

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
XV_TEST_DATABASE_URL="$DATABASE_URL" pnpm test
PORT=3100 pnpm start
```

Alternatif Docker Compose dengan volume baru dan password yang dipertahankan saat restart:

```sh
test -f .env || (umask 077; echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)" > .env)
XV_PORT=3100 docker compose up -d --build
curl --retry 15 --retry-all-errors --retry-delay 2 -fsS http://127.0.0.1:3100/health
PORT=3100 DATABASE_URL=compose node tests/smoke.mjs
```

Smoke test menulis satu analisis ketika PostgreSQL aktif. Tabel analyses lama tetap digunakan. Variabel DATABASE_URL=compose hanya untuk proses tes.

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

Gunakan hanya di lingkungan lokal. Set XV_ADMIN_TOKEN yang acak dan rahasia di proses server untuk mengaktifkan menu administrasi dan API model. Kirim lewat Authorization Bearer. Operasi model tertutup jika token tidak diatur. Metadata, OpenAPI dan endpoint MĪZĀN tetap terbuka. Belum ada login per pengguna atau isolasi workspace.

Lihat [arsitektur dan kontrak](docs/architecture.md). Implementasi Go tetap tersedia untuk pembanding dengan Go 1.24.6+ melalui `go test ./...` dan `echo '{"positive":4,"negative":7,"neutral":4}' | go run ./apps/cli`.
