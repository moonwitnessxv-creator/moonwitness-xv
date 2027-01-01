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

Pada desktop cloud yang sudah disiapkan, buka http://127.0.0.1:3000 dari browser desktop tersebut dan isi nama, email, serta kata sandi. Server menerbitkan dan memakai kode dalam satu transaksi. Mode ini hanya untuk mesin pribadi tepercaya karena semua proses lokal dapat mengaksesnya. Operator mengaktifkannya dengan XV_LOCAL_ONBOARDING=1 pada proses server. Jangan aktifkan pada host bersama atau di belakang proxy.

Untuk akses jarak jauh atau instalasi standar:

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

API model dan penyimpanan analisis memerlukan sesi saat Auth aktif. Token XV_ADMIN_TOKEN hanya berlaku pada mode lama tanpa Auth. Skor tanpa penyimpanan, metadata dan health tetap publik. Gunakan HTTPS untuk akses di luar lingkungan lokal.

### Workspace, perusahaan dan aturan record

Di **Kelola pengguna dan hak akses**, buat workspace lalu perusahaan di dalamnya. Pilih perusahaan aktif di samping nama akun. Pengguna baru mendapat akses ke perusahaan aktif tanpa izin model. Untuk perusahaan lain, beri akses perusahaan, pindah ke perusahaan tersebut, lalu masukkan pengguna ke grup. Mencabut akses ke perusahaan sekaligus menghapus keanggotaan grup di sana.

- Satu sesi memilih satu perusahaan aktif. Semua data bisnis, termasuk analisis dan partner, mengikuti perusahaan itu. Superuser juga harus berpindah perusahaan untuk melihat data bisnis lainnya.
- Definisi grup dan izinnya berlaku di seluruh instalasi. Keanggotaan pengguna di setiap grup terpisah per perusahaan. Pemberian izin pada grup yang dipakai beberapa perusahaan memengaruhi semua anggotanya.
- Saat memberi izin read, write atau delete pada data bisnis, pilih **Milik sendiri** atau **Seluruh perusahaan aktif**. Jika beberapa grup memberikan izin yang sama, izin terluas berlaku dalam perusahaan aktif.
- Panel pengelolaan akun bersifat global dan hanya tersedia bagi superuser. Bahasa, negara, mata uang dan metadata adalah referensi bersama. Data lama tanpa perusahaan dipetakan ke Perusahaan utama dengan System Bot sebagai pemilik.
- API memakai POST /api/v1/auth/company dengan objek JSON berisi company (ID numerik). GET /api/v1/auth/session menyertakan daftar companies yang diizinkan. Kirim header X-XV-Company dengan ID yang ditampilkan untuk menolak operasi dari tab lama sesudah pergantian perusahaan.

Perintah CLI add dan remove menerima ID perusahaan opsional setelah kode grup. Jika tidak diberikan, CLI memakai perusahaan awal. Tambahkan own di akhir perintah grant untuk membatasi izin ke record milik sendiri.

Lihat [arsitektur dan kontrak](docs/architecture.md). Implementasi Go tetap tersedia untuk pembanding dengan Go 1.24.6+ melalui `go test ./...` dan `echo '{"positive":4,"negative":7,"neutral":4}' | go run ./apps/cli`.

## Moonwitness Design Kit

Buka **Design Kit** dari header aplikasi atau kunjungi `/design/`. Katalog dapat digunakan sebelum login. Pilihan tema dan mode gelap disimpan di browser. Unduh semua aset melalui `/moonwitness-kit.zip` atau gunakan tombol per ikon di katalog.

| Paket workspace | Isi |
| --- | --- |
| `@moonwitness/design` | Token warna, tipografi, bentuk, tema NoFace, Selene, Aurora dan Ember |
| `@moonwitness/assets` | Ikon Lucide, logo hoodie, stiker, ilustrasi Kickflip dan Noodles, panorama SVG |
| `@moonwitness/ui/raw` | Elemen dasar, kontrol input, dialog, tata letak, status |
| `@moonwitness/ui/blocks` | Panel autentikasi, tabel, navigasi, pencarian, metrik, pemilih tema |

Contoh penggunaan di aplikasi React yang dibangun dengan Vite:

```tsx
import "@moonwitness/ui/style.css";
import { setTheme } from "@moonwitness/design";
import { Button, Icon } from "@moonwitness/ui/raw";
import { ThemePicker } from "@moonwitness/ui/blocks";

setTheme("NoFace", false);

export function Toolbar({ save }: { save: () => void }) {
  return <><ThemePicker /><Button onClick={save}><Icon name="Save" />Simpan</Button></>;
}
```

Gunakan `pnpm build` dari root untuk membangun kedua halaman dan ZIP. Jalankan `node package/ts-assets/art.mjs` hanya jika ingin membuat ulang tiga panorama SVG dari sumbernya. Lisensi Lucide, Anton dan Manrope disertakan dalam ZIP.

### Bahasa dan desain

Addon web memuat `i18n` sebagai dependensi. `GET /api/v1/languages` menyediakan daftar bahasa dan bahasa cadangan. Auto memilih bahasa pertama yang didukung di daftar browser, termasuk id-ID dan en-US. Jika tidak ada yang cocok, UI memakai Indonesia. Pemilih bahasa menyimpan preferensi di browser ini lewat `xv-language`. Pilih Auto untuk kembali mengikuti browser. Data pengguna, teks sumber dan cerita karakter tetap asli.

Tambahkan pesan UI di `package/addon-i18n/src/messages.ts`, panggil `useLanguage()` di komponen dan gunakan `t()` untuk label. Gunakan token `--print-*` dari paket desain untuk garis tepi, bayangan, tekstur dan warna khas poster. Pratinjau komponen tersedia di `/design/`, galeri di `/cast/`.

### Portal dan workspace

Landing page tersedia di `/`. Buka `/#/login` untuk onboarding atau login. Setelah masuk, `/#/app` menampilkan dashboard. Ctrl+K atau ⌘K membuka pencarian aplikasi. Gunakan menu perusahaan untuk mengganti konteks. Pergantian perusahaan, logout dan reload membuang draf yang belum disimpan.

| Rute | Fungsi |
| --- | --- |
| `/#/app/mizan` | Simulasi dan penyimpanan sesuai izin |
| `/#/app/view/mizan.history` | Riwayat analisis |
| `/#/app/view/community.feed` | Papan internal perusahaan |
| `/#/app/access` | Administrasi superuser |
| `/design/`, `/cast/` | Katalog publik |

Untuk instalasi baru, migrasi database menyertakan addon community. Pada instalasi dengan daftar addon eksplisit, gunakan `pnpm xv addon install community` dan restart. Izin `community.post:read` menampilkan papan, `community.post:create` menambahkan formulir bagi pembaca. Pilih aturan semua record perusahaan untuk papan bersama. Setiap kiriman menyimpan nama penulis saat terbit. Papan belum mendukung komentar, moderasi atau penghapusan dari UI.

Lihat [kontrak frontend](docs/frontend.md) untuk menambahkan model dan view.
