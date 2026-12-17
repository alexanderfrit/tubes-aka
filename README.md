<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/hero-light.svg">
  <img alt="Grand Search Desk — Perbandingan Linear Search vs Binary Search" src="docs/readme/hero-light.svg" width="100%">
</picture>

<br/>

<a href="https://alexanderfrit.github.io/tubes-aka/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/cta-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/readme/cta-light.svg">
    <img alt="Buka Live Demo True C++ WebAssembly di GitHub Pages" src="docs/readme/cta-light.svg" width="360">
  </picture>
</a>

<p>
  <strong>Tugas Besar Analisis Kompleksitas Algoritma (Soal No. 45) · Kelas S1SE-09-01</strong><br/>
  <sub>Engine <strong>C++17 Strategy Pattern</strong> (Native <code>.exe</code> &amp; <strong>True C++ WebAssembly</strong>) · Antarmuka <strong>React 19 + WebGL2 Liquid Glass UI</strong></sub>
</p>

<p>
  <a href="#1-judul--identitas-studi-kasus">Judul</a> ·
  <a href="#2-anggota-kelompok">Anggota</a> ·
  <a href="#3-deskripsi-studi-kasus-permasalahan">Studi Kasus</a> ·
  <a href="#4-deskripsi-dua-algoritma--arsitektur-strategy-pattern">Algoritma &amp; Strategy</a> ·
  <a href="#5-cara-menjalankan-aplikasi">Cara Menjalankan</a> ·
  <a href="#6-screenshot-aplikasi-berjalan--penjelasan">Screenshot UI</a> ·
  <a href="#7-grafik-perbandingan-running-time">Grafik</a> ·
  <a href="#8-tabel-pengukuran-empiris--kelas-kompleksitas">Tabel</a> ·
  <a href="#9-analisis-perbandingan--mini-adr">Analisis &amp; ADR</a> ·
  <a href="#10-referensi">Referensi</a>
</p>

<br/>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/bento-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/bento-light.svg">
  <img alt="Empat Modul Interaktif Grand Search Desk" src="docs/readme/bento-light.svg" width="100%">
</picture>

</div>

---

> [!NOTE]
> **Pengganti Laporan Resmi LMS (`README.md`)**: Dokumen ini disusun sebagai laporan lengkap Tugas Besar Mata Kuliah *Analisis Kompleksitas Algoritma* (Telkom University — `PS1SE-09-01`), mencakup seluruh implementasi algoritma iteratif & rekursif mandiri dalam C++, pengujian skala `n = 100` hingga `n = 500.000`, serta arsitektur **True C++ WebAssembly** yang dapat dijalankan langsung di browser melalui GitHub Pages.

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/divider-light.svg">
  <img alt="" src="docs/readme/divider-light.svg" width="100%">
</picture>
</div>

## 1. Judul & Identitas Studi Kasus

