# Pecah PDF

Aplikasi web untuk memecah PDF tebal menjadi beberapa file kecil dengan nama yang rapi
dan berurutan. Semua proses berjalan di perangkat Anda. File PDF tidak diunggah ke mana pun.

Contoh hasil untuk buku 335 halaman, dipecah per 100:

```
hlm 001-100 portofolio manajemen investasi.pdf
hlm 101-200 portofolio manajemen investasi.pdf
hlm 201-300 portofolio manajemen investasi.pdf
hlm 301-335 portofolio manajemen investasi.pdf
```

**Buka aplikasinya:** <https://royy25721.github.io/pecah-pdf/>

## Isi folder

| File | Gunanya |
|---|---|
| `index.html` | Aplikasinya. Ini yang Anda buka. |
| `style.css` | Pengatur warna dan tata letak. |
| `app.js` | Otak aplikasi. |
| `vendor/` | Alat bantu pembaca dan pembuat PDF/ZIP. Jangan dihapus atau diganti nama. |
| `tests.html` | Halaman uji dan checklist uji manual. |
| `README.md` | Panduan ini. |

Semua file harus tetap berada dalam satu folder yang sama.

## 1. Menjalankan di laptop

**Mengunduh foldernya dari GitHub (sekali saja):**

1. Buka halaman repositori di GitHub.
2. Klik tombol hijau **Code**, lalu **Download ZIP**.
3. Buka folder Unduhan. Klik kanan file ZIP, lalu pilih **Extract All** / **Ekstrak Semua**
   (di Mac: klik dua kali). Langkah ini wajib. Aplikasi tidak jalan kalau dibuka dari dalam ZIP.

**Memakainya:**

1. Klik dua kali `index.html`. Aplikasi terbuka di browser, tanpa perlu internet.
2. Klik **Pilih file PDF**, atau tarik file ke kotaknya.
3. Pilih 50, 75, 100, atau isi angka sendiri. Periksa tabel pratinjau.
4. Klik **Proses**.
5. Pilih cara mengunduh:
   - **Unduh semua (ZIP)**: satu file ZIP berisi semua potongan.
   - **Unduh semua (PDF)**: semua potongan diunduh sebagai PDF terpisah. Kalau browser meminta
     izin mengunduh beberapa file, pilih **Izinkan**. Tombol ini tidak ada di iPhone dan iPad.
   - **Unduh**: hanya file itu.

## 2. Menayangkan online gratis (GitHub Pages)

Langkah ini diperlukan supaya aplikasi bisa dibuka di HP. Yang terlihat publik hanya kode
aplikasinya, bukan PDF Anda.

**Layar 1: membuat repositori baru**

1. Masuk ke <https://github.com>.
2. Klik tanda **+** di kanan atas, lalu **New repository**.
3. Isi **Repository name**, misalnya `pecah-pdf`.
4. Pilih **Public**. Di akun gratis, GitHub Pages hanya tersedia untuk repositori publik.
5. Klik **Create repository**.

**Layar 2: mengunggah file aplikasi**

1. Di halaman repositori yang masih kosong, klik tautan **uploading an existing file**.
2. Di laptop, buka folder aplikasi ini. Pilih **semua isinya** (Ctrl+A, di Mac Cmd+A),
   termasuk folder `vendor`.
3. Tarik semuanya ke halaman GitHub. Tunggu sampai semua nama file muncul. Jangan memasukkan
   ebook PDF Anda.
4. Klik tombol hijau **Commit changes**.
5. Periksa: `index.html` dan folder `vendor` harus langsung terlihat di halaman depan
   repositori, tidak berada di dalam folder lain.

**Layar 3: menyalakan GitHub Pages**

1. Di repositori itu, klik tab **Settings**.
2. Di menu kiri, klik **Pages**.
3. Di bagian **Source**, pilih **Deploy from a branch**.
4. Di bagian **Branch**, pilih **main** dan folder **/ (root)**, lalu klik **Save**.
5. Tunggu 1 sampai 3 menit, lalu muat ulang halaman. Link aplikasi muncul di bagian atas,
   bentuknya `https://nama-akun.github.io/pecah-pdf/`.

Buka link itu. Untuk memastikan semuanya beres, tambahkan `tests.html` di ujung link. Semua
baris harus bertanda LULUS.

## 3. Memasang di HP

Kirim link aplikasi ke HP Anda, misalnya lewat WhatsApp ke diri sendiri, lalu buka di Chrome
(Android) atau Safari (iPhone).

- **Android (Chrome):** ketuk menu titik tiga di kanan atas, lalu **Tambahkan ke layar utama**.
- **iPhone (Safari):** ketuk tombol **Bagikan** (kotak dengan panah ke atas), geser ke bawah,
  lalu **Tambah ke Layar Utama**.

Untuk membuka aplikasi di HP, Anda tetap perlu internet. PDF-nya sendiri tetap diproses di HP.

Menyimpan hasil di iPhone: file yang diunduh masuk ke aplikasi **File**, folder **Unduhan**.
Tombol **Bagikan** juga bisa dipakai untuk menyimpan ke File atau mengirim ke WhatsApp.

## 4. Memperbarui aplikasi

1. Siapkan file versi baru di laptop, misalnya `app.js`.
2. Buka repositori Anda di GitHub. Klik **Add file**, lalu **Upload files**.
3. Tarik file barunya. File dengan nama yang sama akan ditimpa. Untuk isi folder `vendor`,
   tarik seluruh foldernya.
4. Klik **Commit changes**, lalu tunggu 1 sampai 3 menit.
5. Buka lagi link aplikasi. Kalau tampilannya masih lama, muat ulang dengan Ctrl+F5
   (Mac: Cmd+Shift+R). Di HP, tutup tabnya lalu buka lagi.

## 5. Menguji

Klik dua kali `tests.html`. Uji otomatis berjalan sendiri. Di bawahnya ada file contoh
(PDF 335 halaman dan PDF terkunci) serta checklist uji manual untuk laptop dan HP.

## Yang perlu diketahui

- Nomor halaman mengikuti urutan halaman di file PDF, mulai dari 1, bukan nomor cetak di buku.
- Tautan yang melompat ke halaman lain (misalnya daftar isi yang bisa diklik) dan panel
  bookmark tidak berfungsi di hasil potongan. Tautan ke situs web tetap berfungsi.
- Pada sebagian kecil PDF, ukuran total potongan bisa lebih besar dari file asli, karena huruf
  dan gambar yang dipakai bersama harus ikut disalin ke setiap potongan.
- PDF terkunci tidak diproses, termasuk PDF yang bisa dibuka tetapi dibatasi izinnya.

## Alat yang dipakai

pdf-lib 1.17.1 (MIT), pdf.js / pdfjs-dist 3.11.174 (Apache 2.0), JSZip 3.10.1 (MIT). Lisensinya
ada di folder `vendor/`. pdf.js sengaja memakai versi 3, karena versi yang lebih baru tidak bisa
jalan saat `index.html` dibuka dengan klik dua kali.
