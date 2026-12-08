# Career Deck v1.8.0 — Panduan Pemasangan & Pengelolaan

> **Salinan untuk paket source code.** File Apps Script ada di folder `app/` (di panduan ini disebut `2_apps-script/`); file GitHub Pages = `app/index.html`; demo = `dist/demo/CareerDeck_demo.html`. Database (`CAREERDECK_DB.xlsx`) dan `PembaruanData.gs` tidak disertakan karena berisi data siswa. NIS/NISN siswa di bagian 11 juga dihapus dari salinan ini.

Web app persiapan PTN · Politeknik · PTS · Sekolah Kedinasan untuk SMA IT Al-Ittihad Pekanbaru.
Database: Google Sheets · Server: Google Apps Script · Tampilan: satu file `index.html`.

Waktu pemasangan: sekitar 30–40 menit. Tidak perlu server, domain, maupun biaya.

**Baru di v1.8.0 (8 Desember 2026) — siap login ratusan siswa serentak**
- **Login tidak lagi membuka spreadsheet.** Tanda masuk ditandatangani server, jadi ratusan login tidak menulis apa pun ke Google Sheet. Sheet `SESSIONS` kini hanya mencatat logout dan ganti password.
- **Salinan halaman siswa.** Halaman yang sudah jadi disimpan per siswa dan gugur otomatis begitu datanya berubah.
- **Cache dirapikan** agar tetap di bawah batas Google 1.000 item (versi lama melewatinya pada 450 siswa, sehingga semua halaman melambat).
- **Antre otomatis.** Google hanya menjalankan 30 proses serentak per akun; kelebihannya ditolak. Aplikasi kini mencoba lagi sendiri sampai mendapat giliran.
- **Admin › Alat & diagnostik › Login serentak:** tombol *Siapkan* dan *Uji beban* (mengukur login tiruan serentak ke server sungguhan).

#### Hari login serentak
1. ±30 menit sebelumnya: Admin › Alat & diagnostik › **Siapkan login serentak** (berlaku 6 jam; otomatis juga setiap pagi sekitar pukul 5).
2. Tekan **Uji beban** dengan jumlah 400, dibuka dari alamat GitHub Pages. Target: *Lulus*. Jangan menguji saat siswa sedang memakai aplikasi.
3. Bila belum lulus, tambah server (di bawah), atau jalankan login per kelas dengan jeda 10 detik.

#### Menambah server (akun Google kedua/ketiga)
Batas 30 proses berlaku per akun Google. Dua akun memberi 60 proses, tiga akun 90.
1. Bagikan spreadsheet database ke akun Google kedua sebagai **Editor**.
2. Masuk dengan akun kedua, buka spreadsheet itu › **Ekstensi › Apps Script** (proyek yang sama; jangan disalin).
3. **Terapkan › Deployment baru › Aplikasi web**, *Jalankan sebagai*: **Saya**, *Akses*: **Siapa saja** › Terapkan, beri izin.
4. Salin alamat `/exec`-nya ke `server.js` di GitHub: `window.CAREERDECK_API_TAMBAHAN = ['alamat-exec-akun-kedua'];`
5. Ulangi **Uji beban**. Setiap memperbarui kode, kedua deployment harus dibuatkan *Versi baru*.