- **Judul Proyek**: **Grand Search Desk** — Analisis Kompleksitas & Perbandingan Empiris *Linear Search (Iteratif)* vs *Binary Search (Rekursif)* pada Fitur Pencarian Reservasi Hotel
- **Nomor Soal Referensi**: **Soal No. 45** — Aplikasi Manajemen Reservasi Hotel (*Hotel Booking Demand Dataset*)
- **Dataset Asli**: `hotel_bookings.csv` (**119.390 baris** reservasi, **178 kode negara unik**, diperluas melingkar hingga **$n = 500.000$ baris** pada mode uji kustom)
- **Pola Desain Perangkat Lunak**: **Strategy Pattern** (`StrategiCari` → `LinearSearch` & `BinarySearch`) di C++17 tanpa `std::sort` maupun fungsi pencarian bawaan library
- **Live Demo (C++ WASM)**: [https://alexanderfrit.github.io/tubes-aka/](https://alexanderfrit.github.io/tubes-aka/)

---

## 2. Anggota Kelompok

| No | Nama Lengkap | NIM | Kelas | Kontribusi Utama |
| :---: | :--- | :--- | :---: | :--- |
| 1 | **Alexander Fritz Isaie** | `109092500009` | `S1SE-09-01` | Arsitektur Strategy Pattern C++, Bridge WebAssembly, & Antarmuka Web Liquid Glass |
| 2 | **Nicky Muhammad Nuraziz** | `109092500037` | `S1SE-09-01` | Implementasi `LinearSearch`, Perekam Trace Iteratif, & Uji Skala Soal 45 |
| 3 | **Abednego Cahyo Nugroho** | `109092500032` | `S1SE-09-01` | Implementasi `BinarySearch` Rekursif, `MergeSort` Manual, & Verifikasi Empiris |
| 4 | **Raihan Azka Rahmat Izzaty** | `109092500003` | `S1SE-09-01` | Analisis Kompleksitas, Pemodelan Titik Impas ($k^*$), & Penyusunan Laporan |

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/divider-light.svg">
  <img alt="" src="docs/readme/divider-light.svg" width="100%">
</picture>
</div>

## 3. Deskripsi Studi Kasus Permasalahan

Dalam operasional meja depan perhotelan (*front-office*), petugas reservasi kerap harus memfilter daftar pemesanan tamu berdasarkan **kode negara asal (`country`)** untuk keperluan laporan okupansi, verifikasi dokumen check-in, maupun segmentasi tamu dari **119.390 baris** catatan reservasi pada *Hotel Booking Demand Dataset* (Antonio et al., 2019).

Setiap baris catatan reservasi direpresentasikan oleh struktur `Reservasi` (nama hotel, tahun & bulan kedatangan, kode negara `country`, tarif rata-rata harian `tarif`/ADR, dan status reservasi). Secara nyata, sebaran kode negara sangat timpang:

| Kategori Uji | Contoh Target | Kemunculan (119.390 baris) | Makna Pengujian |
| :--- | :---: | :---: | :--- |
| **Populer / Awal (*Best Case*)** | `PRT` | `48.590` baris (`40,7%`) | Muncul sejak indeks `#0` — Linear Search selesai dalam `1` langkah |
| **Menengah (*Typical Search*)** | `BWA` | Pertama di indeks `#496` ($n = 1.000$) | Menggambarkan pencarian di pertengahan tabel reservasi |
| **Langka (*Rare Match*)** | `KIR`, `NCL`, `SDN` | Hanya `1` baris | Linear Search harus menyisir nyaris seluruh daftar bila data berada di belakang |
| **Tidak Ada (*Worst Case*)** | `ZZZ` | `0` baris | Kedua algoritma memindai batas maksimum rentang sebelum menyatakan tidak ditemukan |

Ketika ukuran data ($n$) meningkat dari ratusan menjadi ratusan ribu baris (`100` hingga `119.390`, dan dapat diuji bebas sampai `500.000` baris dengan *cyclic bootstrapping* dari dataset asli), pemilihan strategi pencarian berdampak langsung pada latensi kueri dan pengalaman pengguna.

---

## 4. Deskripsi Dua Algoritma & Arsitektur Strategy Pattern

Seluruh inti algoritma ditulis mandiri menggunakan **ISO C++17** pada `src/inti_algoritma/` tanpa menggunakan `std::sort`, `std::find`, maupun `std::binary_search`, serta dipisahkan lewat **Strategy Pattern** agar strategi pencarian dapat ditukar saat runtime tanpa mengubah modul pemanggil.

### A. Linear Search (Iteratif) — `O(n)`
- **Berkas Sumber**: [`src/inti_algoritma/LinearSearch.h`](src/inti_algoritma/LinearSearch.h)
- **Mekanisme**: Memindai elemen secara berurutan dari indeks `0` hingga `jumlahData - 1` menggunakan perulangan `for` sampai ditemukan `data[i].country == targetNegara`.
- **Relevansi terhadap Studi Kasus**: Cocok pada daftar reservasi harian mentah (*unsorted log*) yang terus menerima entri baru setiap menit dan hanya sesekali dicari, karena **tidak memerlukan biaya pengurutan awal ($O(n \log n)$)**.

### B. Binary Search (Rekursif) + Merge Sort Manual — `O(log n)`
- **Berkas Sumber**: [`src/inti_algoritma/BinarySearch.h`](src/inti_algoritma/BinarySearch.h) & [`src/inti_algoritma/UrutkanData.h`](src/inti_algoritma/UrutkanData.h)
- **Mekanisme**: Data terlebih dahulu diurutkan menaik A→Z berdasarkan `country` memakai algoritma **Merge Sort rekursif manual** ($O(n \log n)$). Saat pencarian, fungsi rekursif `cariDiRentang(data, targetNegara, kiri, kanan, langkah)` memeriksa titik tengah `tengah = (kiri + kanan) / 2`, lalu mempersempit ruang pencarian menjadi setengah kiri `[kiri .. tengah - 1]` atau setengah kanan `[tengah + 1 .. kanan]` hingga cocok atau `kiri > kanan`.
- **Relevansi terhadap Studi Kasus**: Ideal untuk katalog reservasi historis berjumlah besar (`n = 50.000 – 500.000`) yang bersifat *read-heavy* (disortir sekali, dicari ribuan kali sepanjang shift resepsionis).

### C. Diagram Arsitektur & Struktur Proyek

```mermaid
flowchart LR
    UI["React 19 + WebGL2 Liquid Glass UI<br/>(web/src/)"] -->|"Mode Lokal (HTTP /api)"| Node["Node Bridge<br/>(web/server.mjs)"]
    UI -->|"Mode GitHub Pages (Worker)"| Worker["WASM Web Worker<br/>(wasmWorker.ts)"]
    Node --> Exe["hotel_engine.exe<br/>(main_engine.cpp)"]
    Worker --> Wasm["hotel_engine.wasm<br/>(wasm_bridge.cpp)"]
    Exe --> Mesin["MesinCari · StrategiCari<br/>(KontrakStrategi.h)"]
    Wasm --> Mesin
    Mesin -->|"Iteratif O(n)"| Lin["LinearSearch.h"]
    Mesin -->|"Rekursif O(log n)"| Bin["BinarySearch.h"]
    Bin -.->|"Prasyarat Terurut O(n log n)"| MS["UrutkanData.h (MergeSort)"]
```

<details>
<summary><strong>Lihat Struktur Folder Lengkap & 4 File Presentasi Inti C++ (Klik untuk membuka)</strong></summary>

```text
TUBES AKA/
├── .github/workflows/deploy.yml   # Pipeline CI/CD GitHub Actions: Emscripten C++ -> WASM -> Pages
├── build_and_run.ps1              # Skrip satu perintah untuk ekstrak CSV, kompilasi g++, build web & jalankan
├── hotel_bookings.csv.zip         # Dataset asli Hotel Booking Demand (119.390 baris, 1,28 MB)
├── scripts/
│   └── prepare_static_assets.mjs  # Generator TSV ringkas 6 kolom & bundel JSON header C++ untuk WASM
├── src/
│   ├── inti_algoritma/            # ZONA PRESENTASI (4 header C++ murni, bersih & bergaya pseudocode)
│   │   ├── KontrakStrategi.h      # Struct Reservasi, HasilCari, StrategiCari, & kelas MesinCari (chrono)
│   │   ├── LinearSearch.h         # Algoritma Linear Search iteratif
│   │   ├── BinarySearch.h         # Algoritma Binary Search rekursif
│   │   └── UrutkanData.h          # Implementasi Merge Sort manual tanpa std::sort
│   └── engine/
│       ├── PembacaCSV.cpp/.h      # Parser CSV native C++
│       ├── PerekamAnimasi.cpp/.h  # Perekam langkah & call-stack frame untuk Live Tracer
│       ├── main_engine.cpp        # CLI IPC engine native (hotel_engine.exe)
│       └── wasm_bridge.cpp        # Bridge Emscripten (Embind) yang memanggil header asli src/inti_algoritma/
├── web/                           # Antarmuka React 19 + Tailwind CSS v4 + WebGL2 Liquid Glass UI
└── screenshots/                   # Grafik empiris PNG & tangkapan layar aplikasi Light & Dark
```

</details>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/divider-light.svg">
  <img alt="" src="docs/readme/divider-light.svg" width="100%">
</picture>
</div>

## 5. Cara Menjalankan Aplikasi

Aplikasi ini mendukung **dua cara eksekusi True C++** menggunakan logika algoritma identik dari `src/inti_algoritma/*.h`:

### Opsi 1 — Langsung di Browser via GitHub Pages (True C++ WebAssembly)
Tidak perlu instalasi apa pun — buka [**https://alexanderfrit.github.io/tubes-aka/**](https://alexanderfrit.github.io/tubes-aka/). Saat halaman dimuat, *Web Worker* menjalankan `hotel_engine.wasm` yang dikompilasi oleh Emscripten langsung dari berkas sumber C++ `src/inti_algoritma/*.h` terhadap seluruh 119.390 baris data asli.

### Opsi 2 — Menjalankan Secara Lokal (`localhost:3000` dengan Native `g++`)
**Prasyarat**: Compiler C++17 (`g++` MinGW/GCC/Clang), Node.js 20+, dan browser modern dengan dukungan WebGL2.

```powershell
# Cara tercepat (ekstrak dataset, kompilasi build/hotel_engine.exe, build web & buka localhost:3000)
.\build_and_run.ps1
```

<details>
<summary><strong>Langkah Kompilasi & Jalankan Manual (PowerShell / Bash)</strong></summary>

```powershell
# 1. Ekstrak dataset hotel_bookings.csv.zip ke folder data/
Expand-Archive -Path hotel_bookings.csv.zip -DestinationPath data -Force

# 2. Kompilasi engine native C++17 (-fno-optimize-sibling-calls menjaga rekursi murni Binary Search)
New-Item -ItemType Directory -Force -Path build | Out-Null
g++ -std=c++17 -O2 -fno-optimize-sibling-calls -static -Wall -Wextra `
  src/engine/PembacaCSV.cpp `
  src/engine/PerekamAnimasi.cpp `
  src/engine/main_engine.cpp `
  -o build/hotel_engine.exe

# 3. Bangun UI React + Liquid Glass dan jalankan server bridge Node <-> C++
cd web
npm install
npm run build
npm start
# Buka http://localhost:3000 di browser
```

</details>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/divider-light.svg">
  <img alt="" src="docs/readme/divider-light.svg" width="100%">
</picture>
</div>

## 6. Screenshot Aplikasi Berjalan & Penjelasan

Antarmuka **Grand Search Desk** memanfaatkan *Official Liquid Glass UI + Vercel `@ui-sdk/react`* dengan efek refraksi WebGL2 nyata dan transisi sapuan tema **Apple Frost (Light)** ↔ **Dark Obsidian (Dark)**. *(Gambar di bawah otomatis menyesuaikan tema GitHub Anda).*

### Tab 1 — `Cari Tamu` (Eksplorasi Dataset & Input `n` Bebas)
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshots/app_cari_dark.png">
  <source media="(prefers-color-scheme: light)" srcset="screenshots/app_cari_light.png">
  <img alt="Screenshot Tab Cari Tamu — Grand Search Desk" src="screenshots/app_cari_light.png" width="100%">
</picture>

- **Kontrol Pencarian Cerdas**: Kolom `GlassSearch` mendukung pencarian kode negara atau pilihan cepat (*Populer*, *Menengah*, *Langka*, *Worst*), pemilih strategi (`Bandingkan Keduanya`, `Linear`, `Binary`), serta **input nilai $n$ bebas (`1` hingga `500.000` baris)** yang memperluas dataset secara melingkar bila $n > 119.390$.
- **Kartu KPI & Grafik Top 7 Negara**: Menampilkan jumlah kecocokan, jumlah perbandingan, dan waktu eksekusi murni C++ (`std::chrono`), dilengkapi lensa kaca vertikal `GlassLens` pada *Top 7 Negara* serta tabel sampel reservasi yang dapat diklik untuk membuka dialog detail `GlassDialog`.

### Tab 2 — `Live Tracer` (Visualisasi Eksekusi Kode C++ Baris demi Baris)
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshots/app_tracer_dark.png">
  <source media="(prefers-color-scheme: light)" srcset="screenshots/app_tracer_light.png">
  <img alt="Screenshot Tab Live Tracer — Grand Search Desk" src="screenshots/app_tracer_light.png" width="100%">
</picture>

- **Panggung Optik WebGL2 Sinkron**: Panel kiri (`LinearSearch.h`) menampilkan lensa pemindai WebGL2 `28px` beranimasi pegas dan pita indeks bergeser (*conveyor tape*) 5 baris di bawah kubah `GlassLens`. Panel kanan (`BinarySearch.h`) menampilkan **zoom bertahap deterministik** (`1× → 5,2× → 21× → 67×`), busur lompatan `mid`, lensa WebGL2 `26px`, peleburan prisma kaca saat rentang menyempit, serta tombol **`Reset Zoom`** setelah pencarian selesai untuk meninjau ulang seluruh kurva lompatan dari skala `1×`.
- **Sorot Kode C++ Asli & Transport Kontrol**: Menyorot baris kode C++ aktif, status proses real-time (`Siap` / `Memindai` / `Mencari` / `Cocok`), tombol kendali langkah (`Space`, `←`, `→`, `R`, `G`), pilihan kecepatan (`0.5× / 1× / 2×`), dan *Call Stack* rekursif opsional.

### Tab 3 — `Grafik & Uji` (Benchmark Empiris & Ekspor PNG)
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshots/app_grafik_dark.png">
  <source media="(prefers-color-scheme: light)" srcset="screenshots/app_grafik_light.png">
  <img alt="Screenshot Tab Grafik & Uji — Grand Search Desk" src="screenshots/app_grafik_light.png" width="100%">
</picture>

- **Tiga Mode Pengujian Empiris**: Membandingkan performa pada skala **Soal 45 (`100–1.000`)**, **Skala Penuh (`100–119.390`)**, dan **Kustom (hingga 15 titik uji bebas sampai `500.000` baris)** di seluruh skenario *Best*, *Average*, dan *Worst Case*, lengkap dengan penggeser **`GlassSlideToConfirm`** untuk mengekspor grafik resolusi tinggi ke PNG.

### Tab 4 — `Keputusan & Kode` (Simulator Titik Impas $k^*$ & Mini ADR)
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshots/app_keputusan_dark.png">
  <source media="(prefers-color-scheme: light)" srcset="screenshots/app_keputusan_light.png">
  <img alt="Screenshot Tab Keputusan & Kode — Grand Search Desk" src="screenshots/app_keputusan_light.png" width="100%">
</picture>

- **Simulator *Break-Even Point* ($k^*$)**: Memungkinkan pengguna menggeser jumlah kueri pencarian $k$ dan ukuran $n$ (termasuk uji $n$ kustom) untuk melihat titik impas ketika total waktu `MergeSort + k × Binary` menyalip `k × Linear`, berdampingan langsung dengan penampil 4 berkas sumber inti C++ (`LinearSearch.h`, `BinarySearch.h`, `KontrakStrategi.h`, `UrutkanData.h`).

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/divider-light.svg">
  <img alt="" src="docs/readme/divider-light.svg" width="100%">
</picture>
</div>

## 7. Grafik Perbandingan Running Time

Seluruh pengukuran waktu diukur murni di sekitar pemanggilan `strategi->cari(...)` memakai `std::chrono::steady_clock` (C++), mengecualikan waktu pembacaan berkas CSV dan render UI.

### A. Skala Uji Soal 45 (`n = 100 – 1.000`)
![Grafik Running Time Skala Soal 45](screenshots/grafik_running_time_100_1000.png)

### B. Skala Uji Penuh Dataset (`n = 100 – 119.390`)
![Grafik Running Time Skala Penuh](screenshots/grafik_running_time_full_scale.png)

### C. Skala Uji Kustom hingga `n = 200.000` (Termasuk Data Diperluas)
![Grafik Running Time Skala Kustom](screenshots/grafik_running_time_kustom.png)

### D. Grafik Titik Impas *Break-Even Point* ($k^*$) — Skala Penuh & Kustom
| Skala Penuh (`n = 119.390`) | Skala Kustom (`n = 100 – 200.000`) |
| :---: | :---: |
| ![Grafik Break-Even ADR](screenshots/grafik_breakeven_adr.png) | ![Grafik Break-Even Kustom](screenshots/grafik_breakeven_kustom.png) |

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/divider-light.svg">
  <img alt="" src="docs/readme/divider-light.svg" width="100%">
</picture>
</div>

## 8. Tabel Pengukuran Empiris & Kelas Kompleksitas

Data di bawah ini merupakan hasil pengukuran langsung dari `build/hotel_engine.exe` (`g++ -std=c++17 -O2 -fno-optimize-sibling-calls`) terhadap `data/hotel_bookings.csv`.

### A. Hasil Pengukuran Skala Soal 45 (`n = 100 – 1.000`)

| `n` | Negara Unik | MergeSort Awal | Best Linear (Langkah / Waktu) | Best Binary (Langkah / Waktu) | Avg Linear (Langkah / Waktu) | Avg Binary (Langkah / Waktu) | Worst Linear (Langkah / Waktu) | Worst Binary (Langkah / Waktu) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `100` | 14 | 87.70 µs | 1 (`5.60 ns`) | 1 (`5.56 ns`) | 38.1 (`120.89 ns`) | 4.6 (`30.12 ns`) | 100 (`320.33 ns`) | 7 (`53.83 ns`) |
| `200` | 18 | 180.30 µs | 1 (`5.42 ns`) | 1 (`5.54 ns`) | 64.1 (`179.93 ns`) | 5.3 (`35.21 ns`) | 200 (`665.33 ns`) | 8 (`61.23 ns`) |
| `400` | 27 | 397.94 µs | 1 (`5.62 ns`) | 1 (`6.08 ns`) | 131.0 (`385.46 ns`) | 6.2 (`43.25 ns`) | 400 (`1.17 µs`) | 9 (`61.23 ns`) |
| `600` | 30 | 653.64 µs | 1 (`4.32 ns`) | 1 (`5.02 ns`) | 168.1 (`479.38 ns`) | 6.5 (`41.26 ns`) | 600 (`1.77 µs`) | 10 (`66.87 ns`) |
| `800` | 32 | 779.80 µs | 1 (`4.32 ns`) | 1 (`9.76 ns`) | 198.4 (`583.28 ns`) | 6.9 (`47.93 ns`) | 800 (`2.09 µs`) | 10 (`68.40 ns`) |
| `1.000` | 35 | 1.10 ms | 1 (`6.04 ns`) | 1 (`6.90 ns`) | 263.9 (`748.75 ns`) | 7.2 (`46.69 ns`) | 1.000 (`2.93 µs`) | 10 (`67.57 ns`) |

### B. Hasil Pengukuran Skala Penuh (`n = 100 – 119.390`) & Titik Impas $k^*$

| `n` | Negara Unik | MergeSort Awal | Best Linear | Best Binary | Avg Linear | Avg Binary | Worst Linear | Worst Binary | $k^*$ (Avg / Worst) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `100` | 14 | 87.70 µs | 1 (`4.78 ns`) | 1 (`5.56 ns`) | 38.1 (`118.66 ns`) | 4.6 (`29.73 ns`) | 100 (`320.33 ns`) | 7 (`57.37 ns`) | `986` / `334` |
| `500` | 29 | 449.68 µs | 1 (`4.90 ns`) | 1 (`5.72 ns`) | 156.2 (`469.09 ns`) | 6.3 (`40.42 ns`) | 500 (`1.45 µs`) | 9 (`61.37 ns`) | `1.049` / `323` |
| `1.000` | 35 | 1.10 ms | 1 (`4.90 ns`) | 1 (`5.02 ns`) | 263.9 (`760.46 ns`) | 7.2 (`57.60 ns`) | 1.000 (`2.93 µs`) | 10 (`68.73 ns`) | `1.566` / `385` |
| `5.000` | 57 | 5.59 ms | 1 (`5.42 ns`) | 1 (`5.54 ns`) | 1.064.7 (`3.06 µs`) | 9.1 (`61.72 ns`) | 5.000 (`14.40 µs`) | 13 (`93.47 ns`) | `1.864` / `391` |
| `20.000` | 97 | 27.25 ms | 1 (`4.32 ns`) | 1 (`5.02 ns`) | 5.476.6 (`18.14 µs`) | 10.3 (`71.69 ns`) | 20.000 (`67.30 µs`) | 15 (`112.33 ns`) | `1.508` / `406` |
| `50.000` | 135 | 84.75 ms | 1 (`4.80 ns`) | 1 (`5.50 ns`) | 13.101.2 (`60.22 µs`) | 11.0 (`78.89 ns`) | 50.000 (`292.73 µs`) | 16 (`117.25 ns`) | `1.409` / `290` |
| `119.390` | 178 | 208.98 ms | 1 (`4.76 ns`) | 1 (`5.66 ns`) | 30.055.9 (`235.28 µs`) | 11.7 (`89.99 ns`) | 119.390 (`1.13 ms`) | 17 (`147.88 ns`) | `889` / `184` |

### C. Hasil Pengukuran Uji Kustom & Skala Ekstrem (`n = 200.000 – 500.000`, Bootstrap Melingkar)

| `n` | Status Data | MergeSort Awal | Avg Linear (Langkah / Waktu) | Avg Binary (Langkah / Waktu) | Worst Linear (Langkah / Waktu) | Worst Binary (Langkah / Waktu) | Rasio Worst Case |
| ---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `200.000` | Diperluas | 417.45 ms | 30.055.9 (`221.55 µs`) | 11.9 (`91.18 ns`) | 200.000 (`1.76 ms`) | 18 (`138.38 ns`) | **12.733×** |
| `500.000` | Diperluas | 1.06 s | 30.055.9 (`201.94 µs`) | 11.8 (`85.54 ns`) | 500.000 (`6.38 ms`) | 19 (`155.12 ns`) | **41.140×** |

### D. Rangkuman Kelas Kompleksitas Teoritis

| Aspek Kompleksitas | Linear Search (Iteratif) | Binary Search (Rekursif) |
| :--- | :---: | :---: |
| **Prasyarat Struktur Data** | Data mentah / acak | Terurut menaik berdasarkan `country` (MergeSort $O(n \log n)$) |
| **Best Case (*Time*)** | $O(1)$ — `1` langkah jika target di indeks `0` (`PRT`) | $O(1)$ — `1` langkah jika target tepat di tengah `(n - 1) / 2` |
| **Average Case (*Time*)** | $O(n)$ — proporsional terhadap jarak kemunculan pertama | $O(\log n)$ — rata-rata $\approx \log_2 n - 1$ perbandingan |
| **Worst Case (*Time*)** | $O(n)$ — memeriksa seluruh $n$ elemen (`ZZZ`) | $O(\log n)$ — tepat $\lfloor \log_2 n \rfloor + 1$ langkah (`ZZZ`) |
| **Kompleksitas Ruang (*Space*)** | $O(1)$ — hanya variabel loop & penampung hasil | $O(\log n)$ — tinggi *call stack* rekursi (+ $O(n)$ buffer MergeSort) |

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/divider-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/divider-light.svg">
  <img alt="" src="docs/readme/divider-light.svg" width="100%">
</picture>
</div>

## 9. Analisis Perbandingan & Mini ADR

### A. Kesesuaian Hasil Empiris dengan Teori Asimtotik
1. **Validasi $O(1)$ (*Best Case*)**: Pada seluruh ukuran $n$ dari `100` sampai `500.000`, baik Linear maupun Binary Search selalu menyelesaikan pencarian terbaiknya dalam tepat **1 langkah perbandingan** dengan latensi konsisten di kisaran `4,3 – 9,8 ns`.
2. **Validasi $O(n)$ vs $O(\log n)$ pada *Worst Case***:
   - Pada Linear Search, jumlah langkah berbanding lurus 1:1 terhadap $n$ (`100` → `119.390` → `500.000` langkah). Lonjakan waktu terlihat sangat tajam ketika $n > 20.000$ (`67,30 µs` pada $20\text{k}$ melonjak ke `1,13 ms` pada $119.390$ dan `6,38 ms` pada $500\text{k}$) karena array `std::vector<Reservasi>` tidak lagi muat sepenuhnya di L1/L2 CPU cache dan mulai menanggung *cache miss* memori utama.
   - Sebaliknya, **Binary Search Rekursif** mempertahankan jumlah perbandingan persis di $\lfloor \log_2 n \rfloor + 1$: `7` langkah (`n=100`), `10` langkah (`n=1.000`), **`17` langkah (`n=119.390`)**, hingga hanya **`19` langkah pada setengah juta baris (`n=500.000`)** — menghasilkan kecepatan sekitar **7.673× lebih cepat** pada `119.390` baris (`147,88 ns` vs `1,13 ms`) dan **41.140× lebih cepat** pada `500.000` baris (`155,12 ns` vs `6,38 ms`).
3. **Fenomena *Plateau* Average Case di Uji Bootstrap ($n > 119.390$)**: Karena baris melampaui `119.390` dihasilkan dari pengulangan melingkar dataset asli, setiap dari `178` kode negara unik sudah muncul paling lambat sebelum indeks `119.390`. Itulah sebabnya rata-rata langkah pencarian (*Average Case*) Linear berhenti di `30.055,9`, sedangkan pencarian kode tak terdaftar (*Worst Case* `ZZZ`) terus tumbuh linier menjadi `200.000` dan `500.000` langkah.

### B. Pemodelan Titik Impas (*Break-Even Point* $k^*$) & Mini ADR
Secara praktis, Binary Search baru bisa dipakai setelah membayar biaya pengurutan awal Merge Sort sebesar $T_{\text{sort}}$ ($208{,}98\text{ ms}$ untuk `119.390` baris). Jika sistem melayani $k$ kali pencarian, total biaya masing-masing strategi adalah:

$$T_{\text{total, linear}}(k) = k \cdot T_{\text{linear}}$$

$$T_{\text{total, binary}}(k) = T_{\text{sort}} + k \cdot T_{\text{binary}}$$

Titik impas $k^*$ tercapai ketika total waktu keduanya seimbang:

$$k^* = \frac{T_{\text{sort}}}{T_{\text{linear}} - T_{\text{binary}}}$$

Berdasarkan pengukuran pada $n = 119.390$:
- Pada **skenario rata-rata (*Average Case*)**, $k^* \approx \frac{208.983.400}{235.280 - 89{,}99} \approx \mathbf{889\text{ kueri}}$.
- Pada **skenario terburuk (*Worst Case*)**, $k^* \approx \frac{208.983.400}{1.134.700 - 147{,}88} \approx \mathbf{184\text{ kueri}}$.

**Keputusan Rekayasa (*Architecture Decision Record*)**:
1. **Pilih Linear Search (`LinearSearch`)** bila daftar reservasi hanya dicari sedikit kali sebelum berubah (*write-heavy*, $k < k^*$), atau berukuran kecil ($n \le 1.000$) ketika `MergeSort` tidak sempat teramortisasi.
2. **Pilih Binary Search + MergeSort (`BinarySearch` + `UrutkanData`)** bila dataset bersifat historis / *read-heavy* (disortir satu kali saat layanan dimulai, lalu melayani ribuan permintaan filter atau pencarian berulang sepanjang hari dengan waktu respons konstan sub-mikrodetik).

---

## 10. Referensi

1. **Antonio, N., de Almeida, A., & Nunes, L.** (2019). *Hotel booking demand datasets*. Data in Brief, 22, 41–49. Kaggle: `jessemostipak/hotel-booking-demand`.
2. **Cormen, T. H., Leiserson, C. E., Rivest, R. L., & Stein, C.** (2022). *Introduction to Algorithms* (4th ed.). MIT Press.
3. **Gamma, E., Helm, R., Johnson, R., & Vlissides, J.** (1994). *Design Patterns: Elements of Reusable Object-Oriented Software* (Strategy Pattern). Addison-Wesley.
4. **Emscripten & WebAssembly** — *Compiling C/C++ Strategy Pattern to Browser WebAssembly with Embind*: https://emscripten.org/
5. **Official Liquid Glass UI & Vercel UI SDK** — *WebGL2 Interactive Glass Components for React & Tailwind CSS*: https://liquidglass.onemorethink.dev/ · https://ui-sdk.dev/
