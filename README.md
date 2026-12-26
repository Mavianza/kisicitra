# KisiCitra

Lihat bagaimana filter 3 × 3 mengubah citra dan telusuri hitungan di setiap piksel.

[Unduh ZIP](https://github.com/Mavianza/kisicitra/archive/refs/heads/main.zip). Ekstrak, buka `index.html`, lalu klik **Coba Contoh**.

![KisiCitra menampilkan pola sintetis, Sobel X, dan rincian hitungan piksel](docs/hasil.webp)

[Cuplikan alur penggunaan](docs/alur.gif)

## Cara pakai

1. Klik **Coba Contoh**. Pola sintetis 240 × 150 dibuka dengan Sobel X. Pada **X 118, Y 50**, penjumlahan menghasilkan **252** dan nilai hasil di PNG juga **252**.
2. Pilih **Rata-rata 3 × 3**, **Pertajam**, atau **Identitas**. Bobot, pembagi, mode output, dan aturan tepi bisa diedit. Klik **Terapkan filter**.
3. Klik lokasi di salah satu citra atau isi **X** dan **Y** lalu klik **Periksa**. Koordinat dimulai dari 0 di sudut kiri atas. Tabel menunjukkan sembilan pasangan intensitas dan bobot.
4. Gunakan **Buka gambar** untuk gambar sendiri. **Unduh PNG** menyimpan keluaran dari konfigurasi terakhir yang berhasil diterapkan.

Untuk membandingkan aturan tepi, gunakan contoh dengan preset **Rata-rata 3 × 3**. Periksa koordinat **0, 0**. Nilainya **42** saat memakai **Ulang piksel tepi** dan **19** saat memakai **Isi dengan nol**. Aplikasi berjalan langsung di browser modern, tanpa server atau npm.

## Keputusan teknis dan jaminan

- Alat ini ditujukan untuk mahasiswa yang belajar pengolahan citra digital. Contoh dibuat dengan pola sintetis. Kernel dipakai dalam orientasi yang ditulis, sehingga operasi spasialnya adalah korelasi. Ini mengikuti ide yang ditunjukkan pada tutorial `filter2D`. [Tutorial OpenCV](https://docs.opencv.org/5.0/tutorials/imgproc/imgtrans/filter_2d/filter_2d.html)
- Setiap piksel dihitung dengan menjumlahkan sembilan hasil perkalian piksel dan bobot. Jumlah dibagi pembagi, diubah ke nilai absolut jika dipilih, dibulatkan, dan dibatasi 0–255. Aturan tepi memakai piksel terdekat atau nilai nol.
- **Jaminan perilaku.** Nilai yang ditampilkan penjelajah piksel sama dengan nilai pada koordinat yang sama di PNG hasil. Identitas mempertahankan seluruh grayscale kerja. Gambar rusak atau pembagi tidak valid mempertahankan hasil terakhir.
- Gambar PNG, JPEG, dan WebP dibatasi ukuran berkas 8 MiB. Citra kerja dibatasi 384 piksel pada sisi terpanjang dan diperkecil proporsional bila perlu. Gambar transparan diberi latar putih sebelum dikonversi ke grayscale. Keluaran memakai ukuran citra kerja. Animasi pada berkas gambar berada di luar cakupan.
- Bobot menerima bilangan bulat −32 sampai 32, dengan pembagi 1–256. Sobel X memakai magnitudo satu arah lewat mode absolut. Simpan gambar sumber dan PNG jika perlu memakai hasil lagi. Parameter kerja ada di memori tab selama aplikasi terbuka.

## Struktur dan pengujian

| Berkas | Peran |
| --- | --- |
| `src/core.mjs` | Validasi, grayscale, korelasi, tepi, dan penjelasan piksel |
| `src/app.mjs` | Input gambar, preset, visualisasi, koordinat, dan PNG |
| `build.mjs` | Menggabungkan source ke `index.html` offline |
| `tests/` | Tes inti dan alur browser Chromium |

```sh
npm run build
npm test
python -m pip install -r requirements-test.txt
python -m playwright install chromium
python tests/browser.py
```

Enam tes inti dan empat skenario Chromium lulus dari ekstrak ZIP bersih. Cakupannya meliputi identitas piksel, dua kebijakan tepi, arah Sobel, nilai di PNG, file rusak dan pembagi nol, serta gambar sendiri. Tangkapan layar aktual 1366 × 768 ditinjau, dan tata letak selebar 390 px diperiksa lewat tes. Impor mandiri diuji dengan PNG. JPEG, WebP, Edge, dan Safari belum diuji terpisah.

## Kalau proyek ini dilanjutkan

| Tahap | Pengguna dan fitur bernilai | Bagian yang bisa dipakai ulang | Asumsi yang perlu diuji |
| --- | --- | --- | --- |
| 1 | Mahasiswa praktikum. Simpan preset kustom dan ekspor rincian hitungan agar konfigurasi bisa diulang saat menyusun laporan. | Validasi kernel, perhitungan per piksel, dan panel inspeksi | Praktikum membutuhkan catatan bobot dan titik uji yang bisa diperiksa ulang. |
| 2 | Asisten pengolahan citra. Tambahkan Sobel Y dan gabungkan magnitudo X/Y untuk membandingkan respons arah. | Operator spasial, aturan tepi, dan dua bidang perbandingan | Peserta perlu memeriksa perbedaan arah tepi pada gambar yang sama. |
