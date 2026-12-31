# Moonwitness XV · MĪZĀN

Monorepo untuk analisis semantik yang bisa diperiksa ulang. Versi awal berisi kalkulator 43:57, contoh Al-Kahf 18:57 dan editor polaritas manual.

## Menjalankan lokal

Gunakan Go 1.24.6+ dan Node.js 24 dari root repositori.

```sh
npm ci
npm test
go test ./...
go run ./services/api
```

Buka http://127.0.0.1:8080. npm test juga membangun dist. Tanpa DATABASE_URL, analisis diproses tanpa disimpan. Jalankan `node tests/smoke.mjs` di terminal kedua untuk menguji API dengan contoh bawaan. Jika database terhubung, tes ini menulis satu contoh.

## CLI tanpa UI

```sh
echo '{"positive":4,"negative":7,"neutral":4}' | go run ./apps/cli
```

Skor mentah −3, NPI −20%, indeks MĪZĀN −13,80%. Gunakan titik desimal di JSON.

## Docker Compose

```sh
# Untuk instalasi baru, buat .env hanya jika belum ada
test -f .env || (umask 077; echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)" > .env)
docker compose up -d --build
```

PostgreSQL 16 menjalankan database/migrations pada volume kosong. Untuk database eksternal jalankan 001_init.sql terlebih dahulu, lalu set DATABASE_URL. Pertahankan password dan volume saat restart. API tanpa login ini ditujukan untuk penggunaan lokal. Jangan buka akses publik sebelum menambahkan autentikasi dan isolasi data.

## Struktur

| Lokasi | Fungsi |
| --- | --- |
| apps/web | Dashboard TypeScript dan contoh yang dapat disetel ulang |
| apps/cli | Perhitungan lewat stdin |
| package/go-mizan | Sumber tunggal aturan scoring, atom, evidence dan bond |
| package/ts-client | Klien HTTP bertipe untuk web dan integrasi internal |
| services/api | HTTP, penyajian dist, penyimpanan opsional |
| database/migrations | Skema PostgreSQL |
| tests | Tes klien dan integrasi HTTP |

Lihat [blueprint teknis](docs/architecture.md). Gunakan satu go.mod, npm workspaces, package/go-* dan package/ts-* untuk kode bersama. Jalankan gofmt dan tes dari root.