**Baru di v1.7.0 (8 Desember 2026) — login cepat, PTLN Deck permanen, akses seperti PTLN Deck**
- **Login tidak lagi antre.** Dulu setiap login menunggu giliran kunci server, sehingga saat satu kelas masuk bersamaan sebagian siswa ditolak (*Server sedang sibuk*). Kini login biasa tidak memakai kunci, dan bila server penuh atau jaringan putus sesaat, aplikasi mencoba lagi sendiri.
- **Lebih cepat:** halaman depan langsung tampil tanpa menunggu server; beranda siswa ikut dikirim bersama jawaban login; pembukaan berikutnya memakai salinan di perangkat siswa lalu diperbarui (salinan dihapus saat Keluar).
- **Siswa bisa masuk dengan NISN atau NIS.** Tanggal lahir yang diketik `17/5/2008` di sheet SISWA juga dikenali saat mendaftar.
- **PTLN Deck permanen** (https://iqbalramadoni02.github.io/PTLN-DECK-V5/): di halaman depan, halaman Masuk, menu samping, menu akun, dan menu Lainnya. Tautan ini tidak bisa terhapus dari pengaturan.
- **GitHub Pages seperti PTLN Deck:** unggah `index.html`, `server.js` (alamat server), dan `gerbang.json` (gambar halaman depan).

**Baru di v1.6.3 (8 Desember 2026) — perbaikan galat**
- **Halaman siswa tidak lagi gagal dimuat karena jadwal.** Dulu satu jadwal di `KALENDER_SELEKSI` dengan tanggal mulai kosong atau salah format menggagalkan beranda, target, simulasi, dan laporan semua siswa yang jalurnya memakai jadwal itu. Kini tanggal seperti `8/12/2026` atau `8 Desember 2026` dikenali, dan tanggal yang kosong mengikuti pasangannya.
- **Isian profil yang tidak lazim** (mis. `kesanggupan_biaya` berupa angka) tidak lagi menggagalkan prediksi, halaman Beasiswa, dan Simulasi.
- **Karakter tersembunyi di `Code.gs` dan `index.html` dihapus**; karakter itu bisa rusak saat file disalin-tempel.
- **Penyebab gagal terhubung kini disebut jelas** di GitHub Pages: internet putus dibedakan dari deployment yang tidak berakses *Siapa saja*.

**Baru di v1.6.2 (30 November 2026) — halaman Masuk & Pendaftaran selaras dengan gerbang, tanpa latar polos**
- **Halaman Masuk dan semua halaman Pendaftaran** (siswa, orang tua, guru & staf, juga halaman pengaturan alamat server) kini berada di dalam pemandangan gerbang yang sama dengan halaman depan. Di laptop/komputer (≥ 1100 px) latarnya adalah **desain gerbang sekolah** utuh selebar layar: logo SMAIT Al-Ittihad | Career Deck, slogan, kartu kampus, dan siswa tetap terlihat, sedangkan kartu formulir (tab **Kotak Masuk / Pendaftaran**) berdiri tepat di tengah gerbang menggantikan panel kaca pada gambar. Sisa layar di bawah gambar diisi pita hijau tua bermotif bintang segi delapan dengan daun di sudut — tidak ada latar polos.
- Tulisan "Temukan / Rencanakan / Capai" pada pita bawah gambar **dihapus rapi khusus di halaman ini** (tambalan kecil yang ikut tersimpan di `Aset.gs`), supaya tidak tampak terpotong oleh kartu formulir. Halaman depan tetap menampilkan gambar apa adanya.
- Di HP dan tablet, latarnya ilustrasi gerbang Career Deck: lengkung hijau bergaris emas dengan topi wisuda membingkai kartu, langit, kota, gedung sekolah, dan siswa. Kartu dan tab memakai kaca buram; latar tetap diam saat formulir digulir. Tema gelap ikut berubah menjadi suasana malam.
- Gambar gerbang yang sudah tersimpan di browser dipakai ulang, jadi berpindah dari halaman depan ke halaman Masuk tidak mengunduh apa pun lagi.
- Diuji: 7 pemeriksaan baru di uji file produksi (gambar utuh, tambalan tepat di posisinya, kartu di tengah gerbang, pita bermotif, HP memakai ilustrasi), pemeriksaan baru di uji tampilan (latar pemandangan, bingkai gerbang, kaca buram, bilah demo tetap terlihat), dan seluruh uji sebelumnya.

**Baru di v1.6.1 (27 November 2026, sore) — halaman depan desktop persis desain sekolah + logo PTN favorit**
- **Halaman depan di laptop/komputer (lebar layar ≥ 1100 px) kini persis gambar desain gerbang sekolah**: gambar ditampilkan utuh selebar layar dengan perbandingan aslinya (1744 × 901), tanpa dipotong atau diubah bentuknya. Tombol **Kotak Masuk** dan **Pendaftaran** adalah tombol sungguhan yang diletakkan tepat di atas tombol pada gambar (bergaris emas saat disorot), dan pilihan itu tetap tercatat di statistik gerbang. Pembaca layar membaca judul "Masuk ke Career Deck" dan keterangan gambar. Siswa yang sudah masuk melihat bilah kecil di atas gambar: *Lanjut ke Beranda · Keluar*.
- Gambar desain disimpan di file baru **`Aset.gs`** dan **hanya dikirim ke layar lebar**, lalu disimpan di browser (kunjungan berikutnya tidak mengunduh lagi). HP tidak ikut mengunduhnya, jadi aplikasi di HP tetap ringan dan memakai tampilan v1.6.0. Bila `Aset.gs` belum dipasang, halaman depan desktop otomatis memakai ilustrasi v1.6.0, dan *Admin › Pemeriksaan* menampilkan peringatan **Gambar halaman depan desktop (Aset.gs) terpasang**.
- **Deretan logo "Perguruan tinggi negeri favorit"** di bawah gerbang (desktop & HP): UI, ITB, UGM, IPB, UNAIR, UNPAD, UNDIP, UB, UNY, UPI, UNJ, UNESA, UM, UNP, UIN Jakarta. Setiap logo membuka situs resmi kampusnya. Logo dipotong dari kolase logo yang dikirim sekolah (resolusinya kecil, jadi agak lembut bila diperbesar); kartu kampus di HP ikut memakai logo bila kampusnya ada di daftar ini.
- Logo kampus dan gambar desain hanya ada di file aplikasi sekolah (`index.html`, `Aset.gs`), tidak di demo.
- Diuji: 25 pemeriksaan baru untuk file produksi dengan server tiruan (gambar utuh di 1100–1920 px, tombol tepat di atas gambar dengan selisih < 2 px, klik menuju halaman masuk/daftar, gambar dari simpanan browser saat dimuat ulang, HP tidak mengunduh gambar, cadangan ilustrasi bila `Aset.gs` belum ada), ditambah semua uji sebelumnya.

**Baru di v1.6.0 (27 November 2026) — tampilan baru tahap 1: logo, layar pembuka, halaman depan bergerbang, dasbor siswa & statistik BK**
- **Identitas baru Career Deck:** tanda bintang segi delapan berbingkai emas dengan buku terbuka, tunas, dan bintang capaian; palet hijau hutan `#064E3B`, zamrud `#0F8B5F`, mint `#DDF5E8`, langit `#EAF5FF`, emas `#F2C14E`, latar `#F8FAF7`; slogan *Explore. Plan. Achieve.*, *Your Future Starts Here*, *Dream Big, Reach Higher*, *Together Towards a Greater Tomorrow*. Ikon tab browser ikut berganti. Semua gambar dibuat ulang sebagai ilustrasi vektor asli (tidak memakai logo kampus mana pun; kampus ditulis dengan nama).
- **Layar pembuka:** muncul seketika saat aplikasi dibuka (logo, SMAIT Al-Ittihad, Career Deck, slogan, garis muat). Pertama kali per sesi browser tampil ±1,3 detik; saat dimuat ulang langsung hilang begitu halaman siap.
- **Halaman depan bergerbang:** gerbang lengkung bercahaya dengan topi wisuda, kartu kaca **"Masuk ke Career Deck"** berisi tombol **Kotak Masuk** dan **Pendaftaran**, siswa berjalan menuju gerbang, kota & gedung kampus, serta pita *Temukan Pilihan Kariermu · Rencanakan Langkah Terbaik · Capai Masa Depan Gemilang*. Kartu kaca di kiri-kanan memuat **16 kampus yang paling banyak dituju siswa** (hanya singkatan & nama; kampus yang dituju kurang dari 2 siswa tidak ditampilkan; bila belum cukup, dilengkapi kampus yang dikenal dari `MASTER_PT`). Pengumuman, seleksi terdekat, tiga pintu layanan (PTN & Kedinasan, PTLN, Ruang Tumbuh), kalender, dan kontak bantuan tetap ada di bawahnya. Tombol di gerbang ikut dicatat pada statistik *Pilihan di halaman gerbang*.
- **Jadwal perkiraan diberi label "Menunggu Pengumuman Resmi".** Jadwal berstatus `estimasi` di `KALENDER_SELEKSI` tidak lagi ditampilkan dengan tanggal persis: yang tampil bulan perkiraannya (mis. *Jan–Feb 2027*). Hitung mundur *Seleksi terdekat* mengutamakan jadwal resmi; jadwal perkiraan tidak diberi hitungan hari. Tidak ada tanggal yang dikarang aplikasi — semua berasal dari kalender yang diisi guru BK.
- **Masuk & pendaftaran dengan tab "Kotak Masuk" / "Pendaftaran"** (pendaftaran: Siswa · Orang tua · Guru & staf). Cara masuk tidak berubah: siswa memakai NISN, pendaftaran siswa tetap dengan NISN + tanggal lahir, akun lama tetap berlaku. Di desktop ada panel ilustrasi *Your Future Starts Here*.
- **Menu samping hijau penuh** dengan logo *SMAIT Al-Ittihad — Career Deck —*, lencana Verifikasi/Konseling, kelompok Akun; tombol versi, Tarik data, notifikasi, dan akun mengambang di kanan atas. Di HP tetap bilah atas + tab bawah.
- **Spanduk berilustrasi** (gedung bertuliskan SMAIT AL-ITTIHAD, kota, pepohonan) di beranda semua peran dan Statistik, berisi chip, judul, waktu hitung, dan tombolnya.
- **Statistik BK** seperti contoh: 4 kartu angka berikon (Siswa, Punya akun, Sudah punya target, Target utama Aman/Kompetitif), Label peluang, Kuadran, ditambah **grafik baru dari data asli**: *Program studi paling banyak dituju*, *Jalur seleksi yang direncanakan*, dan *Siswa yang sudah punya target per kelas* (persen). Arahkan kursor ke batang untuk melihat angkanya. Saring angkatan tetap ada.
- **Beranda siswa — Ringkasan persiapan:** enam kartu yang bisa diklik: **Target kampus**, **Prodi impian** (dengan skor kesiapan), **Jalur diminati** (dibandingkan jalur terbaik menurut data), **Progress persiapan** (dokumen wajib checklist yang selesai), **Deadline seleksi** (jadwal sesuai jalur target utama; perkiraan → *Menunggu Pengumuman Resmi*), **Kelengkapan profil**, ditambah **Aktivitas berikutnya** (tugas bertenggat terdekat). Kartu target, peluang, tugas, akademik, UTBK, jadwal, dan catatan guru BK tetap ada di bawahnya. Orang tua melihat ringkasan yang sama untuk anaknya.
- **Tema gelap ikut dirancang:** ilustrasi berubah menjadi suasana malam dengan jendela menyala keemasan.
- **Tidak ada perubahan database:** tidak ada sheet atau kolom baru, tidak ada data yang diubah. Semua angka di tampilan berasal dari data yang sudah ada.
- Diuji ulang sebelum dikirim: seluruh uji otomatis lama (server & tampilan) ditambah 72 pemeriksaan tampilan baru (layar pembuka, gerbang, tab masuk/daftar, menu samping, statistik yang angkanya dicocokkan dengan server, ringkasan siswa & orang tua, HP/tablet/desktop, tema gelap).

**Baru di v1.5.1 (12 Oktober 2026, malam) — narasi rekomendasi guru BK & tabel input psikotes, semuanya masuk SAPP**
- **Rekomendasi guru BK berupa narasi paragraf tentang perkembangan ananda**, diisi manual oleh guru BK (maks. 3.000 karakter, paragraf dipisah satu baris kosong). Tiga cara mengisi:
  - **Psikotes & narasi › Narasi rekomendasi** (menu baru guru BK & admin): satu halaman per kelas, setiap siswa punya kotak narasi lengkap dengan **ringkasan datanya sebagai bahan menulis** (rata rapor, peringkat angkatan, skor TO, target utama, peminatan, jurusan rekomendasi). Tombol **Simpan** per siswa atau **Simpan semua perubahan**;
  - kartu **Rekomendasi guru BK** di tab Target siswa (tombol **Ubah**);
  - **Impor data › Rekomendasi BK** dengan kolom **Narasi** (sel berbaris banyak dari Excel/Google Sheets tetap utuh).
  Narasi tercetak di laporan SAPP bagian **REKOMENDASI › A. Rekomendasi Guru BK — Perkembangan Ananda** (rata kiri-kanan, diikuti nama guru BK dan tanggal), dan tampil untuk siswa, orang tua, serta wali kelas di halaman Target. Narasi pertama untuk seorang siswa dikabarkan ke siswa & orang tuanya.
- **Tabel input psikotes menyeluruh** — **Psikotes & narasi › Tabel psikotes**: seluruh siswa satu kelas dalam satu tabel seperti spreadsheet, 37 kolom: skor & kategori IQ, 21 aspek psikogram (kemampuan berpikir, kepribadian, sikap kerja; skala 1–6), minat RIASEC (6 skor + kode), bakat (verbal, numerik, logika, spasial), MBTI, peminatan, dan program studi yang direkomendasikan psikotes. Ketik langsung, **Enter** pindah ke siswa berikutnya, **tempel blok dari Excel** (Ctrl+V) sekaligus, saring per kelompok kolom, sel yang salah ditandai merah, lalu **Simpan perubahan**. Kode RIASEC dihitung otomatis bila dikosongkan; keselarasan minat siswa dihitung ulang.
- **Semua masuk SAPP:** bagian PSIKOMETRI kini memuat grafik (seperti format sekolah) **ditambah kotak "Rincian Hasil Psikotes"** — tabel skor 21 aspek, minat RIASEC, bakat, dan MBTI. Skor IQ angka tetap tidak pernah dicetak (hanya kategori). Bagian REKOMENDASI berurutan: A. narasi guru BK → B. rekomendasi jurusan dari guru BK → C. prediksi peluang pilihan murid (dengan rincian per jalur) → D. rencana tindak lanjut → tanda tangan. Berlaku untuk cetak/PDF maupun file Word.
- Halaman yang isiannya belum disimpan (tabel psikotes, narasi) menanyakan dulu sebelum ditinggalkan, sehingga ketikan tidak hilang tanpa sengaja.
- Setup menambah kolom `narasi` di sheet `REKOMENDASI_BK`. Tidak ada data yang diubah.
- Diuji ulang sebelum dikirim: 1.500+ pemeriksaan otomatis, termasuk tabel psikotes (ketik, Enter, tempel blok dari spreadsheet, sel salah ditolak, simpan, penjaga perubahan belum disimpan) dan narasi (per siswa, simpan semua, kartu rekomendasi, impor dengan sel berbaris banyak) yang hasilnya dicek langsung di laporan SAPP di layar dan di file Word yang diunduh; skor IQ angka dipastikan tidak pernah ikut laporan. Pada salinan database sekolah, 133 akun aktif membuka **1.513 halaman** (termasuk halaman Psikotes & narasi guru BK/admin) tanpa galat.

**Baru di v1.5.0 (12 Oktober 2026) — laporan SAPP format sekolah + unduh Word, nilai per mapel & psikogram, server lebih cepat, rekomendasi jurusan dari guru BK**
- **Server jauh lebih cepat.** Isi sheet yang sering dibaca kini disimpan sementara di *cache* Apps Script yang dipakai bersama oleh semua pengguna (paling lama 10 menit). Cache itu otomatis diperbarui setiap kali data berubah: lewat aplikasi, lewat ketikan langsung di spreadsheet, maupun lewat tombol **Tarik data**. Perkiraan waktu proses server dengan data 333 siswa (belum termasuk jaringan ±0,5–1,5 detik):

  | Halaman | v1.4.2 | v1.5.0 |
  |---|---|---|
  | Beranda siswa (dibuka lagi) | ±2,5 dtk | ±0,6 dtk |
  | Rekomendasi & Simulasi siswa | ±2 dtk | ±0,6 dtk |
  | Detail siswa (guru) | ±3,9 dtk | ±0,7 dtk |
  | Antrean verifikasi | ±2,1 dtk | ±0,4 dtk |
  | Daftar siswa | ±0,9 dtk | ±0,3 dtk |
  | Beranda admin | ±2,7 dtk | ±1,0 dtk |

  Pembukaan pertama sesudah data berubah tetap membaca sheet (±2–3 detik); pembukaan berikutnya, oleh siapa pun, memakai cache.
- **Menyimpan data tetap cepat walaupun catatan terus bertambah.** Menambah baris baru (audit log, sesi masuk, notifikasi, hasil TO, catatan galat) kini hanya membaca baris judul sheet, bukan seluruh isinya. Contoh perkiraan dengan audit log 30.000 baris: simpan profil ±3,0 → ±1,6 detik, simpan psikometri ±3,4 → ±1,9 detik, membuka daftar Laporan SAPP kelas ±2,3 → ±0,9 detik. Laporan SAPP disusun ±0,8 detik per 6 siswa di server; file Word dibuat di browser.
- **Tidak ada lagi "Memuat…" tanpa akhir.** Setiap permintaan ke server punya batas waktu (umumnya 60 detik; impor, hitung ulang, dan pemeriksaan lengkap sampai ±6 menit). Setelah 8 detik tampil keterangan *Masih memuat…*, setelah 25 detik muncul tombol **Muat ulang halaman**, dan halaman yang hanya membaca data dicoba ulang otomatis sekali bila koneksi terputus sesaat. Bila skrip tampilan sama sekali gagal berjalan, setelah 20 detik muncul langkah perbaikan (muat ulang, jendela Samaran, browser terbaru). Pesan gangguan koneksi di URL Apps Script juga menyarankan jendela **Samaran/Incognito** bila browser masuk ke beberapa akun Google sekaligus (penyebab umum halaman Apps Script macet).
- **Laporan SAPP mengikuti format *Student Academic Progress Portfolio* sekolah — bisa dicetak dan diunduh sebagai file Word** (bagian 7, *Laporan SAPP*). Ini produk akhir Career Deck untuk setiap siswa:
  - **isi per siswa, urutannya sama dengan SAPP sekolah:** kop yayasan & sekolah (dengan logo yayasan dan JSIT) → identitas (nama, NIS, NISN, kelas, semester, tahun ajaran) → tabel **KELAS | ANGKATAN** per semester (jumlah nilai, rata-rata, peringkat kelas *x dari y*, rata-rata & peringkat angkatan, batas eligible) dengan 6 catatan aturan peringkat → **GRAFIK PERKEMBANGAN** (trend posisi peringkat kelas/angkatan terhadap batas eligible; nilai rata-rata mapel inti) → **HASIL TRY OUT UTBK** (tabel per subtes TO ke-1 dst. dan skor rata-rata, grafik progres skor, grafik penguasaan aspek TO terakhir, program studi pilihan murid; tabel SKD/TKA bila ada) → **IELTS SIMULATION TEST** (tabel, grafik progres overall, grafik skill) → **PSIKOMETRI** (kategori IQ tanpa angka, grafik kemampuan berpikir, kepribadian, sikap kerja; rekomendasi psikometri) → **REKOMENDASI** (rekomendasi jurusan guru BK beserta prediksi peluangnya, prediksi peluang setiap pilihan murid dengan rincian per jalur seleksi, peluang gabungan, rencana tindak lanjut) → tanda tangan **Mengetahui, Kepala sekolah** dan **Dibuat oleh** (wali kelas). Kaki halaman memuat stempel `CAREER DECK // SAPP v1.5.0 // ID: [NIS] // AUTH: [tanggal / jam]` dan nomor halaman;
  - **semua angka dihitung aplikasi** dari data yang tersimpan, dengan aturan yang sama dengan catatan SAPP: peringkat kelas dari jumlah nilai (seri → PAI lalu Al-Qur'an), rata-rata & peringkat angkatan kumulatif tanpa Budaya Melayu dan Al-Qur'an (seri → Matematika, B. Indonesia, B. Inggris), batas eligible 40% jumlah angkatan; nilai mapel inti = rata-rata leger semua semester;
  - **Unduh Word (.docx)** per siswa (`SAPP_XII.1_NAMA_SISWA.docx`), **sekelas dalam satu file** (`SAPP_XII.1_14_siswa.docx`; setiap siswa mulai di halaman baru dengan nomor halaman sendiri), atau **siswa terpilih**. File disusun di browser dari laporan yang sudah tampil (tidak menambah beban server), lolos validasi format Office, dan bisa diedit di Microsoft Word, Google Docs, atau WPS;
  - **cetak / simpan PDF** tetap tersedia: setiap siswa mulai di lembar baru, pilihan kertas **A4, F4/Folio, Letter**, dan **cetak bolak-balik**; cetak sekelas, terpilih, atau satu siswa; siswa dan orang tua bisa mencetak/mengunduh laporannya sendiri dari menu **Laporan**.
- **Nilai per mata pelajaran (leger rapor)** — *Impor data › Nilai per mapel* (wali kelas untuk kelasnya, guru BK, admin): tempel leger satu semester dari Excel/Google Sheets; judul kolom seperti di leger sekolah (*PAI, Al-Qur'an, B. Indonesia, Matematika, B. Ing TL, …*) dikenali otomatis, kolom Jumlah/Rata-rata/Rank diabaikan karena dihitung aplikasi. Nilai tampil di halaman **Akademik** (tabel per mapel per semester) dan menjadi grafik **nilai rata-rata mapel inti** di laporan SAPP.
- **Hitung ringkasan rapor dari leger** (guru BK & admin): dari nilai per mapel seangkatan, aplikasi menghitung jumlah nilai, rata-rata, peringkat kelas, rata-rata angkatan kumulatif, peringkat angkatan, dan batas eligible, lalu membandingkannya dengan rapor final yang tersimpan. Hasilnya masuk sebagai **draf** dan baru dipakai setelah difinalkan per kelas.
- **Psikogram 21 aspek (skala 1–6)** untuk tiga grafik psikometri SAPP: diisi per siswa di formulir psikometri guru BK, atau **ditempel dari rekap psikotes** di *Impor data › Psikogram* (bersama kategori IQ, peminatan, dan rekomendasi jurusan psikotes).
- **Rekomendasi jurusan dari guru BK** (bagian 7, *Rekomendasi jurusan dari guru BK*): hasil rekap konseling BK diunggah manual — **ditempel sekaligus dari Excel/Google Sheets** di *Impor data › Rekomendasi BK* (siswa dicocokkan lewat NISN, NIS, atau nama + kelas, termasuk salah ketik ringan) atau **diisi per siswa** di halaman Target siswa. Maksimal 3 jurusan per siswa, masing-masing boleh dengan kampus. Bila jurusan + kampus cocok dengan katalog, peluangnya dihitung seperti target siswa dan ditandai **sejalan** bila sama dengan target siswa. Rekomendasi tampil untuk siswa, orang tua, wali kelas, dan pimpinan, serta tercetak di laporan SAPP.
- Pengaturan baru untuk kop dan tanda tangan laporan: `nama_yayasan`, `nama_sekolah_kop`, `alamat_sekolah`, `kepala_sekolah`, `kota_laporan` (*Admin › Pengaturan › Laporan SAPP*). Sheet baru `REKOMENDASI_BK` dan `NILAI_MAPEL` serta 21 kolom psikogram di `PSIKOMETRI` dibuat otomatis oleh menu Setup.
- Data tidak pernah tertimpa ke baris yang salah walaupun cache belum diperbarui: sebelum menulis, setiap baris dicek ulang langsung di sheet. Bila baris sempat bergeser (misalnya ada baris yang disisipkan/dihapus manual), aplikasi meminta mengulang sekali dan percobaan berikutnya langsung memakai data terbaru.
- Diuji ulang sebelum dikirim: 1.400+ pemeriksaan otomatis server dan tampilan, termasuk **file Word yang benar-benar diunduh lalu dibuka dan diperiksa** (lolos validasi format Office; tabel rapor, try out, dan IELTS di file sama persis dengan laporan di layar; 9 grafik per siswa; kop dengan logo; satu file sekelas 14 siswa masing-masing mulai di halaman baru), **perhitungan ulang ringkasan rapor dari leger yang hasilnya sama dengan rapor final** untuk seluruh angkatan demo, cetak PDF sungguhan (A4, F4, bolak-balik, satu siswa), dan, pada salinan database sekolah, **133 akun aktif** yang masuk dan membuka semua halamannya — **1.503 halaman**, termasuk laporan SAPP masing-masing — tanpa galat. *Admin › Pemeriksaan* (uji akses) kini juga membuka laporan SAPP setiap akun.

**Baru di v1.4.2 (1 Oktober 2026) — perbaikan reset password, pemeriksaan kesalahan otomatis, akses semua akun**
- **Reset password tidak pernah lagi mengenai akun lain.** Penyebab masalah sebelumnya: beberapa baris akun di sheet `USERS` memakai ID yang sama (misalnya akun admin yang disalin manual memakai ID akun guru BK), dan aplikasi lama memakai "baris pertama" dengan ID itu, sehingga reset akun guru BK justru mengganti password admin. Sekarang:
  - ID akun ganda **dirapikan otomatis** (akun yang tercatat paling awal mempertahankan ID-nya, akun lain diberi ID baru beserta data miliknya), dan setiap operasi akun (masuk, reset, ubah status, ubah akun staf) memakai baris yang tepat: ID **dan** username.
  - Tombol **Reset** menampilkan akun yang benar-benar direset menurut server (nama, peran, username). Password akun sendiri tidak bisa direset dari daftar pengguna.
  - Sesi masuk terikat pada akun (ID + username) dan berakhir saat password direset, akun dinonaktifkan, atau ID-nya dirapikan.
  - Akun yang password-nya direset guru/admin, dan akun staf baru yang dibuat admin, **wajib membuat password baru** saat pertama masuk; menu lain terbuka setelah itu.
  - Menonaktifkan akun atau mengganti perannya langsung mengakhiri sesinya, dan sesi lama tidak hidup lagi walaupun akun diaktifkan kembali.
- **Pemeriksaan sistem (Admin › Pemeriksaan)** untuk admin dan guru BK — aplikasi memeriksa dirinya sendiri dan menjelaskan setiap kesalahan beserta langkah perbaikannya (bagian 9):
  - 45 pemeriksaan dalam 7 kelompok (46 pada *Periksa lengkap*): instalasi & jadwal, akun & akses masuk, data siswa, catatan siswa, master & pengaturan, galat yang tercatat, dan **uji akses akun**;
  - **uji akses**: setiap akun aktif "membuka" semua halaman di menunya — tanpa mengubah data — lalu dipastikan tidak ada galat dan setiap akun hanya menerima datanya sendiri; *Periksa lengkap* juga membuka data setiap siswa (termasuk yang belum punya akun);
  - tombol **perbaikan otomatis** yang aman (rapikan ID akun, tautkan ulang akun siswa, beri ID baru pada catatan ganda, hitung ulang, lengkapi struktur, pasang jadwal, buat cadangan);
  - **galat tercatat otomatis** (sheet `LOG_GALAT`): galat di server dan di perangkat pengguna dikumpulkan, dikelompokkan, dan diberi kemungkinan penyebabnya;
  - **pemberitahuan**: setiap pagi pemeriksaan berjalan sendiri; masalah baru dikirim sebagai notifikasi ke admin (masalah serius juga ke guru BK) dan tampil sebagai banner di beranda.
- **Akses lebih mudah dan tidak ada yang terkunci tanpa sebab:** siswa yang tautan akunnya basi kini bisa mendaftar; target dengan prodi yang sudah dihapus dari katalog tidak lagi membuat halaman Target/Simulasi galat (ada tombol *Pilih prodi lain* dan *Hapus target*); orang tua dengan beberapa anak dibawa ke halaman anak yang benar dari notifikasi (termasuk jawaban konseling); saat memilih prodi target, slot kosong dipilih otomatis, slot yang akan tertimpa disebutkan, dan rencana jalur yang tersimpan tidak hilang; data akun diperbarui otomatis saat aplikasi dibuka; daftar pengguna tampil sebagai kartu di HP; dialog tertutup saat menekan tombol Kembali; saring angkatan di Statistik mengikuti kenaikan kelas.
- Sebelum dikirim, seluruh perubahan ditinjau ulang secara independen (server dan tampilan); 12 temuan dari tinjauan itu sudah diperbaiki dan diuji ulang.
- Diuji pada salinan database sekolah: **133 akun aktif** masuk dan membuka semua halamannya (1.370 halaman) tanpa galat, **206 siswa** yang belum punya akun bisa mendaftar sendiri, dan data **333 siswa** bisa dibuka.

**Baru di v1.4.1 (pembaruan data 29 September 2026)**
- **Data baru dari BK masuk ke aplikasi** lewat file `PembaruanData.gs` dan menu spreadsheet **Career Deck › 5. Terapkan pembaruan data** (langkah di bagian 8):
  - **9 perguruan tinggi dan 74 program studi baru** dari *DATABASE UNIVERSITAS INDONESIA LENGKAP 2* (UPN "Veteran" Jawa Timur, UNP, USK, Universitas Jember, UIN Sunan Kalijaga, UIN Sunan Gunung Djati, ITERA, UKI, Universitas Muhammadiyah Aceh, serta prodi Bisnis Digital dan prodi vokasi D3/D4 di kampus yang sudah ada). Total 110 kampus, 898 prodi.
  - **Kelas peminatan (paket) dan 4 mapel paketnya** untuk 110 siswa kelas XII: Kesehatan (Biologi, Kimia, Sosiologi, Bahasa Inggris Tingkat Lanjut) 40 siswa, Teknik (Matematika Tingkat Lanjut, Kimia, Fisika, Informatika) 35 siswa, Soshum (Ekonomi, Geografi, Sosiologi, Bahasa Inggris Tingkat Lanjut) 35 siswa.
  - **Mapel pilihan TKA** dari *PROFIL SISWA A15 PAKET PEMINATAN* dengan nama resmi TKA (mis. *MTK Lanjut* → *Matematika Tingkat Lanjut*, *Ppkn* → *PPKn*), keterangan konsultasi BK, pilihan jurusan dan kampus impian yang baru diisi.
  - Isian yang sudah diubah siswa atau guru di aplikasi **tidak ditimpa**, dan kampus/prodi yang sudah ada tidak digandakan.
- **Mapel paket peminatan** tampil di Profil siswa (kartu *Psikometri & minat*) dan laporan cetak; guru BK mengisinya di formulir psikometri, dan mapel terisi otomatis saat memilih paket (daftar paket diatur di pengaturan `paket_mapel_peminatan`).
- **Daftar siswa** punya filter **Kelas peminatan**; peminatan tampil di bawah kelas dan ikut di *Salin tabel* / *Unduh CSV*.
- Saran mapel TKA di Profil memakai **18 nama mapel pilihan TKA resmi** (termasuk PPKn dan bahasa asing); ejaan yang umum (*mtk lanjut*, *ppkn*) dibakukan saat disimpan.

**Baru di v1.4.0**
- Siswa bisa **mengubah dan menghapus** setiap data yang ia unggah sendiri (hasil TO, prestasi, laporan hasil seleksi).
- Wali kelas, guru BK, dan admin bisa **memperbaiki data siswa yang keliru**, bukan hanya memverifikasi: hasil TO, prestasi, laporan hasil seleksi, dan data sekolah siswa (nama, tanggal lahir, kelas, dan lain-lain).
- Tombol **Tarik data** untuk guru dan admin: data yang diketik langsung di Google Sheet langsung dipakai aplikasi.
- **Alamat server (URL Apps Script) sudah tertanam** di `index.html`, jadi tidak ada lagi halaman yang meminta URL.
- Akun admin **`smaitalittihad00@gmail.com`** ditambahkan (bersama `bk.smaitalittihad@gmail.com`).
- Pemeriksaan otomatis bila ada file Apps Script yang masih versi lama atau ada fungsi `doGet`/`doPost` ganda.

---

## 1. Isi paket

> **Pembaruan v1.6.3:** `Code.gs`, `Fitur.gs`, `Scoring.gs`, `Setup.gs`, `index.html` (`Aset.gs` tidak berubah). Langkahnya di bagian 8.
>
> **Pembaruan v1.6.2 dikirim per file:** `Code.gs`, `Fitur.gs`, `Scoring.gs`, `Setup.gs`, `Aset.gs` (gambar gerbang + tambalan pita untuk halaman Masuk), `index.html` (dipakai untuk Apps Script **dan** GitHub Pages), dan panduan ini. File program harus versi yang sama (1.6.2), jadi file v1.6.1 yang dikirim sebelumnya tidak dipakai lagi. Database (`CAREERDECK_DB.xlsx`) dan `PembaruanData.gs` tidak berubah, jadi tidak dikirim ulang — **jangan mengganti database yang sedang berjalan**; sheet `REKOMENDASI_BK` dan `NILAI_MAPEL`, kolom psikogram, dan pengaturan baru ditambahkan oleh menu Setup. Langkah pembaruan ada di bagian 8.

| Folder / file | Fungsi |
|---|---|
| `1_database/CAREERDECK_DB.xlsx` | Database **untuk instalasi baru** (sudah memuat data 29 Sep 2026): 41 sheet, 333 siswa, 110 kampus, 898 prodi, 33 beasiswa, kalender seleksi, 77 pengaturan, 2 akun admin (sheet `REKOMENDASI_BK` & `NILAI_MAPEL`, kolom psikogram, dan 5 pengaturan laporan dari v1.5.0 ditambahkan menu Setup). **Jangan dipakai untuk mengganti database yang sudah berjalan** (akun siswa, TO, dan target yang sudah diisi akan hilang); untuk itu pakai `PembaruanData.gs`. **Berisi data siswa asli, jadi simpan di akun sekolah dan jangan dibagikan.** |
| `2_apps-script/Code.gs` | Server/API inti: login, hak akses, profil, target, TO, prestasi, verifikasi, statistik, admin, **cache data bersama** (v1.5.0). |
| `2_apps-script/Scoring.gs` | Mesin prediksi: keselarasan (IK), peluang per jalur, proyeksi skor, Peta Kebutuhan 8 dimensi, strategi, rekomendasi, beasiswa. |
| `2_apps-script/Fitur.gs` | Modul lanjutan: impor data massal, finalisasi rapor, kenaikan kelas, konseling, notifikasi, lupa password, lapor hasil seleksi & kalibrasi alumni, psikometri & **psikogram**, **nilai per mapel (leger) & hitung ringkasan rapor**, **laporan SAPP format sekolah**, **rekomendasi jurusan dari guru BK**, editor halaman depan, pendaftaran akun guru, ubah & hapus unggahan, perbaikan data siswa oleh guru, tarik data, **pemeriksaan sistem & uji akses akun, perbaikan otomatis, catatan galat**, audit log, cadangan, jadwal otomatis. |
| `2_apps-script/Setup.gs` | Menu **Career Deck** di spreadsheet: setup, akun admin (termasuk akun admin awal), hitung ulang, jadwal otomatis, **terapkan pembaruan data**, cadangan, pemeriksaan versi file. |
| `2_apps-script/PembaruanData.gs` | **Data baru 29 Sep 2026** (kampus/prodi baru, paket peminatan & mapel siswa XII, mapel TKA) untuk database yang **sudah berjalan**. Dipakai sekali lewat menu *5. Terapkan pembaruan data*, lalu boleh dihapus dari proyek. Berisi data siswa: jangan dibagikan. |
| `2_apps-script/index.html` | Tampilan aplikasi (dipasang sebagai file HTML bernama `index`). URL server sekolah dan **logo kop laporan** (yayasan & JSIT) sudah tertanam; file Word laporan SAPP juga disusun di sini. |
| `2_apps-script/appsscript.json` | Manifest (zona waktu Asia/Jakarta, runtime V8). |
| `3_github-pages/index.html` | File tampilan yang sama untuk GitHub Pages. **Tidak perlu diisi apa pun**: URL `/exec` sekolah sudah tertanam. |
| `3_github-pages/README.md` | Petunjuk singkat untuk repositori GitHub. |
| `4_demo/CareerDeck_demo.html` | Demo offline dengan **data fiktif**: buka di browser untuk mencoba semua peran. |

Cara kerja singkat:

```
Browser (siswa / orang tua / guru)
   │  index.html  (dibuka dari URL Apps Script, atau dari GitHub Pages)
   ▼
Google Apps Script (Code.gs + Scoring.gs + Fitur.gs + Setup.gs)  ── API satu pintu: {action, token, payload}
   ▼
Google Sheets CAREERDECK_DB  ── satu-satunya tempat data disimpan (+ folder Drive untuk bukti & cadangan)
```

URL server yang tertanam di `index.html`:
`https://script.google.com/macros/s/AKfycbxpzTpotWYaLr_l-P9aWeCu8bfrgO13dVUMjQnW1WQypAhTLht3ncY7j2PyJ7Befzsf/exec`

---

## 2. Langkah 1 — Siapkan database di Google Sheets

(Lewati langkah ini bila spreadsheet database sudah berjalan; lihat bagian 8 untuk memperbarui.)

1. Masuk ke Google Drive dengan **akun pemilik aplikasi** (disarankan akun khusus BK/sekolah, bukan akun pribadi guru).
2. Unggah `CAREERDECK_DB.xlsx`.
3. Klik kanan file → **Buka dengan › Google Spreadsheet**.
4. Di spreadsheet yang terbuka: **File › Simpan sebagai Google Spreadsheet**. Pakai file hasil konversi ini (ikon hijau), bukan file .xlsx.
5. Beri nama, misalnya `CAREERDECK_DB`. Hapus file .xlsx dari Drive bila tidak diperlukan.
6. Jangan membagikan spreadsheet ini ke banyak orang. Guru dan siswa mengakses data **lewat aplikasi**, bukan lewat spreadsheet.

---

## 3. Langkah 2 — Pasang Apps Script (5 file .gs + 1 file HTML)

1. Di spreadsheet: **Ekstensi › Apps Script**. Klik judul *Proyek tanpa judul* di kiri atas, ganti menjadi `CareerDeck`.
2. File `Code.gs` bawaan: hapus isinya, tempel isi `Code.gs` dari paket.
3. Klik **+ › Skrip** empat kali dan beri nama `Scoring`, `Fitur`, `Setup`, `Aset`; tempel isi file yang sesuai ke masing-masing (`Aset.gs` berisi gambar halaman depan desktop, ±250 baris; tempel seluruhnya sampai baris terakhir `].join('') };`).
4. Klik **+ › HTML**, ketik **`index`** saja (huruf kecil, tanpa `.html`; editor menambahkan `.html` sendiri) → Enter → hapus isi bawaan → tempel seluruh isi `index.html`. Di daftar file harus tampil `index.html` dengan ikon `<>`.
5. **Setelan proyek** (ikon roda gigi): zona waktu **(GMT+07:00) Jakarta**. Opsional: centang *Tampilkan file manifes "appsscript.json"* lalu tempel isi `appsscript.json`.
6. Klik **Simpan** (ikon disket). Urutan file di editor tidak berpengaruh.

Hasil akhirnya harus ada **tepat enam file**: `Code.gs`, `Scoring.gs`, `Fitur.gs`, `Setup.gs`, `Aset.gs`, `index.html` (ditambah `PembaruanData.gs` sementara, hanya sampai datanya diterapkan). Hapus file .gs lain (misalnya `Kode.gs` bawaan atau salinan lama): fungsi `doGet`/`doPost` di file lain bisa menimpa milik Career Deck. Instalasi baru dengan `CAREERDECK_DB.xlsx` dari paket ini **tidak memerlukan** `PembaruanData.gs` (datanya sudah ada). Menu *Setup* menolak berjalan dan menyebut nama file bila salah satu file .gs belum ditempel **atau masih versi lama**.

---

## 4. Langkah 3 — Jalankan menu Career Deck

1. Kembali ke spreadsheet, **muat ulang** halaman. Menu **Career Deck** muncul di bilah menu (tunggu beberapa detik).
2. **Career Deck › 1. Setup / periksa database**.
   - Pertama kali, Google meminta izin. Pilih akun → *Lanjutan* → *Buka CareerDeck (tidak aman)* → *Izinkan*. Peringatan ini muncul karena skrip dibuat sendiri, bukan dari Google Marketplace. Izin yang diminta: spreadsheet (database), Drive (bukti unggahan & cadangan), kirim email atas nama Anda (ringkasan mingguan), dan jadwal otomatis.
   - Setup melengkapi sheet/kolom/pengaturan yang belum ada, membuat kunci keamanan (pepper), membuat akun admin awal yang belum ada, lalu menghitung prediksi awal 333 siswa.
3. **Akun admin**: `smaitalittihad00@gmail.com` dan `bk.smaitalittihad@gmail.com`, keduanya dengan **password awal yang disepakati sekolah** (tidak ditulis di panduan ini; huruf besar-kecil berpengaruh).
   - Aplikasi hanya menyimpan sandi acak (hash) dari password awal itu. Saat admin pertama kali masuk, hash otomatis diganti dengan hash yang lebih aman dan aplikasi langsung membuka menu **Akun** untuk mengganti password.
   - Bila spreadsheet yang sudah berjalan belum punya akun ini, akun dibuat otomatis saat menu Setup dijalankan, atau saat email tersebut pertama kali dipakai masuk. Akun yang sudah ada tidak diubah (password yang sudah diganti tetap berlaku).
   - Akun admin awal yang sengaja dihapus dari sheet `USERS` tidak dibuat ulang. Bila tidak dipakai, sebaiknya **nonaktifkan** saja lewat Admin › Pengguna.
   - Menu **Career Deck › 2. Buat / reset akun admin** tetap bisa dipakai untuk membuat admin lain atau mengatur ulang password yang lupa (password min. 8 karakter, berisi huruf dan angka).
4. **Career Deck › 4. Pasang jadwal otomatis** → empat jadwal:

| Waktu | Fungsi | Isi pekerjaan |
|---|---|---|
| Setiap hari 01.00 | `jobMalam` | Hitung ulang prediksi semua siswa, bersihkan sesi kedaluwarsa. |
| Setiap hari 05.00 | `jobPagi` | Kirim notifikasi tenggat dokumen 7 hari ke depan (sekali per minggu per item), buang notifikasi > 120 hari, permintaan reset lama, dan catatan galat > 30 hari; **jalankan pemeriksaan sistem** dan kabari admin bila ada masalah/peringatan baru (masalah serius juga ke guru BK; diingatkan lagi setiap 3 hari selama belum beres). |
| Setiap hari 23.00 | `jobBackup` | Salin spreadsheet ke folder Drive `CareerDeck_Backup`, simpan 14 salinan harian terakhir. |
| Senin 06.00 | `jobRingkasanMingguan` | Email ringkasan (antrean verifikasi, reset password, konseling baru, siswa yang perlu perhatian) ke guru BK, wali kelas, dan admin yang punya email. |

Menu **Buat cadangan database sekarang** membuat salinan manual kapan saja (salinan manual tidak pernah dihapus otomatis).

Menu **5. Terapkan pembaruan data** hanya dipakai bila ada file `PembaruanData.gs` dari paket (lihat bagian 8).

Menu **6. Periksa & perbaiki data** memeriksa kesalahan yang biasa muncul setelah sheet diedit langsung, lalu memperbaikinya tanpa menghapus baris: dua akun dengan ID yang sama di `USERS` (akun yang tercatat lebih dulu mempertahankan ID-nya, yang lain diberi ID baru), status yang ditulis dengan huruf besar (`Aktif` → `aktif`), `SISWA.user_id` yang menunjuk akun yang sudah tidak ada atau akun orang lain (dihubungkan ke akun siswa itu sendiri, atau dikosongkan agar siswa bisa mendaftar lagi), dan ejaan mapel TKA. Sebagian besar perbaikan ini juga tersedia sebagai tombol di **Admin › Pemeriksaan** (bagian 9), tanpa membuka spreadsheet. Hasilnya tampil di layar dan dicatat di `IMPOR_LOG`. Jalankan setiap kali selesai mengedit sheet `USERS`/`SISWA` secara manual.

---

## 5. Langkah 4 — Deploy sebagai web app

1. Di editor Apps Script: **Terapkan › Kelola deployment**. Bila deployment dengan URL di atas (bagian 1) sudah ada: klik **✏️ Edit › Versi: Versi baru › Terapkan**. URL tetap sama, sehingga `index.html` tidak perlu diubah.
2. Hanya bila belum pernah deploy: **Terapkan › Deployment baru** → jenis **Aplikasi web**.
   - *Jalankan sebagai*: **Saya** (akun pemilik).
   - *Yang memiliki akses*: **Siapa saja**.
   - Salin **URL aplikasi web** (berakhiran `/exec`). Bila URL ini berbeda dengan yang tertanam, ganti baris `CAREERDECK_API_URL` di `index.html` (lihat bagian 6).

> **Penting:** *Yang memiliki akses* harus **Siapa saja** (bukan "Siapa saja yang memiliki Akun Google"), agar GitHub Pages dan orang tua dengan akun Gmail pribadi bisa terhubung.
>
> **Akun Google Workspace sekolah**: bila pilihan "Siapa saja" tidak tersedia, admin domain membatasi berbagi ke luar. Pilihannya: minta admin Workspace mengizinkan web app untuk "Siapa saja", atau pasang dari akun Gmail khusus sekolah.

---

## 6. Langkah 5 — Cara membuka aplikasi

**A. Langsung dari URL Apps Script.** Bagikan URL `/exec` ke siswa, orang tua, dan guru. Di dalam Apps Script, tampilan otomatis memakai jalur internal Google, jadi tidak ada yang perlu diatur.

**B. Lewat GitHub Pages (alamat lebih rapi, tampilan penuh tanpa bilah Google).**
1. Buat repositori di GitHub (boleh publik; file ini tidak berisi data siswa), unggah `3_github-pages/index.html` apa adanya. **URL server sudah tertanam**, tidak ada yang perlu diisi.
2. **Settings › Pages › Deploy from a branch** → branch `main`, folder `/ (root)` → Save.
3. Beberapa menit kemudian aplikasi tersedia di `https://NAMA-AKUN.github.io/NAMA-REPO/` dan langsung terhubung ke server sekolah.

Alamat server hanya perlu diganti bila sekolah membuat **Deployment baru** (URL `/exec` berubah). Buka `index.html` dengan Notepad/VS Code, cari baris di bagian atas:
```html
<script>window.CAREERDECK_API_URL = 'https://script.google.com/macros/s/…/exec';</script>
```
ganti URL di antara tanda kutip, simpan, lalu unggah ulang ke GitHub (dan tempel ulang ke file `index` di Apps Script bila ingin sama). Pembaruan kode biasa (*Kelola deployment › Edit › Versi baru*) tidak mengubah URL.

---

## 7. Langkah 6 — Uji dan mulai pakai

1. Buka aplikasi → **PTN · Politeknik · PTS · Kedinasan** → masuk dengan akun admin (`smaitalittihad00@gmail.com` atau `bk.smaitalittihad@gmail.com`) → ganti password saat diminta.
2. **Admin › Pemeriksaan → Periksa lengkap**: semua pemeriksaan harus lolos atau hanya berisi info/peringatan yang dipahami (bagian 9). Pemeriksaan ini sekaligus memastikan versi semua file sama (**1.5.1**), struktur database lengkap, jadwal otomatis berjalan, dan setiap akun bisa membuka halamannya. Di **Admin › Alat & cadangan**, tekan **Buat cadangan sekarang** sekali untuk menguji izin Drive.
3. **Admin › Pengaturan** (admin), kotak **Laporan SAPP (kop & tanda tangan)**: isi `kepala_sekolah` (nama beserta gelar untuk tanda tangan laporan SAPP), periksa `nama_yayasan` dan `nama_sekolah_kop` (dua baris judul kop), `alamat_sekolah`, dan `kota_laporan`.
4. **Admin › Halaman depan** (admin & guru BK): periksa isi halaman gerbang — halaman pertama sebelum pengunjung memilih layanan:
   - judul besar, kalimat pengantar, dan **kontak bantuan**;
   - judul, deskripsi, label jalur, dan teks tombol setiap pintu (PTN · Kedinasan, PTLN, Ruang Tumbuh);
   - **tautan pintu** (harus diawali `https://`): PTLN → website Study Abroad; Ruang Tumbuh → web app layanan wellbeing & konseling siswa. Pintu yang tautannya kosong tampil nonaktif. Setiap klik tercatat di **Statistik › Pilihan di halaman gerbang**;
   - **pengumuman** di bawah pintu layanan (lihat *Alur kerja penting*).
5. **Admin › Kalender seleksi** (admin & guru BK): periksa jadwal yang tampil di *Seleksi terdekat* dan *Kalender seleksi* halaman gerbang; ubah status **Estimasi → Resmi** saat jadwal resmi terbit.
6. **Akun guru BK, wali kelas, dan kepala sekolah** — dua cara:
   - **Guru mendaftar sendiri** di halaman Masuk › *daftar akun guru*: pilih peran (dan kelas binaan untuk wali kelas), isi nama, email, dan password → masukkan **kode 6 digit** yang dikirim ke email → admin menyetujui di menu **Verifikasi** (atau **Admin › Pengguna › Tinjau**). Setelah semua guru terdaftar, tutup pendaftaran dengan pengaturan `daftar_staf = tidak`.
   - **Admin membuatkan**: **Admin › Pengguna › Tambah staf** → pilih peran, centang kelas binaan untuk wali kelas, isi email yang benar agar ringkasan mingguan terkirim. Password awal hanya ditampilkan sekali dan wajib diganti pemiliknya saat pertama masuk.
7. **Siswa** membuat akun sendiri di halaman *Daftar* dengan NISN + tanggal lahir (dicocokkan dengan sheet SISWA). Target draf dari data PROFIL SISWA sudah menunggu untuk dikonfirmasi.
8. **Orang tua**: siswa membuat *kode undangan* di menu Profil (berlaku 7 hari, maks. 2 akun orang tua) → orang tua mendaftar di *Daftar orang tua*.

### Fitur per peran

| Peran | Menu | Yang bisa dilakukan |
|---|---|---|
| Siswa | Beranda, Target, Tes & TO, Akademik, Prestasi, Beasiswa, Checklist, Simulasi, Konseling BK, Hasil seleksi (kelas XII & alumni), Profil, Laporan | Menetapkan 3 target + 1 cadangan PTS, mencatat TO & prestasi (diverifikasi wali), **mengubah dan menghapus data yang diunggah sendiri**, mengajukan konseling, melapor hasil seleksi, menerima notifikasi, melihat **rekomendasi jurusan dari guru BK** (halaman Target), mencetak atau **mengunduh Word laporan SAPP** dirinya (menu Laporan), melihat tabel **nilai per mapel** di Akademik. |
| Orang tua | Beranda, Target, Tes, Akademik, Beasiswa, Checklist, Konseling BK, Profil & biaya, Laporan | Mengisi kesanggupan biaya & kesesuaian pilihan, memberi persetujuan pengolahan data, mengajukan konseling untuk anak (tanpa mengubah data TO/prestasi anak), melihat rekomendasi guru BK dan mencetak/mengunduh laporan SAPP anak. |
| Wali kelas | Beranda, Siswa, Verifikasi, Impor data, Konseling (baca saja), Alumni, Statistik, Akun siswa | Verifikasi TO, prestasi, dan laporan hasil seleksi; **memperbaiki data siswa kelas binaannya** (TO, prestasi, laporan, dan data sekolah: nama, jenis kelamin, tempat/tanggal lahir, asal SMP, domisili, HP, email); **Tarik data**; reset password siswa; impor rapor, **leger nilai per mapel**, & TO; **Laporan SAPP** (cetak atau unduh Word: sekelas, terpilih, atau satu siswa); catatan bimbingan. |
| Guru BK | Beranda, Siswa, Verifikasi, Konseling, Psikotes & narasi, Impor data, Alumni, Statistik, Admin | Semua di atas untuk seluruh siswa, **ditambah NIS, kelas, angkatan, wali kelas, dan status siswa**; menjadwalkan & menutup konseling, menu **Psikotes & narasi** (**tabel input psikotes** per kelas dan **narasi rekomendasi perkembangan ananda**), psikometri (termasuk **kelas peminatan & mapel paket** dan **psikogram**, per siswa atau impor rekap psikotes), **hitung ringkasan rapor dari leger**, **rekomendasi jurusan** (per siswa atau impor rekap), catatan privat, reset password siswa & orang tua, mengubah Halaman depan & Kalender seleksi, **Pemeriksaan sistem** (perbaikan data). |
| Kepala sekolah (pimpinan) | Beranda, Siswa, Statistik, Alumni | Melihat semua data dan laporan SAPP kelas; **Tarik data** (tanpa mengubah data). |
| Admin | semua menu (termasuk Psikotes & narasi) + Admin › Pemeriksaan, Halaman depan, Kalender seleksi, Tahun ajaran, Audit log, Alat & cadangan | Semua kemampuan guru BK, pengguna, menyetujui pendaftaran akun guru, pengaturan, impor data siswa, kenaikan kelas, audit, cadangan, **semua perbaikan otomatis di Pemeriksaan sistem**. |

### Alur kerja penting

- **Ubah & hapus unggahan (siswa)** — di menu *Tes & TO* (Riwayat TO), *Prestasi*, dan *Hasil seleksi*, setiap data yang diunggah siswa sendiri punya tombol **Ubah** dan **Hapus** (di bawah nama TO/kegiatan).
  - *Ubah* membuka formulir yang sudah terisi data lama. Setelah disimpan, datanya kembali **Menunggu** verifikasi wali kelas dan belum dipakai dalam prediksi sampai disetujui. Data yang ditolak bisa diperbaiki lalu dikirim ulang dengan cara yang sama.
  - *Hapus* meminta konfirmasi dulu. Data yang sudah terverifikasi juga boleh dihapus pemiliknya; wali kelas mendapat notifikasi, dan prediksi dihitung ulang tanpa data itu.
  - Data yang dicatat sekolah (impor rapor/TO massal, input guru) **tidak** punya tombol Ubah/Hapus di akun siswa. Bila keliru, siswa meminta wali kelas atau guru BK memperbaikinya.
  - Unggahan dari sebelum v1.4.0 yang masih menunggu atau ditolak dianggap milik siswa; yang sudah terverifikasi dianggap data sekolah.
- **Perbaikan data oleh guru** (wali kelas untuk kelas binaannya, guru BK, admin):
  - Di menu **Verifikasi**, setiap kartu punya tombol **Ubah**: perbaiki isian yang keliru (misalnya salah ketik skor) lalu simpan; hasilnya langsung **terverifikasi** dan kartu keluar dari antrean, tanpa perlu menolak lalu meminta siswa mengisi ulang.
  - Di halaman siswa (*Siswa* → pilih siswa → tab *Tes & TO*, *Prestasi*, *Hasil seleksi*), tombol **Ubah/Hapus** tersedia untuk semua data siswa itu, termasuk hasil impor sekolah. Skor total resmi dari impor SAPP ikut bisa diperbaiki atau dikosongkan.
  - **Ubah data siswa** (tab *Profil* siswa, kartu *Data sekolah*): wali kelas memperbaiki nama, jenis kelamin, tempat/tanggal lahir, asal SMP, domisili, nomor HP, dan email; guru BK/admin juga NIS, kelas, angkatan, nama wali kelas, dan status (aktif/lulus/pindah/keluar). Nama ditulis huruf kapital seperti data impor. **NISN tidak bisa diubah** dari aplikasi karena menjadi kunci semua sheet; bila NISN keliru, admin memperbaikinya di spreadsheet (semua sheet yang memuat NISN itu), lalu menekan *Tarik data*.
  - Setiap perubahan oleh guru tercatat di **Admin › Audit log** (nilai lama → baru) dan siswa menerima notifikasi.
- **Tarik data dari Google Sheet** — tombol **Tarik data** di bilah atas (wali kelas, guru BK, kepala sekolah, admin), juga di beranda, daftar siswa, dan Admin › Alat. Pakai setelah data diketik atau diubah langsung di spreadsheet (nilai rapor, hasil TO, data siswa, kalender, pengaturan):
  - cache server dibersihkan (data master, pengaturan, kalender, pengumuman, hasil TO) dan browser mengunduh ulang data;
  - baris kalender/pengumuman yang diketik tanpa ID diberi ID otomatis;
  - prediksi dihitung ulang: kelas binaan untuk wali kelas, semua siswa untuk guru BK/admin/kepala sekolah (biasanya kurang dari satu menit; tunggu sampai muncul pesan *Data terbaru dari Google Sheet sudah dimuat*);
  - bila tombol ditekan berulang dalam 45 detik, hitung ulang massal tidak diulang (data tetap dimuat ulang).
  Tips mengetik langsung di spreadsheet: NISN 10 digit sebagai teks, tanggal `yyyy-mm-dd`, dan `status_verif` diisi `terverifikasi` untuk data yang sudah dicek.
- **Kelas peminatan & mapel paket** — guru BK/admin: *Siswa* → pilih siswa → tab *Profil* → kartu *Psikometri (khusus guru BK)*. Ketik atau pilih paket di **Kelas peminatan (paket)**; kolom **Mapel paket peminatan** terisi otomatis dengan mapel paket itu (bisa diubah per siswa, pisahkan dengan koma), lalu *Simpan psikometri*. Kelas peminatan dipakai dalam perhitungan keselarasan (prodi yang rumpunnya sama dengan peminatan mendapat nilai minat lebih tinggi) dan rekomendasi prodi. Di **Daftar siswa**, pilih **Kelas peminatan** untuk menyaring siswa per paket. Paket untuk angkatan berikutnya diatur admin di *Admin › Pengaturan* › `paket_mapel_peminatan` dengan format `Paket: mapel, mapel | Paket: mapel, …`.
- **Pendaftaran akun guru**: pendaftar membuktikan email miliknya dengan kode 6 digit (berlaku 30 menit, hanya di halaman tempat formulir diisi, bisa dikirim ulang setelah 60 detik). Pendaftaran yang sudah diverifikasi muncul di menu **Verifikasi** admin. Klik *Tinjau & setujui* → periksa nama dan email → sesuaikan peran atau kelas binaan bila perlu → *Setujui akun*. *Tolak* menghapus pendaftaran itu. Peran admin tidak bisa didaftarkan sendiri. Pendaftaran yang tidak diverifikasi dihapus otomatis setelah 2 hari.
- **Lihat/sembunyikan password**: setiap kolom password punya tombol mata untuk melihat isinya sebelum dikirim.
- **Halaman depan (gerbang)** — *Admin › Halaman depan* (admin & guru BK). Ubah teks → **Simpan halaman depan**; perubahan langsung tampil untuk semua pengunjung. Isian yang dikosongkan kembali ke teks bawaan; tautan selain `https://` ditolak.
- **Pengumuman di halaman gerbang**: *Tambah pengumuman* → judul, isi (opsional), tautan (opsional), tingkat **Info** atau **Penting**, tanggal *tampil mulai* dan *sampai* (opsional). Maksimal 3 pengumuman tampil sekaligus; yang Penting di atas.
- **Kalender seleksi** — *Admin › Kalender seleksi* (admin & guru BK): *Tambah jadwal*, *Ubah*, *Hapus*. “Pendaftaran …” menjadi tenggat checklist dokumen jalurnya, “Pelaksanaan UTBK …” dan “SKD …” menjadi hari tes untuk proyeksi skor. Tekan *Tarik data* setelah mengubah tanggal (otomatis juga setiap malam).
- **Batas penetapan target**: jadwal “Batas penetapan … target …” (jalur *Agenda sekolah*) yang tanggalnya sama dengan pengaturan `batas_target` ikut bergeser bersama pengaturan itu; kenaikan kelas memajukan keduanya satu tahun.
- **Impor rapor (tiap akhir semester)**: *Impor data › Rapor (SAPP)* → tempel tabel **beserta baris judul** → *Periksa* → *Simpan baris valid sebagai draf* → **Finalkan** per kelas-semester.
- **Impor hasil TO massal**: *Impor data › Hasil TO massal* → pilih jenis tes → tempel (kolom `nisn`, `tanggal`, `nama_to`, lalu kode subtes seperti `PU`, `PPU`, …). Hasil dari staf langsung terverifikasi; tanggal `dd/mm/yyyy` juga diterima.
- **Impor data siswa (admin)**: menambah siswa baru (misalnya kelas X) dan memperbarui data TU. Kolom kosong tidak menimpa data lama.
- **Konseling**: siswa atau orang tua mengajukan → guru BK mendapat notifikasi → *Jadwalkan* → pengaju dikabari → *Tandai selesai* → pengaju memberi nilai 1–5. Isi pesan hanya dibaca pengaju, guru BK, dan admin.
- **Lupa password** (siswa & orang tua): di halaman Masuk, *Minta reset ke wali kelas / BK*. Permintaan muncul di menu **Verifikasi**; pastikan pemilik akun, lalu *Buat password baru* dan berikan langsung.
- **Reset password & password sementara**: di **Admin › Pengguna** (wali kelas: *Akun siswa*), tombol **Reset** meminta konfirmasi yang menyebut nama, peran, dan username akun, lalu menampilkan password sementara **sekali** bersama akun yang benar-benar direset menurut server. Pemilik akun masuk dengan password sementara itu dan langsung diarahkan ke **Akun saya › Buat password baru**; menu lain terbuka setelah password baru disimpan. Semua sesi lama akun itu (perangkat lain) ikut berakhir. Password akun sendiri diganti lewat **Akun saya**, bukan tombol Reset.
- **Hasil seleksi & kalibrasi**: siswa kelas XII dan alumni melapor setiap pengumuman → wali kelas memverifikasi (atau memperbaikinya dengan *Ubah*) → menu **Alumni** membandingkan persentase diterima nyata dengan peluang yang dipakai aplikasi.
- **Tabel input psikotes** (guru BK & admin): menu **Psikotes & narasi** → tab **Tabel psikotes** → pilih **Kelas** dan **Tanggal psikotes** → isi sel:
  - **ketik** nilai lalu **Enter** (atau ↓) untuk siswa berikutnya, **Tab** untuk kolom berikutnya, **Esc** membatalkan sel yang sedang diisi;
  - **tempel dari Excel/Google Sheets**: salin blok sel (tanpa judul kolom) dengan urutan kolom yang sama seperti tabel, klik sel pertama di tabel, lalu Ctrl+V — sel ke kanan dan ke bawah ikut terisi. Pakai saringan kelompok kolom (Kemampuan berpikir, Kepribadian, Sikap kerja, Minat RIASEC, Bakat & MBTI, …) agar urutan kolomnya mudah dicocokkan;
  - batas nilai: psikogram 0–6 (skala laporan 1–6), skor minat & bakat 0–100, skor IQ 40–200, MBTI 4 huruf, kode RIASEC 3 huruf (otomatis dari tiga skor minat tertinggi bila dikosongkan). Sel yang salah berwarna merah dan menahan penyimpanan; sel yang diubah berwarna kuning; sel yang dikosongkan menghapus nilainya;
  - **Simpan perubahan** menyimpan semua sel yang diubah sekaligus (hanya sel yang berubah yang dikirim) lalu menghitung ulang keselarasan minat siswanya. **Batalkan perubahan** mengembalikan semua sel yang belum disimpan.
  Data masuk ke psikometri terakhir siswa (sama dengan formulir psikometri di Profil siswa dan *Impor data › Psikogram*), dan langsung dipakai laporan SAPP bagian PSIKOMETRI: grafik kemampuan berpikir, kepribadian, sikap kerja, kotak **Rincian Hasil Psikotes**, dan rekomendasi psikometri. Skor IQ angka hanya terlihat guru BK/admin dan tidak pernah dicetak.
- **Narasi rekomendasi guru BK** (guru BK & admin): menu **Psikotes & narasi** → tab **Narasi rekomendasi** → pilih kelas → tulis narasi di kotak setiap siswa → **Simpan** (per siswa) atau **Simpan semua perubahan**. Di atas setiap kotak ada ringkasan data siswa itu sebagai bahan; tombol **SAPP** membuka laporan siswa tersebut. Saran isi: perkembangan akademik (rapor & peringkat), hasil try out, minat & bakat dari psikotes, sikap belajar, dan saran tindak lanjut untuk ananda dan orang tua. Narasi juga bisa diubah dari kartu *Rekomendasi guru BK* di tab Target siswa, atau ditempel sekaligus lewat *Impor data › Rekomendasi BK* dengan kolom **Narasi**. Mengosongkan narasi lalu menyimpan menghapus narasinya saja (jurusan rekomendasi tetap).
- **Laporan SAPP per siswa** (wali kelas, guru BK, kepala sekolah, admin): beranda wali kelas → *Laporan SAPP [kelas]*, atau *Siswa* → pilih kelas → *Laporan SAPP [kelas]*; untuk satu siswa: *Siswa* → pilih siswa → tab **Laporan**. Siswa dan orang tua: menu **Laporan**.
  - Laporan disusun bertahap (beberapa siswa sekaligus, prediksi dihitung ulang) dengan bilah kemajuan; siswa yang gagal dimuat bisa dimuat ulang tanpa mengulang semuanya.
  - **Unduh Word**: tombol **Unduh Word (n siswa, 1 file)** menyimpan seluruh kelas dalam satu file .docx (setiap siswa mulai di halaman baru dan nomor halamannya mulai dari 1); **Word terpilih** hanya siswa yang dicentang di *Pilih siswa*; **Unduh Word** di atas lembar seorang siswa menyimpan file siswa itu saja (`SAPP_XII.1_NAMA_SISWA.docx`). File tersimpan di folder *Unduhan* perangkat. Tunggu sampai bilah kemajuan menulis *n laporan siap* sebelum mengunduh sekelas.
  - **Cetak / PDF**: pilih **Kertas** (A4, F4/Folio, Letter) sebelum mencetak; lembar disusun ulang sesuai ukuran kertas. Centang **Cetak bolak-balik** bila printer mencetak dua sisi. **Cetak semua**, **Cetak terpilih**, atau **Cetak siswa ini**; di jendela cetak browser pilih printer atau *Simpan sebagai PDF* (biarkan *Margin: Bawaan* dan skala 100%). Ukuran kertas file Word mengikuti pilihan **Kertas** saat tombol ditekan.
  - Isi dan urutan mengikuti SAPP sekolah (lihat *Baru di v1.5.0* dan *v1.5.1*). Setiap bagian utama (grafik perkembangan, hasil try out, IELTS, psikometri, rekomendasi) mulai di halaman baru, sama seperti contoh SAPP sekolah. Bagian yang datanya belum ada tetap tampil dengan tabel kosong atau keterangan *Belum ada data*. Bagian REKOMENDASI dibuka dengan **narasi guru BK** (A), lalu rekomendasi jurusan (B), prediksi peluang pilihan murid (C), dan rencana tindak lanjut (D); narasi yang panjang berlanjut ke halaman berikutnya.
  - Sumber angka: tabel KELAS | ANGKATAN dari **ringkasan rapor final** (impor *Rapor (SAPP)* atau hasil *Hitung ringkasan rapor*); grafik mapel inti dari **leger nilai per mapel** (Matematika, B. Indonesia, B. Inggris, dan mapel paket peminatan siswa); TO dan IELTS dari hasil tes yang terverifikasi; psikogram dari psikometri terakhir siswa; prediksi dihitung ulang saat laporan disusun.
  - Kop memakai `nama_yayasan`, `nama_sekolah_kop`, dan `alamat_sekolah` (logo yayasan dan JSIT sudah tertanam di `index.html`); tanda tangan memakai `kota_laporan`, tanggal hari ini, **Kepala** `nama_sekolah_kop` dengan nama `kepala_sekolah`, dan **Dibuat oleh** dengan nama wali kelas dari data siswa (nama yang kosong dicetak sebagai ruang kosong untuk ditulis tangan). Skor IQ (hanya kategori) dan catatan konseling privat tidak pernah tercetak.
- **Impor leger nilai per mapel** (wali kelas untuk kelas binaannya, guru BK, admin): *Impor data › Nilai per mapel* → pilih **Semester** (bila tabel tidak punya kolom Semester) → tempel leger **beserta baris judul** (atau pilih file CSV) → **Periksa**. Pratinjau menunjukkan kolom yang dikenali (mis. *B. Ing TL → Bahasa Inggris Tingkat Lanjut*), kolom yang diabaikan, siswa yang dicocokkan (NISN, NIS, atau nama + kelas), jumlah mapel, jumlah nilai, rata-rata, dan rata-rata mapel angkatan → **Simpan nilai n siswa**. Menempel ulang siswa & semester yang sama **memperbarui** nilainya; mapel yang tidak ikut ditempel tetap. Nilai harus 0–100; baris siswa di luar cakupan (mis. kelas lain bagi wali kelas) dilewati.
- **Hitung ringkasan rapor dari leger** (guru BK & admin), di bawah kotak impor nilai: pilih **Semester** dan **Angkatan** (kosong = semua) → **Hitung & pratinjau**. Aplikasi menampilkan cakupan leger per angkatan (*nilai ada untuk x dari y siswa aktif*; peringkat & batas eligible angkatan baru sahih setelah leger **semua kelas** seangkatan ditempel) dan menandai siswa yang hasilnya **berbeda dengan rapor final** yang tersimpan → **Simpan … sebagai draf rapor** → periksa dan **Finalkan** per kelas di tab *Rapor (SAPP)*. Rata-rata angkatan memakai rata-rata kumulatif sampai semester itu, sesuai catatan SAPP.
- **Psikogram** (guru BK & admin): per siswa di *Siswa* → pilih siswa → tab *Profil* → kartu *Psikometri* → buka **Psikogram (skala 1–6)** → isi 21 aspek → *Simpan psikometri*; atau sekaligus di *Impor data › Psikogram* → tempel rekap psikotes beserta baris judul (*Taraf Kecerdasan, Daya Tangkap, …, Cara Kerja*, opsional *Kategori IQ, Peminatan, Rekomendasi Jurusan*) → **Periksa** → **Simpan**. Data masuk ke psikometri terakhir siswa (isian lain tetap) dan keselarasan minat dihitung ulang. Nilai harus 0–6.
- **Rekomendasi jurusan dari guru BK** (guru BK & admin mengisi; siswa, orang tua, wali kelas, dan pimpinan melihat):
  - **Per siswa**: *Siswa* → pilih siswa → tab **Target** → kartu *Rekomendasi guru BK* → **Tambah rekomendasi** / **Ubah** → isi sampai 3 jurusan (kampus boleh dikosongkan), rumpun, alasan, sumber, tanggal → simpan. Siswa mendapat notifikasi.
  - **Dari rekap (sekaligus)**: *Impor data › Rekomendasi BK* → tempel tabel rekap **beserta baris judul** (atau pilih file CSV) → **Periksa** → cek pratinjau (siswa yang dicocokkan, jurusan yang tertaut ke katalog, status *Baru / Diperbarui / Sama*) → baris yang ragu dipilihkan siswanya dari daftar → **Simpan**. Tombol *Salin template* memberi contoh judul kolom: `NISN, Nama, Kelas, Jurusan 1, Kampus 1, Jurusan 2, Kampus 2, Jurusan 3, Kampus 3, Rumpun, Alasan`. Judul kolom boleh berbeda (*Rekomendasi Jurusan*, *Prodi 2*, *Universitas*, *Catatan*, …), satu kolom boleh berisi beberapa jurusan dipisah koma/titik koma, dan kampus boleh ditulis dalam kurung: *Teknik Sipil (UNRI)*. Maks. 1.500 baris sekali tempel.
  - Satu siswa = satu rekomendasi: unggahan baru **menggantikan** rekomendasi lama siswa itu (tercatat di Audit log). Hapus lewat tombol **Hapus** di kartu siswa.
  - Bila jurusan + kampus cocok tepat dengan satu prodi di katalog, peluangnya dihitung (label, jalur terbaik, peluang, keselarasan minat). Jurusan tanpa kampus tetap tersimpan dan tercetak, tanpa perhitungan peluang.
- **Kenaikan kelas (awal tahun ajaran)**: *Admin › Tahun ajaran* → periksa pratinjau → ketik `NAIK KELAS` → jalankan. Cadangan dibuat otomatis lebih dulu.
- **Persetujuan orang tua (UU PDP)**: pengaturan `wajib_persetujuan_ortu` (bawaan `tidak`). Bila `ya`, siswa baru bisa menetapkan target, mencatat/mengubah TO dan prestasi, serta konseling setelah persetujuan tercatat (menghapus data sendiri tetap boleh).

---

## 8. Memperbarui aplikasi

- **Dari v1.6.x/v1.7.0 ke v1.8.0**: langkahnya sama dengan v1.7.0 di bawah (ping harus menampilkan `1.8.0`). Semua pengguna yang sedang masuk tetap masuk. Bila siswa memakai GitHub Pages, file `Aset.gs` di Apps Script boleh dihapus agar server lebih ringan.
- **Dari v1.6.x ke v1.7.0** (database tidak berubah):
  1. Editor Apps Script: ganti seluruh isi `Code.gs`, `Scoring.gs`, `Fitur.gs`, `Setup.gs`, dan file HTML `index`. **Simpan**.
  2. **Terapkan › Kelola deployment › ✏️ Edit** → *Versi*: **Versi baru**, *Jalankan sebagai*: **Saya**, *Yang memiliki akses*: **Siapa saja** (bukan *Siapa saja yang memiliki Akun Google*) → **Terapkan**.
  3. Buka `alamat-exec?action=ping` di jendela **Samaran**. Benar bila tampil `"ok":true` dan `1.7.0`; salah bila muncul login Google.
  4. GitHub Pages: unggah `index.html`, `server.js`, `gerbang.json`. Bila alamat `/exec` berubah, cukup ganti alamat di `server.js`.
- **Dari v1.6.2 ke v1.6.3** (perbaikan galat; database tidak berubah):
  1. Editor Apps Script: ganti **seluruh** isi `Code.gs`, `Scoring.gs`, `Fitur.gs`, `Setup.gs`, dan file HTML `index`. `Aset.gs` **tidak berubah**. **Simpan**.
  2. **Terapkan › Kelola deployment › ✏️ Edit** → *Versi*: **Versi baru**, *Jalankan sebagai*: **Saya**, *Yang memiliki akses*: **Siapa saja** → **Terapkan**. URL `/exec` tetap. Bila memakai GitHub Pages, unggah `index.html` yang baru.
  3. Buka alamat aplikasi di jendela **Samaran**: harus langsung tampil halaman depan, **tanpa** diminta login Google.
  4. Masuk sebagai admin → **Admin › Pemeriksaan → Periksa lengkap**: semua versi **1.6.3**.
- **Dari v1.6.1 ke v1.6.2** (halaman Masuk & Pendaftaran baru; database tidak berubah):
  1. Editor Apps Script: ganti **seluruh** isi `Code.gs`, `Fitur.gs`, `Scoring.gs`, `Setup.gs`, **`Aset.gs`** (isinya berubah: kini juga memuat tambalan pita; baris terakhir tetap `].join('') };`), dan file HTML `index`. **Simpan**.
  2. **Terapkan › Kelola deployment › ✏️ Edit › Versi: Versi baru › Terapkan** (URL `/exec` tetap). Bila memakai GitHub Pages, unggah `index.html` yang baru.
  3. **Admin › Pemeriksaan → Periksa lengkap**: semua versi **1.6.2**, **Aset.gs terpasang**.
  4. Uji cepat di laptop: halaman depan → **Kotak Masuk** → halaman Masuk tampil di dalam gerbang desain sekolah; klik tab **Pendaftaran** → formulir pindah tanpa memuat ulang gambar. Di HP: kartu dibingkai ilustrasi gerbang.
- **Dari v1.6.0 ke v1.6.1** (halaman depan desktop persis desain + logo PTN; database tidak berubah):
  1. Editor Apps Script (**Ekstensi › Apps Script**): ganti **seluruh** isi `Code.gs`, `Fitur.gs`, `Scoring.gs`, `Setup.gs`, dan file HTML `index` dengan file baru.
  2. **File baru:** klik **+ › Skrip**, beri nama **`Aset`**, hapus isi bawaannya, tempel **seluruh** isi `Aset.gs` (±500 KB, ±250 baris), **Simpan**. Pastikan tidak ada yang terpotong: baris terakhir harus `].join('') };`.
  3. **Terapkan › Kelola deployment › ✏️ Edit › Versi: Versi baru › Terapkan** (URL `/exec` tetap). Bila memakai GitHub Pages, unggah `index.html` yang baru (gambar desktop tetap diambil dari Apps Script, jadi `Aset.gs` wajib ada di Apps Script).
  4. **Admin › Pemeriksaan → Periksa lengkap**: semua versi **1.6.1** dan **Aset.gs terpasang**.
  5. Uji cepat di laptop: buka alamat aplikasi (jendela Samaran) → halaman depan tampil persis desain gerbang; arahkan kursor ke **Kotak Masuk** (muncul garis emas) → klik → halaman masuk. Di HP, halaman depan tetap ilustrasi ringan dengan deretan logo PTN.
- **Dari v1.5.1 ke v1.6.0** (tampilan baru; database tidak berubah, pengguna tidak perlu masuk ulang):
  1. Spreadsheet database → **Career Deck › Buat cadangan database sekarang** (kebiasaan baik sebelum memperbarui).
  2. Editor Apps Script (**Ekstensi › Apps Script**): ganti **seluruh** isi **`Code.gs`, `Fitur.gs`, `Scoring.gs`, `Setup.gs`**, dan file HTML **`index`** dengan file baru (kelimanya berubah karena nomor versinya). `appsscript.json` tidak berubah. **Simpan**.
  3. **Terapkan › Kelola deployment › ✏️ Edit › Versi: Versi baru › Terapkan** (URL `/exec` tetap). Bila memakai GitHub Pages, unggah `index.html` yang baru. Menjalankan *Setup* tidak wajib (tidak ada sheet/kolom baru), tetapi aman dijalankan.
  4. **Admin › Pemeriksaan → Periksa lengkap**: semua versi **1.6.0**.
  5. Uji cepat: buka alamat aplikasi di jendela Samaran → layar pembuka muncul lalu halaman gerbang; klik **Kotak Masuk**, masuk sebagai guru BK → menu samping hijau → **Statistik** (grafik baru terisi). Masuk sebagai siswa → beranda menampilkan **Ringkasan persiapan**.
  6. Agar label jadwal akurat: buka **Admin › Kalender seleksi**, ubah status jadwal menjadi **resmi** (dan isi tanggal resminya) begitu panitia/kampus mengumumkan; selama berstatus *estimasi*, jadwal tampil sebagai **Menunggu Pengumuman Resmi**.
- **Dari v1.4.2 atau v1.5.0 ke v1.5.1** (database yang sudah berjalan; tidak ada data yang dihapus, pengguna tidak perlu masuk ulang). Langkahnya sama, baik sudah memasang v1.5.0 maupun belum:
  1. Spreadsheet database → **Career Deck › Buat cadangan database sekarang**.
  2. Editor Apps Script (**Ekstensi › Apps Script**): ganti **seluruh** isi **`Code.gs`, `Fitur.gs`, `Scoring.gs`, `Setup.gs`**, dan file HTML **`index`** dengan file baru (**kelimanya berubah**, termasuk `Scoring.gs`). `appsscript.json` tidak berubah. Pastikan tidak ada file .gs lain selain empat file Career Deck. **Simpan**.
  3. Kembali ke spreadsheet → **muat ulang** → **Career Deck › 1. Setup / periksa database**. Setup membuat sheet `REKOMENDASI_BK` (dengan kolom `narasi`) dan `NILAI_MAPEL` bila belum ada, menambah kolom `narasi` di `REKOMENDASI_BK` yang sudah ada, menambah 21 kolom psikogram di `PSIKOMETRI` (di kanan kolom yang sudah ada), menambah pengaturan `nama_yayasan`, `nama_sekolah_kop`, `alamat_sekolah`, `kepala_sekolah`, `kota_laporan`, dan menyegarkan cache. Data lama tidak diubah. Bila muncul *File belum lengkap … versi 1.5.1*, ada file yang belum diganti.
  4. **Terapkan › Kelola deployment › ✏️ Edit › Versi: Versi baru › Terapkan** (URL `/exec` tetap). Bila memakai GitHub Pages, unggah `index.html` yang baru.
  5. Masuk sebagai admin → **Admin › Pengaturan** → kotak **Laporan SAPP (kop & tanda tangan)**: isi `kepala_sekolah` (nama lengkap beserta gelar, untuk tanda tangan laporan), periksa `nama_yayasan` (bawaan *YAYASAN KESATUAN PENDIDIKAN ISLAM*), `nama_sekolah_kop` (bawaan *SMA IT AL-ITTIHAD*), `alamat_sekolah`, dan `kota_laporan` → **Simpan perubahan**.
  6. **Admin › Pemeriksaan → Periksa lengkap**: semua versi **1.5.1**, tanpa masalah baru.
  7. Uji cepat: guru BK membuka **Psikotes & narasi**, mengisi beberapa sel di **Tabel psikotes** dan satu **Narasi rekomendasi**, lalu menyimpan. Buka kelas itu di *Laporan SAPP* → tunggu *n laporan siap* → pastikan narasi tampil di bagian REKOMENDASI dan tabel *Rincian Hasil Psikotes* di bagian PSIKOMETRI → **Unduh Word** pada satu siswa dan buka filenya di Word/Google Docs; coba juga **Cetak siswa ini** → *Simpan sebagai PDF*.
  8. Agar grafik **nilai rata-rata mapel inti** di laporan terisi: wali kelas/BK menempel leger nilai per mapel setiap semester di *Impor data › Nilai per mapel* (minimal semester yang sudah berjalan). Tanpa leger, grafik itu tampil *Belum ada data* dan bagian lain laporan tetap lengkap.
- **Dari v1.4.1 ke v1.4.2** (database yang sudah berjalan; tidak ada data yang dihapus):
  1. Spreadsheet database → **Career Deck › Buat cadangan database sekarang**.
  2. Editor Apps Script (**Ekstensi › Apps Script**): ganti **seluruh** isi **`Code.gs`, `Fitur.gs`, `Scoring.gs`, `Setup.gs`**, dan file HTML **`index`** dengan file baru (kelimanya berubah). `appsscript.json` tidak berubah. Bila `PembaruanData.gs` masih ada di proyek dan sudah diterapkan, hapus saja. Pastikan tidak ada file .gs lain selain empat file Career Deck. **Simpan**.
  3. Kembali ke spreadsheet → **muat ulang** → **Career Deck › 1. Setup / periksa database**. Setup menambah sheet `LOG_GALAT` serta kolom `sesi_sejak` dan `wajib_ganti` di `USERS` dan `username` di `SESSIONS` (data tidak diubah).
  4. **Career Deck › 6. Periksa & perbaiki data** sekali: ID akun ganda dirapikan, status dibakukan, tautan akun siswa diperbaiki. Laporannya tampil di layar dan tersimpan di `IMPOR_LOG`.
  5. **Terapkan › Kelola deployment › ✏️ Edit › Versi: Versi baru › Terapkan** (URL `/exec` tetap). Bila memakai GitHub Pages, unggah `index.html` yang baru.
  6. **Semua pengguna perlu masuk lagi sekali**: sesi dari versi lama tidak bisa dipastikan pemiliknya, jadi sengaja diakhiri.
  7. Masuk sebagai admin → **Admin › Pemeriksaan → Periksa lengkap** → tindak lanjuti setiap masalah/peringatan (bagian 9). Bila ada kotak *Versi file program*, ada file yang belum diganti.
  8. **Pemulihan akibat masalah reset sebelumnya** (hanya bila sempat terjadi):
     - **Admin tidak bisa masuk** karena password-nya sempat terganti: spreadsheet → **Career Deck › 2. Buat / reset akun admin** → isi email admin itu dan password baru.
     - **Akun yang sebenarnya ingin direset** (misalnya guru BK) masih memakai password lama: reset ulang dari **Admin › Pengguna**; sekarang yang direset pasti akun yang dipilih (nama dan username tampil di konfirmasi dan hasilnya).
     - **Siswa tidak bisa mendaftar** ("NISN ini sudah punya akun" padahal tidak bisa masuk): kini sudah bisa mendaftar; tautan lamanya dirapikan dengan tombol **Tautkan ulang akun siswa** di Pemeriksaan.
- **Dari v1.4.0 ke v1.4.1 + data baru 29 September 2026 + perbaikan database** (database yang sudah berjalan). Ada dua cara; hasil datanya sama:
  - **Cara A — menu 5 (disarankan, tidak ada data yang hilang):** data baru dimasukkan langsung ke spreadsheet yang berjalan, sel demi sel. Isian siswa/guru yang masuk setelah CAREERDECK_DB_3 diunduh tetap aman. Langkah 1–7 di bawah.
  - **Cara B — ganti isi spreadsheet dengan `CAREERDECK_DB_4.xlsx`:** file ini adalah CAREERDECK_DB_3 yang sudah diperbaiki dan diperbarui (semua sheet dan baris lama tetap ada). Hanya aman bila **belum ada aktivitas di aplikasi sejak CAREERDECK_DB_3 diunduh**: buka spreadsheet yang berjalan dan lihat baris paling bawah sheet `AUDIT_LOG` (di CAREERDECK_DB_3: *2026-09-28 19:56:03*), `SESSIONS` (*2026-09-28 21:08:03*), dan `LOG_GERBANG` (*2026-09-28 21:07:25*). Bila ada baris yang lebih baru, pakai Cara A (atau unduh salinan terbaru dan minta dibuatkan ulang). Caranya: buat cadangan (menu *Buat cadangan database sekarang*) → **File › Impor › Upload** → pilih `CAREERDECK_DB_4.xlsx` → *Lokasi impor*: **Ganti spreadsheet** → **Impor data**. File spreadsheet dan Apps Script-nya tetap sama, jadi URL web app tidak berubah. Lanjutkan dengan langkah 2, 6, dan 7 di bawah (langkah 3–5 tidak perlu).
  1. Spreadsheet database → **Career Deck › Buat cadangan database sekarang** (salinan pengaman sebelum data diperbarui).
  2. Editor Apps Script (**Ekstensi › Apps Script**): ganti seluruh isi **`Code.gs`, `Fitur.gs`, `Setup.gs`**, dan file HTML **`index`** dengan file dari paket ini (`Scoring.gs` dan `appsscript.json` tidak berubah).
  3. Klik **+ › Skrip**, beri nama **`PembaruanData`**, hapus isi bawaannya, tempel **seluruh** isi `PembaruanData.gs`, lalu **Simpan**. File ini besar (±83 ribu karakter); pastikan tertempel sampai baris terakhir `}`.
  4. Kembali ke spreadsheet → **muat ulang** halaman → **Career Deck › 5. Terapkan pembaruan data** → baca ringkasan → **OK**. Tunggu 1–3 menit sampai muncul **Pembaruan data selesai**. Yang dikerjakan menu ini:
     - melengkapi struktur seperti menu 1 (kolom `mapel_peminatan` di `PSIKOMETRI`, kolom `input_oleh` di `PRESTASI`/`ALUMNI` dari v1.4.0 bila belum ada, pengaturan `daftar_staf` dan `paket_mapel_peminatan`);
     - menambah 9 kampus, 74 prodi, dan 28 alias nama kampus (kampus yang sudah ada tidak digandakan; bila ID sudah terpakai, diberi nomor berikutnya);
     - mengisi kelas peminatan & mapel paket 110 siswa XII, serta memperbarui profil 62 siswa (mapel TKA, keterangan konsul BK, kampus impian, pilihan jurusan; isian `#ERROR!` dibersihkan);
     - memperbaiki database (sama dengan menu **6. Periksa & perbaiki data**): akun admin `smaitalittihad00@gmail.com` yang disalin manual dengan ID **USR-00002** (sama dengan akun guru BK yang terdaftar lebih dulu) diberi ID baru, status akun `Aktif` dibakukan menjadi `aktif`, tautan SISWA ke akun yang sudah dihapus dikosongkan agar siswa bisa mendaftar lagi, dan ejaan mapel TKA dibakukan;
     - menghitung ulang prediksi semua siswa.
     Setiap isian hanya diganti bila isinya **masih sama dengan database yang dikirim sekolah** (CAREERDECK_DB_3). Isian yang sudah diubah siswa/guru sesudahnya **tidak ditimpa**; daftarnya tampil di laporan (bagian *Dilewati karena sudah diubah di aplikasi*) dan tersimpan lengkap di sheet `IMPOR_LOG`. Mapel TKA 1 dan 2 diperlakukan sebagai pasangan (ditulis bersama atau tidak sama sekali), mapel paket hanya diisi bila kelas peminatan siswa memang paket itu, dan baris siswa yang sudah tidak ada di sheet tidak dibuat ulang. Menu aman dijalankan ulang (penerapan kedua tidak mengubah apa pun); bila hitung ulang terhenti karena batas waktu, datanya sudah tersimpan: cukup tekan **Tarik data** di aplikasi.
  5. Setelah berhasil, **hapus file `PembaruanData.gs`** dari editor Apps Script (klik ⋮ di samping nama file › Hapus). Datanya sudah tersimpan di sheet, dan file itu berisi data siswa.
  6. **Terapkan › Kelola deployment › ✏️ Edit › Versi: Versi baru › Terapkan**. Bila memakai GitHub Pages, unggah `3_github-pages/index.html` yang baru.
  7. Masuk sebagai admin → **Admin › Alat & cadangan**: semua versi **1.4.1** tanpa kotak merah. Buka **Siswa**: filter *Kelas peminatan* muncul dan siswa XII menampilkan paketnya.
- **Kode Apps Script diganti**: tempel semua file baru → **Career Deck › 1. Setup / periksa database** (menambah sheet, kolom, pengaturan, dan akun admin awal yang belum ada tanpa menghapus data) → **Terapkan › Kelola deployment › ✏️ Edit › Versi: Versi baru › Terapkan**. URL `/exec` tetap sama. Menyimpan kode saja tidak mengubah web app; versi baru harus dibuat. Hindari *Deployment baru* karena URL-nya berubah.
- **Dari v1.3.0 ke v1.4.0**:
  1. Di editor Apps Script, ganti seluruh isi **`Code.gs`, `Fitur.gs`, `Setup.gs`**, dan file HTML **`index`** dengan file dari paket ini (`Scoring.gs` dan `appsscript.json` tidak berubah). Simpan.
  2. Pastikan tidak ada file .gs lain selain empat file Career Deck.
  3. Spreadsheet → muat ulang → **Career Deck › 1. Setup / periksa database**. Setup menambah kolom `input_oleh` di sheet `PRESTASI` dan `ALUMNI` (pencatat pengunggah, supaya siswa hanya bisa mengubah unggahannya sendiri) dan membuat akun admin `smaitalittihad00@gmail.com` bila belum ada. Bila muncul *File belum lengkap … versi 1.4.0*, ada file yang belum diganti.
  4. **Terapkan › Kelola deployment › ✏️ Edit › Versi: Versi baru › Terapkan**.
  5. Bila memakai GitHub Pages: unggah `3_github-pages/index.html` baru (URL sudah tertanam).
  6. Masuk sebagai admin → **Admin › Alat & cadangan**: semua versi 1.4.0 tanpa peringatan merah.
- **Dari v1.2.0 ke v1.3.0**: tempel `Code.gs`, `Fitur.gs`, `Setup.gs`, dan `index.html` baru, jalankan **1. Setup / periksa database** (menambah pengaturan `daftar_staf`), lalu **Kelola deployment › Edit › Versi baru**.
- **Dari v1.1.1 ke v1.2.0**: tempel `Code.gs`, `Fitur.gs`, `Setup.gs`, dan `index.html` baru, jalankan Setup (menambah sheet `PENGUMUMAN` dan pengaturan teks gerbang), lalu deploy versi baru.
- **Dari v1.0.0/v1.1.0**: tempel juga `Fitur.gs`, jalankan Setup, lalu jalankan lagi **4. Pasang jadwal otomatis** agar empat jadwal aktif.
- Lencana versi di kanan atas berwarna merah bila versi tampilan dan backend berbeda. Admin › Alat menampilkan versi tiap file Apps Script.

## 9. Pemeriksaan sistem (pengecekan kesalahan otomatis)

Buka **Admin › Pemeriksaan** (admin dan guru BK). Pemeriksaan cepat langsung berjalan saat halaman dibuka (biasanya kurang dari 30 detik).

**Yang diperiksa (45 pemeriksaan dalam 7 kelompok; 46 pada Periksa lengkap)**

| Kelompok | Contoh yang diperiksa |
|---|---|
| Instalasi & jadwal | versi `Code.gs`/`Fitur.gs`/`Scoring.gs`/`Setup.gs`/`index.html` sama; tidak ada file .gs lain yang menimpa program; file `index` ada; semua sheet & kolom database ada (tanpa judul kolom ganda); keempat jadwal otomatis benar-benar berjalan; prediksi dihitung ulang dalam 3 hari terakhir; cadangan terbaru; `PembaruanData.gs` sudah diterapkan; kunci password (pepper) ada. |
| Akun & akses masuk | ID akun unik; NISN/email tidak dipakai dua akun aktif; peran & status dikenali; akun aktif punya password; ada admin aktif; akun siswa tertaut ke NISN yang ada; `SISWA.user_id` menunjuk akun yang benar; siswa yang belum mendaftar (per kelas) dan yang **tidak bisa mendaftar sendiri** karena tanggal lahirnya kosong/salah format; pendaftaran menunggu persetujuan; akun terkunci; permintaan reset yang belum diproses; akun yang harus mengganti password; wali kelas tanpa kelas binaan / kelas tanpa wali; akun orang tua tanpa anak. |
| Data siswa | NISN unik dan 10 digit; status dikenali; nama, kelas, angkatan terisi dan cocok; ringkasan prediksi ada untuk setiap siswa aktif; **siswa yang prediksinya gagal dihitung** (beserta pesan galatnya); persetujuan orang tua. |
| Catatan siswa | ID TO/prestasi/target/konseling/alumni/kalender unik; catatan dengan NISN yang tidak ada; target yang prodinya sudah tidak ada; dua target di satu prioritas; verifikasi & konseling yang lama menunggu; draf rapor yang belum difinalkan. |
| Master & pengaturan | jumlah bobot SNBP & IK = 1, urutan ambang & rasio, format tautan & tanggal; pengaturan bawaan lengkap; ID kampus/prodi unik dan saling cocok; tanggal kalender seleksi valid. |
| Galat tercatat | galat program di server dan galat di perangkat pengguna selama 7 hari, dikelompokkan per pesan dengan **kemungkinan penyebab dan langkahnya**. |
| Uji akses akun | halaman publik terbuka; akun aktif dari setiap peran membuka semua halaman di menunya (beranda, data siswa, rekomendasi, simulasi, konseling, notifikasi, daftar siswa, verifikasi, statistik, laporan kelas, **laporan SAPP siswa**, pengguna, pengaturan, dan seterusnya) dan dipastikan **hanya menerima datanya sendiri** (wali hanya kelas binaannya, skor IQ mentah hanya untuk BK/admin, isi konseling hanya untuk BK/admin). |

**Status**: *Masalah* (merah) — ada yang tidak berfungsi atau pengguna terhalang, perlu segera diperbaiki; *Peringatan* (kuning) — sebaiknya ditindaklanjuti; *Info* (biru) — keadaan yang perlu diketahui; *Lolos* (hijau). Saringan bawaan **Perlu tindakan** hanya menampilkan masalah dan peringatan; tekan **Rincian** untuk melihat akun/siswa/baris yang terkena.

**Periksa lengkap** menguji **setiap** akun aktif dan membuka data **setiap** siswa (termasuk yang belum punya akun, sebagai guru BK). Biasanya 1–4 menit; biarkan halaman terbuka. Uji akses tidak menulis apa pun ke database. Bila sekolah sangat besar dan pemeriksaan terhenti oleh batas waktu Google (6 menit), hasilnya menyebutkannya; tekan **Periksa lengkap** lagi dan pemeriksaan melanjutkan dari akun/siswa berikutnya, bukan mengulang dari awal.

Guru BK melihat semua temuan, tetapi rincian akun admin, kepala sekolah, guru BK lain, dan pendaftaran guru (nama/email) hanya tampil untuk admin — sama dengan *Admin › Pengguna*.

**Perbaikan otomatis** (tombol di kartu temuan; semuanya tidak menghapus data dan tercatat di Audit log):

| Tombol | Yang dikerjakan | Siapa |
|---|---|---|
| Rapikan ID akun ganda | akun yang tercatat paling awal mempertahankan ID; akun lain diberi ID baru beserta data miliknya; pemiliknya cukup masuk lagi | admin, BK |
| Tautkan ulang akun siswa | setiap data siswa dihubungkan ke akun siswa ber-NISN sama, atau dikosongkan agar siswa bisa mendaftar | admin, BK |
| Beri ID baru pada catatan ber-ID ganda/kosong | baris yang disalin manual di sheet diberi ID baru (isi tidak berubah) | admin, BK |
| Hitung ulang semua prediksi | seperti tombol Hitung ulang | admin, BK |
| Bakukan isian status | `Aktif ` → `aktif` di `USERS`/`SISWA` | admin, BK |
| Lengkapi sheet & kolom database | sama dengan menu 1. Setup | admin |
| Pasang ulang jadwal otomatis | sama dengan menu 4 | admin |
| Buat cadangan database sekarang | salinan ke folder Drive `CareerDeck_Backup` | admin |

Temuan yang tidak bisa diperbaiki otomatis (misalnya NISN dobel, tanggal lahir kosong, wali kelas tanpa kelas binaan) selalu disertai langkah perbaikannya: di aplikasi (Ubah data siswa, Admin › Pengguna) atau di sheet yang disebut.

**Salin laporan** menyalin semua temuan sebagai teks, untuk dikirim ke tim IT/pengembang bila ada *galat program*.

**Pemberitahuan otomatis**: setiap pagi (jadwal 05.00) pemeriksaan cepat berjalan sendiri. Bila ada masalah atau peringatan baru, admin menerima notifikasi (ikon lonceng) yang membuka halaman Pemeriksaan; masalah serius juga dikabarkan ke guru BK. Temuan yang belum beres diingatkan lagi setiap 3 hari. Beranda admin dan guru BK menampilkan banner ringkas selama masih ada masalah/peringatan.

**Catatan galat (`LOG_GALAT`)**: galat program di server dan galat tampilan dari perangkat pengguna dicatat otomatis (galat yang sama sekali per jam; maks. 300 galat server dan 100 laporan perangkat per hari, dihitung terpisah; disimpan 30 hari). Angka panjang (mis. NISN/nomor HP) dan alamat email disamarkan sebelum disimpan dari perangkat pengguna. Kesalahan biasa seperti salah password tidak dicatat.

Disarankan: admin membuka Pemeriksaan **seminggu sekali** dan setiap selesai mengedit sheet langsung, serta menjalankan **Periksa lengkap** setelah memperbarui aplikasi, mengimpor siswa baru, atau kenaikan kelas.

---

## 10. Mengelola data

| Sheet | Diisi oleh | Keterangan |
|---|---|---|
| `SISWA` | admin (Impor data › Data siswa), TU, atau guru lewat *Ubah data siswa* | NISN 10 digit (format teks), tanggal lahir `yyyy-mm-dd`, rombel seperti `XII 1`, status `aktif`/`lulus`/`pindah`/`keluar` (selain `aktif`, siswa tidak tampil di daftar & statistik). |
| `RINGKASAN_RAPOR` | wali kelas/BK lewat Impor data, atau *Hitung ringkasan rapor* dari leger | satu baris per siswa per semester; status `draft` (belum dipakai), `final` (dipakai), `arsip` (versi lama). Kolom `rata_angkatan` = rata-rata kumulatif mapel angkatan sampai semester itu (seperti SAPP). |
| `NILAI_MAPEL` | wali kelas/BK/admin lewat *Impor data › Nilai per mapel* | leger: satu baris per siswa per semester, satu kolom per mapel (`pai`, `quran`, `pkn`, `bin`, `mtk`, `bing`, …, `kwu`, sesuai `mapel_id` di `MASTER_MAPEL`), ditambah `jumlah`, `n_mapel`, `rata`, `rata_angkatan` (rata-rata mapel yang ikut peringkat angkatan) yang dihitung aplikasi. Mapel yang `ikut_rank_angkatan = tidak` di `MASTER_MAPEL` (Budaya Melayu, Al-Qur'an) tidak masuk rata-rata angkatan. |
| `HASIL_TO` | siswa (diverifikasi wali) atau impor massal staf | satu baris per subtes; isi `tanggal` agar proyeksi akurat. `input_oleh` = akun pengunggah (jangan diubah manual). |
| `PRESTASI`, `ALUMNI` | siswa (diverifikasi wali) atau guru | `input_oleh` = akun pengunggah; kosong = data sekolah (kecuali baris lama yang masih menunggu). Baris berstatus `dihapus` tidak dipakai dan tidak tampil. |
| `PSIKOMETRI` | guru BK lewat **Psikotes & narasi › Tabel psikotes**, formulir psikometri, atau *Impor data › Psikogram* | `peminatan` = kelas peminatan/paket (`Kesehatan`, `Soshum`, `Teknik`, atau `Kedinasan`); `mapel_peminatan` = mapel paket dipisah koma; 21 kolom psikogram skala 1–6: `bp_*` (kemampuan berpikir), `kp_*` (kepribadian), `sk_*` (sikap kerja). Baris terakhir per siswa yang dipakai aplikasi. |
| `PROFIL_KARIER` | siswa, orang tua, wali, BK lewat menu Profil | `mapel_tka_1`/`mapel_tka_2` = mapel pilihan TKA (nama resmi, mis. *Matematika Tingkat Lanjut*, *PPKn*). |
| `KONSELING`, `NOTIFIKASI`, `PERMINTAAN_RESET`, `LOG_GALAT` | aplikasi | tidak perlu diedit manual. `LOG_GALAT` = catatan galat untuk Admin › Pemeriksaan. |
| `PENGUMUMAN` | admin & guru BK lewat Admin › Halaman depan | pengumuman di halaman gerbang. |
| `REKOMENDASI_BK` | guru BK & admin lewat **Psikotes & narasi › Narasi rekomendasi**, kartu *Rekomendasi guru BK*, atau *Impor data › Rekomendasi BK* | satu baris per siswa: `narasi` (rekomendasi guru BK berupa paragraf tentang perkembangan ananda; baris baru di dalam sel = pemisah paragraf), `jurusan_1..3`, `kampus_1..3`, `prodi_id_1..3` (tautan ke katalog, diisi otomatis), `rumpun`, `alasan`, `sumber`, `tanggal`, `guru_bk`. Bila diedit langsung di sheet, kosongkan `prodi_id_*` yang tidak lagi cocok; di sel Google Sheets, baris baru diketik dengan Ctrl+Enter. |
| `MASTER_PRODI` | BK | `pg_min`/`pg_max` atau `skor_estimasi`, `nilai_rapor_min` (PTS), `ukt_min`/`ukt_max`. |
| `KALENDER_SELEKSI` | admin & guru BK lewat Admin › Kalender seleksi | jadwal seleksi di halaman gerbang dan beranda siswa. |
| `MASTER_PT`, `MASTER_BEASISWA`, `SYARAT_KEDINASAN`, `AMBANG_SKD` | BK tiap tahun | perbarui langsung di spreadsheet, lalu *Tarik data*. |
| `SETTINGS` | admin (Admin › Pengaturan); teks & tautan gerbang juga guru BK | ambang label, bobot, kuota eligible, batas target, tautan pintu gerbang, kontak bantuan, `daftar_staf`, `wajib_persetujuan_ortu`, `email_ringkasan`, `backup_simpan`, `min_sampel_alumni`, `paket_mapel_peminatan`, serta kop & tanda tangan laporan SAPP: `nama_yayasan`, `nama_sekolah_kop`, `alamat_sekolah`, `kepala_sekolah`, `kota_laporan`. |
| `AUDIT_LOG` | aplikasi | jejak semua perubahan penting; dilihat di Admin › Audit log. |

Isian yang diketik atau ditempel langsung ke sel spreadsheet langsung terbaca aplikasi (cache sheet itu ikut diperbarui). Yang **tidak** terdeteksi otomatis: menghapus/menyisipkan baris atau kolom, **File › Impor**, dan perubahan oleh skrip atau add-on lain — setelah itu tekan **Tarik data** di aplikasi (atau menu spreadsheet **Career Deck › Segarkan cache**); tanpa itu, aplikasi baru melihat perubahan paling lambat 10 menit kemudian. Ringkasan prediksi di daftar siswa dan statistik diperbarui setelah *Tarik data* atau jadwal malam.

**Data baru dalam jumlah besar dari BK** (misalnya file profil/paket peminatan angkatan berikutnya atau database universitas versi baru) sebaiknya tidak ditempel manual ke sheet. Kirimkan file sumbernya bersama salinan database terbaru (*File › Download › Microsoft Excel*) agar dibuatkan `PembaruanData.gs` baru, yang diterapkan dengan menu **5. Terapkan pembaruan data** tanpa menimpa isian siswa. Jangan mengganti database yang berjalan dengan file .xlsx baru.

### Kalender kerja tahunan yang disarankan

| Waktu | Kegiatan di Career Deck |
|---|---|
| Juli (awal tahun ajaran) | Admin › Tahun ajaran (kenaikan kelas) → impor siswa kelas X → perbarui kelas binaan wali. |
| Agustus–Oktober | Siswa XII menetapkan target sebelum `batas_target`; BK mengisi psikometri; TO rutin dicatat/diimpor. |
| Desember & Juni | Tempel leger nilai per mapel semester itu → *Hitung ringkasan rapor* (atau impor rapor SAPP) → finalkan per kelas → unduh/cetak laporan SAPP. |
| Januari–Februari | Checklist SNBP & PDSS; perbarui jadwal resmi di Admin › Kalender seleksi dan pasang pengumuman di Halaman depan. |
| Maret–Agustus | Siswa melapor hasil setiap pengumuman; wali memverifikasi. |
| Agustus | BK meninjau menu Alumni (kalibrasi) dan menyesuaikan pengaturan peluang untuk angkatan berikutnya. |

---

## 11. Temuan data yang perlu diperhatikan

1. **Kategori IQ di PROFIL SISWA A15 tidak konsisten dengan angka IQ-nya.** IQ tidak dipakai dalam perhitungan (`kk_proksi_iq = tidak`), dan angka IQ hanya terlihat oleh BK/admin.
2. **Skala skor TO sekolah (rata-rata ±250–610) lebih rendah dari rentang passing grade (560–825).** Bila TO sekolah memakai skala berbeda dari UTBK, label SNBT cenderung terlalu pesimis. Kalibrasi lewat `to_faktor_a` dan `to_faktor_b` setelah dibandingkan dengan hasil UTBK alumni.
3. **Tanggal TO dari SAPP kosong.** Untuk proyeksi, TO terakhir dianggap tanggal `asumsi_tanggal_to_terakhir` dengan jarak `interval_minggu_to`. Guru kini bisa mengisi tanggal TO hasil impor lewat *Ubah*.
4. **Jadwal SNPMB, PMDK-PN, dan kedinasan 2027 masih estimasi.** Perbarui di **Admin › Kalender seleksi** saat pengumuman resmi terbit.
5. **Batas eligible SNBP 40%** mengikuti aturan SAPP sekolah; sesuaikan `kuota_eligible_persen` bila berbeda.
6. **Nama kampus di data PROFIL diketik bebas.** 67 target draf berhasil dicocokkan otomatis; pilihan lain perlu dikonfirmasi siswa atau BK.
7. **NISN angkatan A16 kehilangan angka 0 di depan** pada file sumber; impor otomatis menambahkan 0 hingga 10 digit.
8. **Akmil/AAL/AAU/Akpol tidak lewat SSCASN**, dan batas usia/tinggi tiap sekolah kedinasan perlu diisi BK setiap tahun di `SYARAT_KEDINASAN`.
9. **Kolom `ukt_min`/`ukt_max` di MASTER_PRODI masih kosong.** Dimensi Biaya sementara memakai kesanggupan biaya keluarga saja.
10. **Data alumni belum ada.** Bila BK punya rekap hasil alumni A14, masukkan ke sheet `ALUMNI` dengan `status_verif = terverifikasi`, lalu *Tarik data*.
11. **NISN dua siswa XII berbeda antara data TU dan file BK** (NIS kedua siswa tidak dicantumkan di salinan ini; lihat panduan di paket v1.5.1. NISN mereka di *PROFIL SISWA* dan *Mapel Peminatan* tidak sama dengan NISN di *DATA SISWA TU*). Aplikasi memakai NISN dari data TU, dan siswa mendaftar akun dengan NISN itu. Mohon dicek ke TU/Dapodik; bila NISN TU yang keliru, perbaiki di semua sheet yang memuat NISN tersebut lalu tekan *Tarik data*.
12. **File *Mapel Peminatan Kelas XII*:** dua baris (XII 2 dan XII 4) memakai NIS/NISN yang tidak ada di data TU dan satu baris (XII 1) tanpa NIS/NISN; ketiganya dicocokkan lewat nama dan kelas. Paket *Teknikl* dibaca sebagai *Teknik*.
13. **Kolom KELAS PEMINATAN di PROFIL lama** kadang berisi nama kampus (mis. *IPB*, *KING FAHD'*). Isian kampus impian itu dipertahankan walaupun di file baru kolom tersebut sudah berisi paket peminatan.
14. **Prodi vokasi baru** (nama berakhiran *(D3, …)* / *(D4, …)*) tercatat berjenjang D3/D4; rentang passing grade-nya indikatif seperti data sebelumnya.
15. **ID akun ganda di `USERS`.** Baris akun admin `smaitalittihad00@gmail.com` disalin manual ke sheet dengan ID **USR-00002**, padahal ID itu sudah dipakai akun guru BK yang mendaftar 25 Sep 2026. Akibatnya, saat guru BK itu masuk, aplikasi bisa membacanya sebagai akun admin (dan pengubahan password bisa mengenai akun yang salah). Diperbaiki: akun admin mendapat ID baru (**USR-00138** pada CAREERDECK_DB_4). Jangan menyalin baris akun dari file lain; buat akun lewat aplikasi atau menu 2.
16. **Dua akun guru BK berstatus `Aktif` (huruf besar)**, tampaknya disetujui dengan mengetik langsung di sheet. Dibakukan menjadi `aktif`. Setujui pendaftaran guru lewat menu **Verifikasi** di aplikasi.
17. **Satu siswa XI 4** (NISN-nya tidak dicantumkan di salinan ini) tercatat punya akun USR-00082, tetapi baris akunnya sudah tidak ada di `USERS`, sehingga ia tidak bisa masuk maupun mendaftar ulang. Tautannya dikosongkan; minta siswa tersebut mendaftar akun lagi.

## 12. Keamanan dan privasi

- Password disimpan sebagai hash SHA-256 bergaram + pepper (64 putaran). Sesi berlaku 8 jam; akun terkunci 15 menit setelah 5 kali salah password.
- Sesi terikat pada akun yang tepat (ID **dan** username) dan berakhir saat password direset, akun dinonaktifkan, atau ID akunnya dirapikan; mengganti password sendiri mengakhiri sesi di perangkat lain. Password hasil reset guru/admin wajib diganti pemiliknya sebelum menu lain bisa dipakai.
- Setiap operasi akun oleh staf (reset, ubah status, ubah akun) memakai baris akun yang dikonfirmasi di layar (ID + username); ID ganda tidak pernah "ditebak".
- Uji akses di Pemeriksaan sistem menjalankan halaman setiap akun tanpa menulis data, dan hasilnya hanya untuk admin & guru BK. Catatan galat dari perangkat pengguna disamarkan (angka panjang & email) sebelum disimpan.
- Hak akses diperiksa di server untuk setiap permintaan, bukan hanya di tampilan. Siswa hanya bisa mengubah/menghapus unggahannya sendiri; wali kelas hanya siswa kelas binaannya; orang tua dan kepala sekolah tidak bisa mengubah data TO, prestasi, laporan, maupun data sekolah siswa.
- Perubahan oleh siswa atas data terverifikasi kembali ke antrean verifikasi dan wali kelas diberi tahu; perubahan oleh guru langsung terverifikasi dan siswa diberi tahu. Semua tercatat di `AUDIT_LOG` (nilai lama → baru). Data yang dihapus tidak dibuang dari sheet (status `dihapus`), sehingga masih bisa ditelusuri.
- Alamat dan nomor HP orang tua dari data TU tidak diimpor. Catatan bimbingan bisa ditandai privat (hanya BK & admin). Isi pesan konseling hanya untuk BK & admin.
- Reset password tidak pernah dikirim otomatis: selalu diberikan langsung oleh wali kelas/BK setelah memastikan pemilik akun.
- Pendaftaran akun guru membutuhkan kode verifikasi email dan persetujuan admin; peran admin tidak bisa didaftarkan sendiri.
- Akun admin awal hanya disimpan sebagai hash di `Setup.gs` dan database (tanpa password asli); masuk pertama kali langsung diminta mengganti password. File `Setup.gs` hanya bisa dilihat editor proyek Apps Script.
- Cadangan otomatis setiap malam (14 salinan harian) + salinan manual + salinan sebelum kenaikan kelas di folder Drive `CareerDeck_Backup`.
- Email ringkasan mingguan hanya dikirim ke akun staf. Matikan dengan `email_ringkasan = tidak`.
- Prediksi adalah alat bantu konseling berbasis data sekolah dan estimasi, **bukan jaminan kelulusan**.

## 13. Batasan Apps Script

- Sejak v1.5.0 sebagian besar halaman diproses server dalam ±0,3–1 detik karena isi sheet diambil dari cache bersama; pembukaan pertama sesudah data berubah ±2–3 detik. Ditambah jeda jaringan/Apps Script ±0,5–1,5 detik. *Tarik data* oleh guru BK/admin (hitung ulang semua siswa) lebih lama, biasanya kurang dari satu menit.
- Laporan SAPP sekelas disusun bertahap (6 siswa per permintaan, 2 permintaan bersamaan) sehingga tidak terhenti batas waktu Apps Script; bilah kemajuan menunjukkan prosesnya, biasanya kurang dari satu menit per kelas. File Word disusun di browser (umumnya kurang dari 1 detik per siswa; ±0,6–0,8 MB per siswa, jadi satu kelas 30 siswa ±18–24 MB), sehingga tidak memakai kuota Apps Script. Untuk dikirim lewat email, unduh per siswa.
- Batas yang paling terasa adalah jumlah eksekusi bersamaan, jadi saat banyak siswa membuka aplikasi pada menit yang sama halaman bisa sedikit lebih lambat.
- Hitung ulang 333 siswa dan kenaikan kelas selesai dalam kurang dari satu menit (batas satu eksekusi 6 menit). Impor maksimal 1.500 baris rapor / 3.000 baris TO / 2.000 siswa / 2.000 baris leger nilai sekali tempel.
- Email: akun Gmail biasa dapat mengirim ±100 email per hari, akun Workspace ±1.500.
- Unggah bukti TO/prestasi maksimal 2 MB (PDF/JPG/PNG), tersimpan di folder Drive `CareerDeck_Bukti`. Bukti lama yang diganti saat *Ubah* tetap tersimpan di folder itu.

## 14. Pemecahan masalah

| Pesan / gejala | Penyebab & solusi |
|---|---|
| Alamat aplikasi (bit.ly atau `/exec`) malah membuka halaman **login Google** | Akses deployment bukan *Siapa saja*. **Terapkan › Kelola deployment › ✏️ Edit › Yang memiliki akses: Siapa saja › Versi baru › Terapkan**. Bila pilihan itu tidak ada, admin Google Workspace sekolah membatasinya. |
| Halaman terus *Memuat…* atau muncul *Server terlalu lama menjawab* | Tekan **Coba lagi** / **Muat ulang halaman**. Bila membuka dari URL Apps Script dan browser masuk ke beberapa akun Google, buka di **jendela Samaran/Incognito** atau keluar dulu dari akun Google lain. Bila sering terjadi pada semua pengguna, buka **Admin › Pemeriksaan**: setiap permintaan yang melewati batas waktu tercatat di *Galat tercatat* (`WAKTU_HABIS: …`). |
| Laporan SAPP terpotong atau ukuran kertas tidak sesuai saat dicetak | Pilih kertas yang sama di aplikasi dan di printer; di jendela cetak biarkan *Margin: Bawaan* dan *Skala: 100%* (jangan *Sesuaikan dengan halaman*). Pakai Chrome atau Edge terbaru. |
| Tanda tangan kepala sekolah kosong di laporan | Isi pengaturan `kepala_sekolah` di **Admin › Pengaturan**. |
| Tombol **Unduh Word** tidak menghasilkan file | Tunggu sampai laporan siswa itu selesai disusun (tombol aktif). Periksa folder *Unduhan* dan izin unduhan browser (Chrome: ikon unduhan di kanan atas; bila diminta *Izinkan beberapa unduhan*, pilih Izinkan). Di iPhone/iPad pakai Safari atau Chrome terbaru, lalu buka file dari aplikasi *File*. Pratinjau demo yang dibuka sebagai tautan memang tidak bisa mengunduh; aplikasi sekolah bisa. |
| File Word: grafik *Belum ada data* atau tabel kosong | Data bagian itu belum ada (mis. leger nilai per mapel belum ditempel, belum ada TO/IELTS terverifikasi, psikogram belum diisi). Lengkapi datanya, lalu susun ulang laporan. |
| File Word tampak berbeda di Google Docs/WPS | Format disusun untuk Microsoft Word (A4, Arial). Google Docs dan WPS bisa sedikit menggeser jarak baris; isi dan angka tetap sama. Untuk hasil cetak yang paling persis, pakai Word atau tombol Cetak / PDF. |
| Tabel psikotes: tombol **Simpan perubahan** menolak dengan pesan *Perbaiki dulu … sel bertanda merah* | Ada nilai di luar batas (mis. psikogram 7, skor minat 120, MBTI salah ketik). Arahkan kursor ke sel merah untuk melihat keterangannya, perbaiki, lalu simpan lagi. |
| Tabel psikotes: hasil tempel bergeser kolom | Blok yang ditempel harus berurutan sama dengan kolom yang **sedang tampil**. Pilih saringan kelompok kolom yang sesuai (mis. *Kemampuan berpikir*) atau tempel ulang mulai dari sel yang benar; **Batalkan perubahan** mengembalikan semuanya sebelum disimpan. |
| Muncul pertanyaan *Tinggalkan halaman ini?* | Ada isian tabel psikotes/narasi yang belum disimpan. Pilih **Batal** lalu simpan dulu, atau **Tinggalkan tanpa menyimpan** bila memang ingin membuang perubahan. |
| Narasi tidak bisa lebih panjang | Batasnya 3.000 karakter (±450 kata) per siswa agar laporan tetap ringkas; penghitung di bawah kotak menunjukkan sisanya. |
| Impor leger: *Kolom mata pelajaran tidak ditemukan* | Baris pertama tempelan harus berisi judul kolom (nama mapel seperti di leger). Pastikan baris judul ikut disalin. |
| Impor leger: kolom mapel tercantum di *Diabaikan* | Judul kolom itu tidak dikenali (atau mapel yang sama muncul dua kali). Ganti judulnya dengan nama mapel di `MASTER_MAPEL`, mis. *Matematika Tingkat Lanjut* atau *MTK TL*. |
| Hitung ringkasan rapor: banyak siswa *berbeda dengan final* | Biasanya leger belum lengkap (ada kelas/semester yang belum ditempel) atau ada nilai yang salah ketik. Periksa kotak cakupan di atas tabel; simpan sebagai draf hanya bila hasilnya sudah sesuai. |
| Impor rekomendasi BK: *Siswa tidak ditemukan — pilih dari daftar* | Nama di rekap berbeda jauh atau ada nama kembar: pilih siswa yang benar di kolom *Dicocokkan dengan*, atau tambahkan kolom NISN/NIS di rekap. |
| Ada yang tidak berfungsi, tetapi tidak jelas penyebabnya | Buka **Admin › Pemeriksaan → Periksa lengkap**. Setiap temuan menyebut penyebab, akun/siswa yang terkena, dan langkah perbaikannya; tekan tombol perbaikan bila ada, atau **Salin laporan** untuk dikirim ke pengembang. |
| Setelah pembaruan v1.4.2 semua pengguna keluar | Disengaja (sekali saja): sesi versi lama tidak bisa dipastikan pemiliknya. Masuk lagi seperti biasa. |
| Setelah masuk, langsung diminta *Buat password baru* | Akun memakai password sementara (hasil reset guru/admin atau password awal). Isi password sementara itu di kolom pertama, lalu password baru dua kali; semua menu terbuka setelah disimpan. |
| Reset password dulu sempat mengganti password akun lain | Diperbaiki di v1.4.2 (lihat bagian 8 langkah 8 untuk pemulihan). Konfirmasi dan hasil reset kini selalu menyebut nama & username akun yang direset. |
| Siswa: halaman Target menampilkan *Perlu dipilih ulang* | Prodi target itu sudah dihapus dari katalog kampus. Tekan *Pilih prodi lain* (target lama otomatis diganti) atau *Hapus target*. |
| Kotak *Pemeriksaan sistem: … masalah* di beranda admin | Buka banner itu (Admin › Pemeriksaan) dan ikuti saran di setiap temuan. |
| *File belum lengkap* saat menjalankan Setup atau menu 5 (misalnya *Fitur.gs versi 1.4.1 (yang terpasang: 1.4.0)*) | Ada file yang belum ditempel atau belum diganti ke versi baru. Tempel ulang file yang disebut, simpan, jalankan lagi. |
| Kotak merah *Perlu diperbaiki di Apps Script* di Admin › Alat | Ada file .gs versi lama atau fungsi `doGet`/`doPost` lain di proyek (biasanya file bawaan `Kode.gs` atau salinan lama). Hapus file .gs selain empat file Career Deck, simpan, lalu buat versi deployment baru. |
| Tidak bisa masuk dengan akun admin baru | Password awal membedakan huruf besar-kecil. Pastikan Setup v1.4.0 sudah dijalankan dan deployment versi baru sudah dibuat. Bila tetap gagal, pakai menu **2. Buat / reset akun admin** untuk email tersebut. |
| Tombol Ubah/Hapus tidak muncul di akun siswa | Tombol hanya ada pada data yang diunggah siswa itu sendiri; data sekolah diperbaiki wali kelas/BK. Pastikan Setup v1.4.0 sudah dijalankan (kolom `input_oleh`). |
| Data yang diketik di spreadsheet belum tampil | Tekan **Tarik data** di bilah atas aplikasi, lalu buka ulang halamannya (diperlukan terutama setelah *File › Impor* atau salin-tempel dari file lain, dan agar prediksi dihitung ulang). |
| Menu *5. Terapkan pembaruan data* tidak ada | `Setup.gs` belum versi 1.4.1 atau spreadsheet belum dimuat ulang setelah menyimpan kode. |
| *Belum ada data pembaruan* | File `PembaruanData.gs` belum ditambahkan (atau namanya salah/belum disimpan). Tambahkan lewat **+ › Skrip**, tempel seluruh isinya, simpan. |
| *SyntaxError* / galat saat menyimpan `PembaruanData.gs` | Isinya terpotong saat ditempel. Hapus isi file, salin ulang **seluruh** isi dari paket (baris pertama `/**`, baris terakhir `}`), simpan. |
| Laporan pembaruan menyebut isian *Dilewati* | Isian itu sudah diubah siswa/guru di aplikasi setelah database dikirim; nilai di aplikasi dipertahankan. Bila nilai dari file BK yang benar, ubah lewat aplikasi (Profil siswa / formulir psikometri). |
| Admin › Alat: *PembaruanData.gs … belum diterapkan* | Jalankan **Career Deck › 5. Terapkan pembaruan data** dari spreadsheet, lalu hapus file tersebut. |
| Masuk dengan satu akun tetapi nama/peran yang tampil milik akun lain | Ada dua akun dengan `user_id` sama di sheet `USERS` (biasanya karena baris akun disalin manual). Jalankan **Career Deck › 6. Periksa & perbaiki data**, lalu kedua pemilik akun masuk lagi. |
| Siswa tidak bisa mendaftar: *NISN ini sudah punya akun*, padahal tidak bisa masuk | Akun siswa itu terhapus dari `USERS` tetapi tautannya masih ada di `SISWA`. Jalankan **6. Periksa & perbaiki data**, lalu siswa mendaftar lagi. |
| Kode verifikasi pendaftaran guru tidak datang | Periksa folder spam, tunggu beberapa menit, lalu *Kirim ulang kode*. Bila tetap gagal, admin membuatkan akun lewat **Admin › Pengguna › Tambah staf**. |
| *Kode salah* padahal kode dari email sudah benar | Kode hanya berlaku di halaman tempat formulir diisi (dan hanya kode terbaru). |
| *Akun menunggu persetujuan admin sekolah* | Admin membuka menu **Verifikasi** › *Tinjau & setujui*. |
| *Exception: File HTML dengan nama index tidak ditemukan* (atau halaman "Career Deck belum lengkap") | Buat file **+ › HTML** bernama `index`, tempel isi `index.html`, simpan, lalu **Kelola deployment › ✏️ › Versi baru**. |
| Mengecek deployment | Masuk sebagai admin → **Admin › Alat & cadangan**: index.html, backend, dan keempat file Apps Script harus 1.5.0 tanpa kotak merah. Bisa juga dari spreadsheet: **Career Deck › Tentang & diagnostik**. |
| *Server tidak mengembalikan data* / *Tidak dapat terhubung ke server* (GitHub Pages) | Akses deployment harus **Siapa saja**; URL di baris `CAREERDECK_API_URL` harus sama dengan URL `/exec` deployment yang aktif (berubah bila membuat *Deployment baru*). |
| *Versi aplikasi dan backend berbeda* | Deploy versi baru Apps Script atau perbarui index.html (lencana versi merah). |
| *Struktur database belum lengkap* | Jalankan **Career Deck › 1. Setup / periksa database**. |
| *Sesi berakhir* | Masuk lagi (sesi 8 jam, atau password direset). |
| *Akun terkunci* | Tunggu 15 menit atau minta reset password. |
| *Fitur ini terbuka setelah orang tua menyetujui…* | `wajib_persetujuan_ortu = ya`; orang tua menekan *Saya setuju* atau wali kelas mencentang persetujuan di Profil siswa. |
| Menu Career Deck tidak muncul | Muat ulang spreadsheet; pastikan `Setup.gs` tersimpan. |
| Tabel siswa kosong | Tekan **Tarik data** dari beranda BK/admin. |
| Email ringkasan tidak datang | Periksa `email_ringkasan = ya`, email akun staf terisi, jadwal Senin terpasang, dan folder spam. |
| Cadangan gagal | Jalankan menu *Buat cadangan database sekarang* sekali dari spreadsheet untuk memberi izin Drive. |

## 15. Demo

Buka `4_demo/CareerDeck_demo.html` di Chrome/Edge (bisa offline) atau tautan demo yang dikirim. Seluruh backend berjalan di browser dengan 44 siswa dan 33 alumni **fiktif** (data kampus/prodi asli, termasuk tambahan LENGKAP 2). Yang bisa dicoba di v1.5.1:
- **Guru BK** → **Psikotes & narasi** → *Tabel psikotes* kelas XII 1: ketik nilai, tekan Enter, coba nilai 7 (sel merah), tempel blok dari spreadsheet, **Simpan perubahan**; tab *Narasi rekomendasi*: tulis narasi siswa lalu **Simpan**; buka *Laporan SAPP* siswa itu untuk melihat narasi dan rincian psikotes.

Yang bisa dicoba di v1.5.0:
- **Wali kelas** → beranda → *Laporan SAPP XII 1*: laporan format sekolah per siswa per lembar, ganti kertas A4/F4/Letter dan bolak-balik, *Pilih siswa*, **Unduh Word** per siswa / sekelas / terpilih (bila file demo dibuka langsung di Chrome/Edge; cetak dimatikan di demo);
- **Wali kelas** → *Impor data › Nilai per mapel*: *Salin template*, tempel beberapa baris leger, *Periksa* → *Simpan*; lalu *Siswa* → pilih siswa → tab *Akademik* (tabel nilai per mapel);
- **Guru BK** → *Impor data › Nilai per mapel* → *Hitung ringkasan rapor* (semester 4, angkatan A15); *Impor data › Psikogram*; *Siswa* → pilih siswa → *Profil* → *Psikogram (skala 1–6)*;
- **Guru BK** → *Impor data › Rekomendasi BK*: *Salin template*, tempel beberapa baris, *Periksa* → pratinjau pencocokan; *Siswa* → pilih siswa → tab *Target* → kartu *Rekomendasi guru BK* → *Ubah*;
- **Siswa** → *Target* (rekomendasi guru BK) dan menu *Laporan*.

Yang bisa dicoba di v1.4.2:
- **Admin** → *Admin › Pemeriksaan*: pemeriksaan cepat dan **Periksa lengkap** (setiap akun demo diuji), tombol **Buat cadangan database sekarang** pada peringatan cadangan, saringan *Perlu tindakan / Semua*, *Salin laporan*;
- **Wali kelas** → *Akun siswa* → **Reset** pada siswa → keluar → masuk sebagai siswa itu dengan password sementara: aplikasi meminta password baru dulu, lalu semua menu terbuka;
- tampilan HP: *Admin › Pengguna* berupa kartu dengan tombol aksi yang langsung terlihat.

Yang bisa dicoba dari v1.4.1:
- **Siswa** → *Profil*: kelas peminatan & mapel paket, saran mapel TKA resmi;
- **Guru BK** → *Siswa*: filter **Kelas peminatan**; pilih siswa → *Profil* → formulir psikometri: pilih paket, mapel terisi otomatis;
- masuk sebagai **Siswa** → *Tes & TO* / *Prestasi* / *Hasil seleksi*: tombol **Ubah** dan **Hapus** pada data yang diunggah siswa, tanpa tombol pada data sekolah;
- masuk sebagai **Wali kelas** → *Verifikasi*: tombol **Ubah** di setiap kartu; *Siswa* → pilih siswa → *Profil* → **Ubah data siswa**; tombol **Tarik data** di bilah atas.

Gunakan bilah kuning di atas untuk berganti peran (password semua akun demo: `demo1234`). Perubahan hilang saat halaman ditutup; cetak dan email tidak aktif di demo.
