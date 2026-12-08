/**
 * Career Deck — Setup.gs
 * Menu spreadsheet, pembuatan/pemeriksaan struktur database, akun admin, dan jadwal otomatis.
 * Jalankan dari spreadsheet: menu "Career Deck".
 */
var SETUP_VERSION_ = '1.8.0';   // harus sama dengan CD_VERSION di Code.gs
var SCHEMA_ = {
 "SETTINGS": [
  "key",
  "value",
  "keterangan"
 ],
 "USERS": [
  "user_id",
  "role",
  "username",
  "email",
  "nama",
  "password_hash",
  "salt",
  "status",
  "gagal_login",
  "terkunci_sampai",
  "ref_id",
  "kelas_binaan",
  "created_at",
  "last_login",
  "sesi_sejak",
  "wajib_ganti"
 ],
 "SESSIONS": [
  "token",
  "user_id",
  "username",
  "created_at",
  "expired_at"
 ],
 "PARENT_LINK": [
  "parent_user_id",
  "nisn",
  "kode",
  "kode_kedaluwarsa",
  "status",
  "created_at",
  "dibuat_oleh"
 ],
 "SISWA": [
  "nisn",
  "nis",
  "nama",
  "jk",
  "tgl_lahir",
  "tempat_lahir",
  "kelas",
  "rombel",
  "angkatan",
  "asal_smp",
  "kabupaten_kota",
  "wali_kelas",
  "status",
  "user_id",
  "persetujuan_ortu",
  "no_hp",
  "email"
 ],
 "PROFIL_KARIER": [
  "nisn",
  "kategori_tujuan",
  "minat",
  "cita_cita",
  "pilihan_utama_teks",
  "cadangan_1_teks",
  "cadangan_2_teks",
  "kampus_impian_teks",
  "mapel_tka_1",
  "mapel_tka_2",
  "kesanggupan_biaya",
  "batas_ukt",
  "geografis",
  "kesesuaian_ortu",
  "konsul_bk",
  "updated_at",
  "sumber"
 ],
 "PSIKOMETRI": [
  "nisn",
  "tanggal",
  "iq_1",
  "iq_2",
  "kategori_iq",
  "rekom_teks",
  "peminatan",
  "mbti",
  "r",
  "i",
  "a",
  "s",
  "e",
  "c",
  "kode_riasec",
  "verbal",
  "numerik",
  "logika",
  "spasial",
  "sumber",
  "mapel_peminatan",
  "bp_taraf_kecerdasan",
  "bp_daya_tangkap",
  "bp_konsep",
  "bp_kritis",
  "bp_analisa",
  "bp_solusi",
  "bp_logika",
  "bp_ruang",
  "bp_ingat",
  "bp_fleksibel",
  "kp_sosial",
  "kp_adaptasi",
  "kp_pd",
  "kp_emosi",
  "kp_mandiri",
  "sk_prestasi",
  "sk_tekun",
  "sk_manajemen",
  "sk_tanggung_jawab",
  "sk_produktif",
  "sk_cara_kerja"
 ],
 "KESIAPAN_NONAKADEMIK": [
  "nisn",
  "tinggi",
  "berat",
  "buta_warna",
  "lari_12_menit",
  "pushup",
  "situp",
  "catatan",
  "tanggal"
 ],
 "RINGKASAN_RAPOR": [
  "nisn",
  "semester",
  "jumlah_nilai",
  "rata_kelas",
  "rank_kelas",
  "n_kelas",
  "rata_angkatan",
  "rank_angkatan",
  "n_angkatan",
  "batas_eligible",
  "sumber",
  "status"
 ],
 "NILAI_RAPOR": [
  "nisn",
  "semester",
  "mapel_id",
  "nilai",
  "status",
  "input_oleh",
  "updated_at"
 ],
 "MASTER_MAPEL": [
  "mapel_id",
  "nama_mapel",
  "kelompok",
  "ikut_rank_angkatan"
 ],
 "MAPEL_PENDUKUNG": [
  "prodi_id",
  "mapel_id"
 ],
 "STRUKTUR_TES": [
  "jenis_tes",
  "kode",
  "subtes",
  "skor_min",
  "skor_max",
  "urutan",
  "agregasi"
 ],
 "HASIL_TO": [
  "to_id",
  "nisn",
  "jenis_tes",
  "to_ke",
  "nama_to",
  "tanggal",
  "subtes",
  "skor",
  "penyelenggara",
  "status_verif",
  "input_oleh",
  "bukti_url",
  "created_at",
  "catatan"
 ],
 "TARGET_TES": [
  "nisn",
  "jenis_tes",
  "subtes",
  "target_skor",
  "sumber",
  "updated_at"
 ],
 "IELTS_SIM": [
  "nisn",
  "simulasi_ke",
  "listening",
  "reading",
  "writing",
  "speaking",
  "overall",
  "tanggal",
  "sumber"
 ],
 "MASTER_PT": [
  "pt_id",
  "nama",
  "singkatan",
  "kategori",
  "status_pt",
  "instansi",
  "provinsi",
  "kota",
  "pulau",
  "jalur_masuk",
  "timeline",
  "persyaratan",
  "link_info",
  "catatan_bk",
  "status",
  "tahun_data",
  "sumber",
  "tgl_update"
 ],
 "MASTER_PRODI": [
  "prodi_id",
  "pt_id",
  "nama_prodi",
  "jenjang",
  "rumpun",
  "peminatan",
  "rumpun_besar",
  "kode_riasec",
  "riasec_sumber",
  "profil_kognitif",
  "pg_min",
  "pg_max",
  "skor_estimasi",
  "skor_estimasi_sumber",
  "nilai_rapor_min",
  "ukt_min",
  "ukt_max",
  "syarat_tags",
  "status"
 ],
 "MASTER_KETATAN": [
  "prodi_id",
  "tahun",
  "jalur",
  "daya_tampung",
  "peminat",
  "sumber"
 ],
 "MASTER_JALUR": [
  "kode",
  "nama",
  "kategori",
  "basis",
  "kode_dokumen",
  "urutan"
 ],
 "SYARAT_KEDINASAN": [
  "pt_id",
  "nama",
  "usia_min",
  "usia_max",
  "tanggal_acuan_usia",
  "tinggi_l",
  "tinggi_p",
  "nilai_min",
  "jurusan_sma",
  "status_nikah",
  "buta_warna_dilarang",
  "kesamaptaan",
  "butuh_tinggi_min",
  "catatan",
  "tahun_data",
  "sumber",
  "tgl_update"
 ],
 "AMBANG_SKD": [
  "tahun",
  "twk",
  "tiu",
  "tkp",
  "sumber"
 ],
 "KALENDER_SELEKSI": [
  "event_id",
  "nama",
  "jalur",
  "kategori",
  "tgl_mulai",
  "tgl_selesai",
  "status",
  "link",
  "keterangan"
 ],
 "DOKUMEN_JALUR": [
  "dok_id",
  "jalur",
  "nama_dokumen",
  "keterangan",
  "h_minus",
  "wajib"
 ],
 "POIN_PRESTASI": [
  "kategori",
  "tingkat",
  "peringkat",
  "poin"
 ],
 "MASTER_BEASISWA": [
  "bea_id",
  "nama",
  "penyelenggara",
  "jenjang",
  "sumber_dana",
  "cakupan_kampus",
  "benefit",
  "syarat",
  "timeline",
  "link",
  "tags",
  "bisa_sejak_kelas_12",
  "status",
  "tahun_data",
  "sumber",
  "tgl_update"
 ],
 "ALIAS_PT": [
  "alias",
  "pt_id"
 ],
 "TARGET": [
  "target_id",
  "nisn",
  "prioritas",
  "prodi_id",
  "jalur_rencana",
  "status",
  "sumber",
  "ik",
  "ik_kategori",
  "jalur_terbaik",
  "label",
  "ip",
  "kuadran",
  "skor_kesiapan",
  "peluang",
  "label_proyeksi",
  "peringatan",
  "detail_json",
  "dihitung_at",
  "created_at",
  "updated_at"
 ],
 "RINGKASAN_SISWA": [
  "nisn",
  "kelas",
  "rombel",
  "rata_kumulatif",
  "rank_angkatan",
  "n_angkatan",
  "persentil",
  "eligible",
  "n_to",
  "to_terakhir",
  "to_tertimbang",
  "proyeksi_utbk",
  "jumlah_target",
  "target_utama",
  "label_utama",
  "kuadran_utama",
  "kesiapan_rata",
  "peluang_gabungan",
  "peringatan",
  "tenggat_terdekat",
  "dihitung_at"
 ],
 "CHECKLIST_SISWA": [
  "cek_id",
  "nisn",
  "jalur",
  "dok_id",
  "judul",
  "tenggat",
  "status",
  "catatan",
  "updated_at"
 ],
 "PRESTASI": [
  "prestasi_id",
  "nisn",
  "nama_kegiatan",
  "kategori",
  "tingkat",
  "peringkat",
  "penyelenggara",
  "tahun",
  "bukti_url",
  "poin",
  "status_verif",
  "alasan_tolak",
  "verif_oleh",
  "created_at",
  "input_oleh"
 ],
 "BEASISWA_SISWA": [
  "nisn",
  "bea_id",
  "status",
  "updated_at"
 ],
 "MENTORING": [
  "mentoring_id",
  "nisn",
  "staf_user_id",
  "staf_nama",
  "tanggal",
  "topik",
  "ringkasan",
  "tindak_lanjut",
  "tenggat",
  "privat",
  "created_at"
 ],
 "ALUMNI": [
  "alumni_id",
  "nisn",
  "nama",
  "angkatan",
  "tahun",
  "jalur",
  "pt_id",
  "prodi_id",
  "nama_kampus",
  "nama_prodi",
  "hasil",
  "skor_utbk",
  "label_saat_daftar",
  "status_verif",
  "verif_oleh",
  "catatan",
  "created_at",
  "updated_at",
  "input_oleh"
 ],
 "KONSELING": [
  "konseling_id",
  "nisn",
  "diajukan_oleh",
  "pengaju_user_id",
  "topik",
  "pesan",
  "preferensi_waktu",
  "status",
  "jadwal",
  "tempat",
  "staf_user_id",
  "staf_nama",
  "catatan_staf",
  "respon_siswa",
  "rating",
  "created_at",
  "updated_at"
 ],
 "PENGUMUMAN": [
  "pengumuman_id",
  "judul",
  "isi",
  "tautan",
  "tingkat",
  "mulai",
  "sampai",
  "tampil",
  "dibuat_oleh",
  "created_at",
  "updated_at"
 ],
 "NOTIFIKASI": [
  "notif_id",
  "user_id",
  "jenis",
  "judul",
  "pesan",
  "link",
  "dibaca",
  "created_at"
 ],
 "PERMINTAAN_RESET": [
  "req_id",
  "user_id",
  "username",
  "nama",
  "role",
  "nisn",
  "status",
  "diproses_oleh",
  "created_at",
  "updated_at"
 ],
 "AUDIT_LOG": [
  "waktu",
  "user_id",
  "aksi",
  "sheet",
  "ref",
  "detail"
 ],
 "LOG_GERBANG": [
  "waktu",
  "pilihan"
 ],
 "IMPOR_LOG": [
  "waktu",
  "jenis",
  "catatan"
 ],
 "LOG_GALAT": [
  "waktu",
  "sumber",
  "aksi",
  "peran",
  "pesan",
  "detail",
  "versi"
 ],
 "REKOMENDASI_BK": [
  "rek_id",
  "nisn",
  "jurusan_1",
  "kampus_1",
  "prodi_id_1",
  "jurusan_2",
  "kampus_2",
  "prodi_id_2",
  "jurusan_3",
  "kampus_3",
  "prodi_id_3",
  "rumpun",
  "alasan",
  "sumber",
  "tanggal",
  "guru_bk",
  "input_oleh",
  "updated_at",
  "narasi"
 ],
 "NILAI_MAPEL": [
  "nisn",
  "semester",
  "rombel",
  "pai",
  "quran",
  "pkn",
  "bin",
  "mtk",
  "bing",
  "sej",
  "pjok",
  "sbd",
  "bm",
  "barab",
  "inf",
  "mtl",
  "fis",
  "kim",
  "bio",
  "eko",
  "sos",
  "geo",
  "bingl",
  "kwu",
  "jumlah",
  "n_mapel",
  "rata",
  "rata_angkatan",
  "sumber",
  "input_oleh",
  "updated_at"
 ]
};
var SETTINGS_DEFAULT_ = [
 [
  "app_nama",
  "Career Deck",
  "Nama aplikasi"
 ],
 [
  "sekolah",
  "SMA IT Al-Ittihad Pekanbaru",
  "Nama sekolah"
 ],
 [
  "tahun_ajaran",
  "2026/2027",
  "Tahun ajaran aktif"
 ],
 [
  "nama_yayasan",
  "YAYASAN KESATUAN PENDIDIKAN ISLAM",
  "Nama yayasan di kop laporan SAPP"
 ],
 [
  "nama_sekolah_kop",
  "SMA IT AL-ITTIHAD",
  "Nama sekolah di kop & tanda tangan laporan SAPP (huruf kapital seperti kop resmi)"
 ],
 [
  "alamat_sekolah",
  "Komp. Masjid Al-Ittihad, PT. PHR Rumbai, Lembah Damai, Kec. Rumbai Pesisir, Kota Pekanbaru, 28263",
  "Alamat sekolah di kop laporan SAPP"
 ],
 [
  "kepala_sekolah",
  "",
  "Nama kepala sekolah untuk tanda tangan laporan SAPP (kosong = garis titik-titik)"
 ],
 [
  "kota_laporan",
  "Pekanbaru",
  "Kota di tanggal tanda tangan laporan SAPP"
 ],
 [
  "url_ptln",
  "",
  "URL website Study Abroad (PTLN); kosong = tombol PTLN nonaktif"
 ],
 [
  "url_ruang_tumbuh",
  "",
  "URL web app Ruang Tumbuh (wellbeing & konseling siswa); kosong = tombol Ruang Tumbuh nonaktif"
 ],
 [
  "gerbang_judul",
  "",
  "Judul besar halaman gerbang (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "gerbang_deskripsi",
  "",
  "Kalimat pengantar di bawah judul gerbang (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_ptn_judul",
  "",
  "Judul pintu PTN · Politeknik · PTS · Kedinasan (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_ptn_isi",
  "",
  "Deskripsi pintu PTN (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_ptn_chip",
  "",
  "Label jalur di pintu PTN, dipisah koma (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_ptn_tombol",
  "",
  "Teks tombol pintu PTN (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_ptln_judul",
  "",
  "Judul pintu PTLN (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_ptln_isi",
  "",
  "Deskripsi pintu PTLN (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_ptln_tombol",
  "",
  "Teks tombol pintu PTLN (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_ptln_nonaktif",
  "",
  "Teks pintu PTLN saat tautan kosong (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_rt_judul",
  "",
  "Judul pintu Ruang Tumbuh (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_rt_isi",
  "",
  "Deskripsi pintu Ruang Tumbuh (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_rt_tombol",
  "",
  "Teks tombol pintu Ruang Tumbuh (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "pintu_rt_nonaktif",
  "",
  "Teks pintu Ruang Tumbuh saat tautan kosong (diedit di Admin › Halaman depan; kosong = teks bawaan)"
 ],
 [
  "kontak_bantuan",
  "",
  "Nomor WhatsApp/email bantuan yang tampil di gerbang"
 ],
 [
  "aktivasi_akun",
  "otomatis",
  "otomatis / approval (disetujui wali kelas)"
 ],
 [
  "daftar_staf",
  "ya",
  "Pendaftaran akun guru BK, wali kelas, dan kepala sekolah dari halaman Masuk: ya / tidak. Akun baru aktif setelah disetujui admin"
 ],
 [
  "sesi_jam",
  "8",
  "Masa berlaku login (jam)"
 ],
 [
  "max_login_gagal",
  "5",
  "Gagal login berturut-turut sebelum dikunci"
 ],
 [
  "kunci_menit",
  "15",
  "Lama akun terkunci (menit)"
 ],
 [
  "kuota_eligible_persen",
  "40",
  "Persentase eligible SNBP dari jumlah siswa angkatan (SAPP: 40%)"
 ],
 [
  "bobot_snbp_rapor",
  "0.8",
  "Bobot rapor pada simulasi skor SNBP (jumlah 3 bobot = 1)"
 ],
 [
  "bobot_snbp_prestasi",
  "0.1",
  "Bobot prestasi pada simulasi skor SNBP"
 ],
 [
  "bobot_snbp_tka",
  "0.1",
  "Bobot TKA pada simulasi skor SNBP"
 ],
 [
  "ambang_aman_snbp",
  "80",
  "Batas dasar label Aman SNBP"
 ],
 [
  "ambang_kompetitif_snbp",
  "60",
  "Batas dasar label Kompetitif SNBP"
 ],
 [
  "ambang_menantang_snbp",
  "45",
  "Batas dasar label Menantang SNBP"
 ],
 [
  "tambah_ambang_ketat_5_10",
  "5",
  "Penyesuaian batas bila rasio keketatan >5-10"
 ],
 [
  "tambah_ambang_ketat_10_20",
  "10",
  "Penyesuaian batas bila rasio keketatan >10-20"
 ],
 [
  "tambah_ambang_ketat_20",
  "15",
  "Penyesuaian batas bila rasio keketatan >20"
 ],
 [
  "proksi_pg_ketat",
  "600:5,650:10,700:15",
  "Bila data keketatan kosong: PG minimum prodi >= X menambah batas Y"
 ],
 [
  "ambang_aman_pmdk",
  "70",
  "Batas dasar Aman PMDK-PN"
 ],
 [
  "ambang_kompetitif_pmdk",
  "55",
  "Batas dasar Kompetitif PMDK-PN"
 ],
 [
  "ambang_menantang_pmdk",
  "40",
  "Batas dasar Menantang PMDK-PN"
 ],
 [
  "rasio_aman",
  "1.00",
  "Rasio skor/estimasi untuk label Aman (SNBT, mandiri, PTS, kedinasan)"
 ],
 [
  "rasio_kompetitif",
  "0.93",
  "Rasio untuk label Kompetitif"
 ],
 [
  "rasio_menantang",
  "0.85",
  "Rasio untuk label Menantang"
 ],
 [
  "bobot_to",
  "0.5,0.3,0.2",
  "Bobot 3 TO terakhir (terbaru dulu)"
 ],
 [
  "pg_posisi_aman",
  "0.5",
  "Posisi skor estimasi di dalam rentang passing grade (0 = batas bawah, 1 = batas atas)"
 ],
 [
  "pts_rapor_min_default",
  "75",
  "Nilai rapor minimum default jalur rapor PTS bila prodi belum diisi"
 ],
 [
  "to_faktor_a",
  "0",
  "Kalibrasi skala TO: skor setara = a + b x skor TO"
 ],
 [
  "to_faktor_b",
  "1",
  "Kalibrasi skala TO (lihat to_faktor_a)"
 ],
 [
  "interval_minggu_to",
  "4",
  "Asumsi jarak antar TO (minggu) bila tanggal TO kosong"
 ],
 [
  "asumsi_tanggal_to_terakhir",
  "2026-06-01",
  "Bila tanggal TO kosong (data impor SAPP), TO ke-n terakhir dianggap pada tanggal ini dan TO sebelumnya mundur sesuai interval_minggu_to"
 ],
 [
  "proyeksi_slope_min",
  "-2",
  "Batas bawah kenaikan proyeksi (poin/minggu)"
 ],
 [
  "proyeksi_slope_max",
  "8",
  "Batas atas kenaikan proyeksi (poin/minggu)"
 ],
 [
  "tanggal_utbk",
  "2027-04-20",
  "Tanggal UTBK acuan proyeksi bila KALENDER kosong"
 ],
 [
  "tanggal_skd",
  "2027-09-20",
  "Tanggal SKD acuan proyeksi bila KALENDER kosong"
 ],
 [
  "bobot_ik_minat",
  "0.4",
  "Bobot komponen minat pada Indeks Keselarasan"
 ],
 [
  "bobot_ik_akademik",
  "0.4",
  "Bobot komponen akademik pada IK"
 ],
 [
  "bobot_ik_kognitif",
  "0.2",
  "Bobot komponen kognitif pada IK"
 ],
 [
  "ik_sangat_selaras",
  "75",
  "Batas IK Sangat Selaras"
 ],
 [
  "ik_selaras",
  "60",
  "Batas IK Selaras"
 ],
 [
  "ik_cukup",
  "45",
  "Batas IK Cukup Selaras"
 ],
 [
  "kk_proksi_iq",
  "tidak",
  "ya = pakai kategori IQ sebagai proksi komponen kognitif bila skor kognitif belum ada (default tidak: kategori IQ SAPP tidak konsisten dengan skor IQ PROFIL)"
 ],
 [
  "peluang_aman",
  "0.80",
  "Peluang indikatif label Aman (untuk peluang gabungan)"
 ],
 [
  "peluang_kompetitif",
  "0.55",
  "Peluang indikatif label Kompetitif"
 ],
 [
  "peluang_menantang",
  "0.27",
  "Peluang indikatif label Menantang"
 ],
 [
  "peluang_sangat_menantang",
  "0.08",
  "Peluang indikatif label Sangat Menantang"
 ],
 [
  "peluang_gabungan_maks",
  "0.95",
  "Batas atas peluang gabungan (hasil antar-target saling berkaitan, jadi tidak pernah 100%)"
 ],
 [
  "wajib_persetujuan_ortu",
  "tidak",
  "ya = siswa baru bisa memakai fitur utama setelah persetujuan orang tua tercatat (UU PDP)"
 ],
 [
  "email_ringkasan",
  "ya",
  "ya = kirim ringkasan mingguan (Senin 06.00) ke email guru BK, wali kelas, dan admin"
 ],
 [
  "backup_simpan",
  "14",
  "Jumlah salinan cadangan harian yang disimpan di Drive"
 ],
 [
  "folder_backup_id",
  "",
  "ID folder Drive salinan cadangan (diisi otomatis saat cadangan pertama)"
 ],
 [
  "bobot_kesiapan",
  "tes:25,akademik:20,syarat:15,dokumen:10,biaya:10,keselarasan:10,prestasi:5,jadwal:5",
  "Bobot 8 dimensi Peta Kebutuhan"
 ],
 [
  "ew_turun_rapor",
  "3",
  "Early warning: rata semester turun >= X poin"
 ],
 [
  "min_sampel_alumni",
  "5",
  "Minimal sampel alumni untuk pembanding"
 ],
 [
  "batas_target",
  "2026-10-31",
  "Batas penetapan target kelas XII"
 ],
 [
  "batas_upload_mb",
  "2",
  "Ukuran maksimal unggahan bukti (MB)"
 ],
 [
  "paket_mapel_peminatan",
  "Kesehatan: Biologi, Kimia, Sosiologi, Bahasa Inggris Tingkat Lanjut | Soshum: Ekonomi, Geografi, Sosiologi, Bahasa Inggris Tingkat Lanjut | Teknik: Matematika Tingkat Lanjut, Kimia, Fisika, Informatika",
  "Paket mapel peminatan kelas XI-XII: \"Paket: mapel, mapel | Paket: ...\" Dipakai sebagai pilihan & isian otomatis di formulir psikometri (mapel tiap siswa tetap bisa diubah)"
 ],
 [
  "folder_bukti_id",
  "",
  "ID folder Drive untuk bukti prestasi/TO (diisi otomatis saat setup)"
 ],
 [
  "versi_katalog",
  "1",
  "Naikkan angka ini setelah mengubah data master agar browser mengunduh ulang katalog"
 ]
];
var TEXT_COLS_SETUP_ = ['nisn', 'nis', 'tgl_lahir', 'tanggal', 'tgl_mulai', 'tgl_selesai', 'created_at', 'updated_at', 'tgl_update',
  'value', 'kode', 'kode_riasec', 'tahun', 'tahun_data', 'expired_at', 'last_login', 'terkunci_sampai', 'dihitung_at', 'tenggat',
  'kode_kedaluwarsa', 'waktu', 'no_hp', 'rombel', 'token', 'salt', 'password_hash', 'tanggal_acuan_usia', 'batas_ukt', 'jadwal',
  'tenggat_terdekat', 'preferensi_waktu', 'username', 'mulai', 'sampai'];
var MASTER_PATTERN_ = /^(SETTINGS|MASTER_|KALENDER_SELEKSI|PENGUMUMAN|DOKUMEN_JALUR|STRUKTUR_TES|POIN_PRESTASI|SYARAT_KEDINASAN|AMBANG_SKD|ALIAS_PT|MAPEL_PENDUKUNG)/;

/** Akun admin awal permintaan sekolah. Yang disimpan hanya hash 'awal$' (tanpa password asli); saat pemiliknya pertama kali
 *  masuk, hash ini otomatis diganti hash biasa dan aplikasi meminta password baru. Akun dibuat bila belum ada di sheet USERS
 *  (menu Setup, atau saat email ini dipakai masuk). Akun yang sengaja dihapus tidak dibuat ulang: nonaktifkan saja lewat
 *  Admin › Pengguna bila tidak dipakai. */
var ADMIN_AWAL_ = [
 {
  "email": "bk.smaitalittihad@gmail.com",
  "nama": "Admin BK",
  "salt": "ee3432f8c2245f3a566a07eb96ce69d0",
  "hash": "awal$35b0c115fff174b14ce325c75c16e514e0ebd6ca4ace8cca427b7b36e1216f6c"
 },
 {
  "email": "smaitalittihad00@gmail.com",
  "nama": "Admin SMA IT Al-Ittihad",
  "salt": "ab7fcb6f1bdcb02d16a209fbb1c64ea1",
  "hash": "awal$4733bec36504981db94da1970f09cf5a1b78c42c1d6b4aafc9b15f45ef607e75"
 }
];
function adminAwalUntuk_(email) {
  email = String(email || '').trim().toLowerCase();
  return ADMIN_AWAL_.filter(function (a) { return a.email === email; })[0] || null;
}
/** Buat akun admin awal yang belum ada. emailSaja: hanya untuk satu email (dipanggil dari login). Mengembalikan email yang dibuat. */
function pastikanAdminAwal_(emailSaja) {
  var props = PropertiesService.getScriptProperties(), dibuat = [];
  ADMIN_AWAL_.forEach(function (a) {
    if (emailSaja && a.email !== String(emailSaja).trim().toLowerCase()) return;
    var tanda = 'ADMIN_AWAL:' + a.email;
    if (props.getProperty(tanda)) return;
    withLock_(function () {
      if (props.getProperty(tanda)) return;
      invalidate_('USERS');
      // pendaftaran guru yang belum diverifikasi (siapa saja bisa mengisinya) tidak dianggap akun yang sudah ada
      var ada = rows_('USERS').some(function (u) { return u.status !== 'verifikasi' && (String(u.email).toLowerCase() === a.email || String(u.username).toLowerCase() === a.email); });
      if (!ada) {
        buangVerifikasiEmail_(a.email);
        append_('USERS', [{ user_id: nextId_('USERS', 'user_id', 'USR-', 5), role: 'admin', username: a.email, email: a.email, nama: a.nama,
          password_hash: a.hash, salt: a.salt, status: 'aktif', gagal_login: 0, terkunci_sampai: '', ref_id: '', kelas_binaan: '',
          created_at: now_(), last_login: '' }]);
        dibuat.push(a.email);
      }
      props.setProperty(tanda, now_());
    });
  });
  if (dibuat.length) audit_({ user_id: 'sistem' }, 'buat_admin_awal', 'USERS', dibuat.join(', '), '');
  return dibuat;
}
/** Fungsi doGet/doPost lain (mis. file bawaan Kode.gs atau salinan Code.gs lama) menimpa milik Career Deck. */
function cekFungsiGanda_() {
  var ganda = [];
  try { if (String(doGet).indexOf('halamanIndex_') < 0) ganda.push('doGet'); } catch (e) { ganda.push('doGet'); }
  try { if (String(doPost).indexOf('handle_') < 0) ganda.push('doPost'); } catch (e) { ganda.push('doPost'); }
  if (!ganda.length) return '';
  return 'Ada fungsi ' + ganda.join(' dan ') + ' lain di proyek Apps Script ini (biasanya di file bawaan Kode.gs atau salinan Code.gs lama) yang menimpa milik Career Deck, sehingga web app tidak menjawab dengan benar. Hapus file .gs selain Code.gs, Scoring.gs, Fitur.gs, dan Setup.gs, simpan, lalu buat versi deployment baru.';
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Career Deck')
    .addItem('1. Setup / periksa database', 'menuSetup')
    .addItem('2. Buat / reset akun admin', 'menuBuatAdmin')
    .addItem('3. Hitung ulang semua prediksi', 'menuHitungUlang')
    .addItem('4. Pasang jadwal otomatis (hitung, pengingat, cadangan, email)', 'menuPasangTrigger')
    .addItem('5. Terapkan pembaruan data (file PembaruanData.gs)', 'menuPembaruanData')
    .addItem('6. Periksa & perbaiki data (ID akun ganda, status, tautan akun siswa)', 'menuPerbaikiData')
    .addSeparator()
    .addItem('Buat cadangan database sekarang', 'menuBackup')
    .addItem('Segarkan cache (setelah mengedit data master)', 'menuSegarkanCache')
    .addItem('Tentang & diagnostik', 'menuTentang')
    .addToUi();
}

/** Simple trigger: setiap edit manual di sheet langsung terbaca aplikasi. Versi cache sheet yang diedit diganti (cache tabel
 *  v1.5.0), begitu juga cache data master dan hasil TO bila sheet itu yang diedit. */
function onEdit(e) {
  try {
    var n = e && e.range ? e.range.getSheet().getName() : '';
    if (!n) return;
    var v = String(Date.now()) + '.' + Math.floor(Math.random() * 1e6), put = {};
    put['VER:' + n] = v;
    if (MASTER_PATTERN_.test(n)) put['VER:MASTER'] = v;
    if (n === 'HASIL_TO') put['VER:TO'] = v;
    put['VER:HS'] = v;   // salinan halaman siswa disusun ulang
    CacheService.getScriptCache().putAll(put, 21600);
  } catch (x) { /* simple trigger: abaikan */ }
}

/** Keempat file .gs wajib ada di proyek Apps Script yang sama. */
function cekFile_() {
  var kurang = [];
  if (typeof SC === 'undefined') kurang.push('Scoring.gs');
  if (typeof ROUTES_ === 'undefined') kurang.push('Code.gs');
  if (typeof ROUTES_TAMBAHAN_ === 'undefined') kurang.push('Fitur.gs');
  // file versi lama yang belum diganti (menempel hanya sebagian file saat memperbarui)
  if (!kurang.length && typeof versiFile_ === 'function') {
    var v = versiFile_();
    Object.keys(v).forEach(function (k) { if (v[k] !== CD_VERSION) kurang.push(k + ' versi ' + CD_VERSION + ' (yang terpasang: ' + v[k] + ')'); });
  } else if (!kurang.length) kurang.push('Code.gs versi terbaru');
  return kurang;
}
/** File HTML tampilan (index). Tidak menghalangi setup database, tetapi web app tidak tampil tanpanya. */
function cekIndex_() {
  if (typeof halamanIndex_ !== 'function' || halamanIndex_()) return '';
  return 'File HTML "index" belum ada di proyek Apps Script, jadi web app belum bisa dibuka. Klik + › HTML, ketik index (huruf kecil, tanpa .html), tempel isi index.html dari paket, simpan, lalu buat versi deployment baru.';
}
function menuSetup() {
  var ui = SpreadsheetApp.getUi();
  var kurang = cekFile_();
  if (kurang.length) { ui.alert('File belum lengkap', 'Tempel juga file ' + kurang.join(', ') + ' di editor Apps Script (Extensions > Apps Script), simpan, lalu jalankan menu ini lagi.', ui.ButtonSet.OK); return; }
  var log = setupDatabase_();
  var jumlahRingkas = 0;
  try { MEMO_ = {}; jumlahRingkas = rows_('RINGKASAN_SISWA').length; } catch (e) { jumlahRingkas = 0; }
  var pesan = log;
  if (!jumlahRingkas) {
    var r = hitungSemua_();
    pesan += '\n\nPrediksi awal dihitung untuk ' + r.jumlah + ' siswa (' + r.detik + ' detik).';
  }
  var adminBaru = [];
  try { adminBaru = pastikanAdminAwal_(); } catch (e) { adminBaru = []; }
  if (adminBaru.length) pesan += '\n\nAkun admin awal dibuat: ' + adminBaru.join(', ') + '. Masuk dengan password awal yang disepakati; aplikasi langsung meminta password baru.';
  MEMO_ = {};
  var admin = [];
  try { admin = rows_('USERS').filter(function (u) { return u.role === 'admin' && u.status !== 'nonaktif'; }); } catch (e) { admin = []; }
  var lanjut = admin.length
    ? 'Akun admin sudah ada: ' + admin.map(function (u) { return u.username; }).join(', ') + '.\nLangkah berikutnya: Terapkan › Deployment baru › Aplikasi web (atau Kelola deployment › Edit › Versi baru bila sudah pernah di-deploy).'
    : 'Langkah berikutnya: menu "2. Buat / reset akun admin", lalu Terapkan › Deployment baru › Aplikasi web.';
  var idx = cekIndex_(), ganda = cekFungsiGanda_();
  ui.alert('Career Deck — setup selesai', pesan + '\n\n' + (ganda ? '⚠ ' + ganda + '\n\n' : '') + (idx ? '⚠ ' + idx + '\n\n' : '') + lanjut, ui.ButtonSet.OK);
}

/** ssArg: spreadsheet database (dipakai saat dijalankan dari aplikasi, Admin › Pemeriksaan › Lengkapi sheet & kolom). */
function setupDatabase_(ssArg) {
  var ss = ssArg || SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Jalankan dari spreadsheet database (Extensions > Apps Script).');
  PropertiesService.getScriptProperties().setProperty('DB_ID', ss.getId());
  MEMO_ = {};
  var log = [];
  Object.keys(SCHEMA_).forEach(function (name) {
    var header = SCHEMA_[name];
    var sh = ss.getSheetByName(name);
    if (!sh) { sh = ss.insertSheet(name); log.push('+ sheet baru: ' + name); }
    var lastCol = Math.max(sh.getLastColumn(), 1);
    var cur = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); });
    if (cur.join('') === '') {
      sh.getRange(1, 1, 1, header.length).setValues([header]);
      cur = header.slice();
    } else {
      var missing = header.filter(function (h) { return cur.indexOf(h) < 0; });
      if (missing.length) {
        var filled = 0;
        cur.forEach(function (h, i) { if (h) filled = i + 1; });
        cukupkanKolom_(sh, filled + missing.length);
        sh.getRange(1, filled + 1, 1, missing.length).setValues([missing]);
        log.push('+ kolom ' + name + ': ' + missing.join(', '));
        cur = cur.slice(0, filled).concat(missing);
      }
    }
    cur.forEach(function (h, i) {
      if (TEXT_COLS_SETUP_.indexOf(h) >= 0) sh.getRange(1, i + 1, sh.getMaxRows(), 1).setNumberFormat('@');
    });
    try {
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, cur.length).setFontWeight('bold').setBackground('#0f5132').setFontColor('#ffffff');
    } catch (e) { /* gaya opsional */ }
  });
  var st = ss.getSheetByName('SETTINGS');
  var n = Math.max(st.getLastRow() - 1, 0);
  var keys = n ? st.getRange(2, 1, n, 1).getValues().map(function (r) { return String(r[0]).trim(); }) : [];
  var add = SETTINGS_DEFAULT_.filter(function (s) { return keys.indexOf(s[0]) < 0; });
  if (add.length) {
    st.getRange(st.getLastRow() + 1, 1, add.length, 3).setValues(add.map(function (r) { return [r[0], "'" + r[1], r[2]]; }));
    log.push('+ ' + add.length + ' pengaturan default');
  }
  pepper_();
  bumpSemuaTabel_();
  return log.length ? log.join('\n') : 'Semua sheet dan kolom sudah lengkap.';
}

function buatAdmin_(email, nama, password) {
  email = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Email tidak valid');
  cekPasswordBaru_(password);
  MEMO_ = {};
  return withLock_(function () {
    invalidate_('USERS');
    // dicocokkan dengan username saja (bukan kolom email akun lain, mis. email siswa/orang tua) dan tidak boleh ambigu
    var cocok = rows_('USERS').filter(function (u) { return u.status !== 'verifikasi' && String(u.username || '').trim().toLowerCase() === email; });
    if (cocok.length > 1) throw new Error('Email ini tercatat di ' + cocok.length + ' baris USERS. Sisakan satu baris di sheet USERS, lalu ulangi.');
    buangVerifikasiEmail_(email);
    var row = cocok[0];
    var salt = Utilities.getUuid().replace(/-/g, '');
    if (row) {
      pastikanKolom_('USERS', ['wajib_ganti']);
      invalidate_('USERS');
      row = akunTepat_(row);
      update_('USERS', row, { role: 'admin', nama: nama || row.nama, status: 'aktif', salt: salt, password_hash: hash_(password, salt), gagal_login: 0, terkunci_sampai: '', wajib_ganti: '' });
      akhiriSesiId_([row.user_id]);
      return row.user_id;
    }
    var u = { user_id: nextId_('USERS', 'user_id', 'USR-', 5), role: 'admin', username: email, email: email, nama: nama || 'Admin',
      password_hash: hash_(password, salt), salt: salt, status: 'aktif', gagal_login: 0, terkunci_sampai: '', ref_id: '',
      kelas_binaan: '', created_at: now_(), last_login: '' };
    append_('USERS', [u]);
    return u.user_id;
  });
}

function menuBuatAdmin() {
  var ui = SpreadsheetApp.getUi();
  var r1 = ui.prompt('Akun admin (1/3)', 'Email admin (dipakai untuk login):', ui.ButtonSet.OK_CANCEL);
  if (r1.getSelectedButton() !== ui.Button.OK) return;
  var r2 = ui.prompt('Akun admin (2/3)', 'Nama admin:', ui.ButtonSet.OK_CANCEL);
  if (r2.getSelectedButton() !== ui.Button.OK) return;
  var r3 = ui.prompt('Akun admin (3/3)', 'Password (min. 8 karakter, huruf + angka). Ganti setelah login pertama:', ui.ButtonSet.OK_CANCEL);
  if (r3.getSelectedButton() !== ui.Button.OK) return;
  try {
    var id = buatAdmin_(r1.getResponseText(), r2.getResponseText().trim(), r3.getResponseText());
    ui.alert('Akun admin siap (' + id + '). Login di web app memakai email tersebut.');
  } catch (e) { ui.alert('Gagal: ' + e.message); }
}

function menuHitungUlang() {
  var r = hitungSemua_();
  SpreadsheetApp.getUi().alert('Prediksi dihitung ulang untuk ' + r.jumlah + ' siswa dalam ' + r.detik + ' detik' + (r.gagal ? ' (' + r.gagal + ' gagal, lihat Executions)' : '') + '.');
}

var JOBS_ = ['jobMalam', 'jobPagi', 'jobBackup', 'jobRingkasanMingguan'];
function pasangTrigger_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (JOBS_.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('jobMalam').timeBased().everyDays(1).atHour(1).create();
  ScriptApp.newTrigger('jobPagi').timeBased().everyDays(1).atHour(5).create();
  ScriptApp.newTrigger('jobBackup').timeBased().everyDays(1).atHour(23).create();
  ScriptApp.newTrigger('jobRingkasanMingguan').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(6).create();
  return JOBS_.length;
}
function menuPasangTrigger() {
  pasangTrigger_();
  SpreadsheetApp.getUi().alert('Jadwal otomatis terpasang:\n• 01.00 hitung ulang prediksi semua siswa\n• 05.00 pengingat tenggat & bersih-bersih sesi\n• 23.00 cadangan database ke Google Drive\n• Senin 06.00 ringkasan mingguan ke email guru BK, wali kelas, dan admin');
}
function menuBackup() {
  var r = backupSekarang_('manual');
  SpreadsheetApp.getUi().alert('Cadangan dibuat: ' + r.nama + '\nFolder Drive: CareerDeck_Backup (' + r.jumlah + ' salinan tersimpan).');
}

function menuSegarkanCache() {
  bumpSemuaTabel_();
  SpreadsheetApp.getUi().alert('Cache disegarkan. Perubahan data master langsung dipakai aplikasi.\n\nDari aplikasi, guru dan admin juga bisa menekan tombol "Tarik data" di bagian atas halaman: cache dibersihkan dan prediksi dihitung ulang.');
}

function menuTentang() {
  MEMO_ = {};
  var url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (e) { url = ''; }
  var d = A_diagnostik({}, { role: 'admin' });
  var baris = Object.keys(d.sheets).map(function (k) { return k + ': ' + d.sheets[k]; }).join('\n');
  var kurang = cekFile_(), idx = cekIndex_(), ganda = cekFungsiGanda_();
  SpreadsheetApp.getUi().alert('Career Deck ' + CD_VERSION,
    (kurang.length ? '⚠ File belum ditempel: ' + kurang.join(', ') + '\n\n' : '') + (ganda ? '⚠ ' + ganda + '\n\n' : '') + (idx ? '⚠ ' + idx + '\n\n' : '') +
    'URL web app: ' + (url || '(belum di-deploy)') + '\nTerakhir dihitung: ' + (d.terakhir_dihitung || '-') + '\nCadangan terakhir: ' + (d.terakhir_backup || '-') +
    '\nJadwal: ' + (d.triggers.join(', ') || 'belum dipasang') + '\n\nJumlah baris per sheet:\n' + baris,
    SpreadsheetApp.getUi().ButtonSet.OK);
}

// ============================================================ PEMBARUAN DATA (v1.4.1)
// Data baru dari BK dikirim sebagai file PembaruanData.gs (fungsi dataPembaruan_) dan diterapkan lewat menu 5.
// Mesin di bawah ini tidak pernah menghapus baris dan tidak menimpa isian yang sudah diubah di aplikasi.

/** Kunci pencocokan: huruf besar tanpa spasi/tanda baca. */
function kunciNorm_(v) { return String(v === null || v === undefined ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
/** Nama PT tanpa keterangan dalam kurung/kutip: "Universitas Negeri Padang (UNP)" = "Universitas Negeri Padang". */
function kunciNamaPT_(v) { return kunciNorm_(String(v === null || v === undefined ? '' : v).replace(/\([^)]*\)/g, ' ')); }
/** Isi sel untuk dibandingkan: spasi dirapikan, huruf kecil; angka bulat 6.0 = 6. */
function isiSel_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' && isFinite(v)) return String(v);
  return String(v).replace(/\s+/g, ' ').trim().toLowerCase();
}
var COCOK_MASTER_ = {
  MASTER_PT: function (o) { return ['N:' + kunciNorm_(o.nama), 'D:' + kunciNamaPT_(o.nama)]; },
  MASTER_PRODI: function (o) { return ['P:' + o.pt_id + '|' + kunciNorm_(o.nama_prodi)]; },
  ALIAS_PT: function (o) { return ['A:' + kunciNorm_(o.alias)]; }
};

/**
 * Terapkan satu paket pembaruan. Mengembalikan laporan:
 *  { id, sisip: {SHEET: {baru, sudah_ada, id_diganti:[]}}, ubah: {SHEET: {siswa, sel, sudah_sama, bentrok, tidak_ada, baris_baru}},
 *    bentrok: [{sheet, kunci, kolom, sekarang, lama, baru}], catatan: [] }
 */
function terapkanPembaruan_(pkt) {
  if (!pkt || !pkt.id || !(pkt.sisip || pkt.ubah)) throw new Error('Isi PembaruanData.gs tidak dikenali.');
  var lap = { id: pkt.id, sisip: {}, ubah: {}, bentrok: [], catatan: [] }, petaId = {};
  withLock_(function () {
    (pkt.sisip || []).forEach(function (bag) { lap.sisip[bag.sheet] = sisipMaster_(bag, petaId, lap); });
    (pkt.ubah || []).forEach(function (bag) { lap.ubah[bag.sheet] = ubahPerKunci_(bag, lap); });
    if ((pkt.perbaikan || []).length) perbaikiData_(pkt.perbaikan, lap);
  });
  return lap;
}

/** Sisipkan baris master yang belum ada. Pencocokan lewat nama (bukan ID); ID yang sudah terpakai diganti nomor berikutnya. */
function sisipMaster_(bag, petaId, lap) {
  var cocok = COCOK_MASTER_[bag.sheet];
  if (!cocok) throw new Error('Sheet ' + bag.sheet + ' tidak bisa disisipi lewat pembaruan data.');
  invalidate_(bag.sheet);
  var t = table_(bag.sheet), idF = bag.id || '', hasil = { baru: 0, sudah_ada: 0, id_diganti: [] };
  var kurang = Object.keys((bag.baris || [])[0] || {}).filter(function (k) { return k.charAt(0) !== '_' && t.header.indexOf(k) < 0; });
  if (kurang.length) { pastikanKolom_(bag.sheet, kurang); t = table_(bag.sheet); }
  var peta = petaId[bag.sheet] = {}, ada = {}, dipakai = {}, maks = 0;
  var nomor = function (id) { var m = String(id || '').match(/(\d+)$/); return (idF && String(id).indexOf(bag.prefix) === 0 && m) ? parseInt(m[1], 10) : 0; };
  t.rows.forEach(function (r) {
    cocok(r).forEach(function (k) { if (ada[k] === undefined) ada[k] = r; });
    if (idF && r[idF]) { dipakai[r[idF]] = 1; maks = Math.max(maks, nomor(r[idF])); }
  });
  var baru = [], ptNama = null;
  (bag.baris || []).forEach(function (b) {
    var o = {};
    Object.keys(b).forEach(function (k) { if (k.charAt(0) !== '_') o[k] = b[k]; });
    Object.keys(bag.rujuk || {}).forEach(function (f) { var m = petaId[bag.rujuk[f]] || {}; if (m[o[f]]) o[f] = m[o[f]]; });
    // prodi baru di kampus lama: pastikan ID kampus di database masih kampus yang sama (bukan dinomori ulang manual)
    if (b._pt_nama && o.pt_id) {
      if (!ptNama) { ptNama = {}; invalidate_('MASTER_PT'); rows_('MASTER_PT').forEach(function (p) { ptNama[p.pt_id] = p; }); }
      var p0 = ptNama[o.pt_id];
      if (!p0 || kunciNamaPT_(p0.nama) !== kunciNamaPT_(b._pt_nama)) {
        var cari = rows_('MASTER_PT').filter(function (p) { return kunciNamaPT_(p.nama) === kunciNamaPT_(b._pt_nama); })[0];
        if (!cari) { lap.catatan.push('Prodi "' + o.nama_prodi + '" dilewati: kampus ' + b._pt_nama + ' tidak ditemukan.'); return; }
        o.pt_id = cari.pt_id;
      }
    }
    var kunci = cocok(o), lama = null;
    kunci.forEach(function (k) { if (!lama && ada[k]) lama = ada[k]; });
    if (lama) {
      hasil.sudah_ada++;
      if (idF) peta[b[idF]] = lama[idF];
      if (bag.sheet === 'ALIAS_PT' && String(lama.pt_id) !== String(o.pt_id)) lap.catatan.push('Alias "' + o.alias + '" sudah dipakai ' + lama.pt_id + ', tidak diubah.');
      return;
    }
    if (idF) {
      var id = o[idF];
      if (!id || dipakai[id]) {
        var n = String(++maks);
        while (n.length < (bag.lebar || 3)) n = '0' + n;
        id = bag.prefix + n;
        hasil.id_diganti.push(b[idF] + ' → ' + id);
      } else maks = Math.max(maks, nomor(id));
      o[idF] = id; dipakai[id] = 1; peta[b[idF]] = id;
    }
    kunci.forEach(function (k) { ada[k] = o; });
    baru.push(o);
  });
  if (baru.length) append_(bag.sheet, baru);
  hasil.baru = baru.length;
  return hasil;
}

/**
 * Ubah sel per kunci (nisn). Setiap sel membawa [nilai lama, nilai baru]; sel ditulis hanya bila isinya sekarang masih
 * nilai lama. Isi yang sudah sama dengan nilai baru dihitung "sudah sama"; selain itu dilaporkan sebagai bentrok.
 *  - grup: sel yang maknanya satu kesatuan (mapel TKA 1 & 2) dibandingkan sebagai himpunan dan ditulis bersama atau tidak
 *    sama sekali, supaya tidak terjadi "Sosiologi | Sosiologi" bila siswa sudah mengubah salah satunya.
 *  - syarat: sel hanya ditulis bila kolom lain di baris itu (setelah pembaruan) bernilai tertentu, mis. mapel paket
 *    Teknik hanya bila kelas peminatannya memang Teknik.
 * Baris yang tidak ditemukan tidak dibuat ulang (bisa jadi sengaja dihapus); dilaporkan saja.
 */
function ubahPerKunci_(bag, lap) {
  var kf = bag.kunci || 'nisn', kolom = {};
  (bag.baris || []).forEach(function (b) {
    Object.keys(b.set || {}).forEach(function (c) { kolom[c] = 1; });
    Object.keys(b.syarat || {}).forEach(function (c) { Object.keys(b.syarat[c]).forEach(function (x) { kolom[x] = 1; }); });
  });
  if (bag.cap_waktu) kolom[bag.cap_waktu] = 1;
  pastikanKolom_(bag.sheet, Object.keys(kolom));
  invalidate_(bag.sheet);
  var t = table_(bag.sheet), akhir = {}, hasil = { siswa: 0, sel: 0, sudah_sama: 0, bentrok: 0, tidak_ada: 0 };
  var kunciDari = function (v) { return kf === 'nisn' ? padNisn_(v) : String(v); };
  var rapi = function (v) { return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim(); };
  var himpunan = function (arr, f) { return arr.map(f).filter(function (x) { return x !== ''; }).sort().join('|'); };
  t.rows.forEach(function (r) { akhir[kunciDari(r[kf])] = r; });   // baris terakhir = yang dipakai aplikasi
  var tulis = [], waktu = now_();
  (bag.baris || []).forEach(function (b) {
    var key = kunciDari(b[kf]), row = akhir[key], set = b.set || {}, syarat = b.syarat || {}, grup = b.grup || [];
    if (!row) {
      hasil.tidak_ada++;
      lap.bentrok.push({ sheet: bag.sheet, kunci: key, kolom: '-', sekarang: '(baris tidak ada)', lama: '', baru: '', ket: 'baris siswa ini tidak ada di sheet' });
      return;
    }
    var dalamGrup = {}, nilaiAkhir = {}, tulisBaris = [];
    grup.forEach(function (g) { g.forEach(function (c) { dalamGrup[c] = 1; }); });
    var catat = function (c, v) { tulisBaris.push([c, v]); nilaiAkhir[c] = v; hasil.sel++; };
    var bentrok = function (c, kini, lama, baru, ket) {
      hasil.bentrok++;
      lap.bentrok.push({ sheet: bag.sheet, kunci: key, kolom: c, sekarang: kini, lama: lama, baru: baru, ket: ket || '' });
    };
    var satuSel = function (c) {
      var lama = set[c][0], baru = set[c][1], kini = row[c];
      if (rapi(kini) === rapi(baru)) { hasil.sudah_sama++; nilaiAkhir[c] = kini; return; }
      if (isiSel_(kini) === isiSel_(lama) || isiSel_(kini) === isiSel_(baru)) { catat(c, baru); return; }
      nilaiAkhir[c] = kini;
      bentrok(c, rapi(kini), lama, baru);
    };
    // 1) sel tunggal tanpa syarat
    Object.keys(set).forEach(function (c) { if (!dalamGrup[c] && !syarat[c]) satuSel(c); });
    // 2) grup: sama sebagai himpunan = sudah sama; masih himpunan lama (atau hanya beda ejaan) = tulis semua; selain itu bentrok
    grup.forEach(function (g) {
      var kini = g.map(function (c) { return rapi(row[c]); });
      var lama = g.map(function (c) { return set[c] ? set[c][0] : row[c]; });
      var baru = g.map(function (c) { return set[c] ? set[c][1] : row[c]; });
      if (himpunan(kini, rapi) === himpunan(baru, rapi)) { hasil.sudah_sama += g.length; return; }
      if (himpunan(kini, isiSel_) === himpunan(lama, isiSel_) || himpunan(kini, isiSel_) === himpunan(baru, isiSel_)) {
        g.forEach(function (c, i) { if (kini[i] !== rapi(baru[i])) catat(c, baru[i]); else hasil.sudah_sama++; });
        return;
      }
      bentrok(g.join(' & '), kini.join(' | '), lama.map(rapi).join(' | '), baru.map(rapi).join(' | '));
    });
    // 3) sel bersyarat, diperiksa terhadap nilai kolom syarat setelah langkah 1–2
    Object.keys(set).forEach(function (c) {
      if (dalamGrup[c] || !syarat[c]) return;
      var gagal = Object.keys(syarat[c]).filter(function (x) {
        var v = nilaiAkhir.hasOwnProperty(x) ? nilaiAkhir[x] : row[x];
        return isiSel_(v) !== isiSel_(syarat[c][x]);
      });
      if (!gagal.length) { satuSel(c); return; }
      var x = gagal[0], v = nilaiAkhir.hasOwnProperty(x) ? nilaiAkhir[x] : row[x];
      if (rapi(row[c]) === rapi(set[c][1])) { hasil.sudah_sama++; return; }
      bentrok(c, rapi(row[c]), set[c][0], set[c][1], x + ' sekarang "' + rapi(v) + '", bukan "' + syarat[c][x] + '"');
    });
    if (tulisBaris.length) {
      hasil.siswa++;
      tulisBaris.forEach(function (w) { tulis.push([row._row, t.header.indexOf(w[0]) + 1, w[0], w[1]]); });
      if (bag.cap_waktu) tulis.push([row._row, t.header.indexOf(bag.cap_waktu) + 1, bag.cap_waktu, waktu]);
    }
  });
  if (tulis.length) tandaiTulis_(bag.sheet);
  tulis.forEach(function (w) { t.sheet.getRange(w[0], w[1]).setValue(cellVal_(w[2], w[3])); });
  invalidate_(bag.sheet);
  return hasil;
}

/** Teks laporan untuk kotak dialog & IMPOR_LOG. */
function teksLaporanPembaruan_(lap, hitung, maksBentrok) {
  var nama = { MASTER_PT: 'Perguruan tinggi', MASTER_PRODI: 'Program studi', ALIAS_PT: 'Alias nama kampus',
    PSIKOMETRI: 'Kelas peminatan & mapel paket', PROFIL_KARIER: 'Profil karier (mapel TKA, konsul BK, pilihan)' };
  var b = ['Pembaruan ' + lap.id + ':'];
  Object.keys(lap.sisip).forEach(function (k) {
    var h = lap.sisip[k];
    b.push('• ' + (nama[k] || k) + ': ' + h.baru + ' baru' + (h.sudah_ada ? ', ' + h.sudah_ada + ' sudah ada' : '') + (h.id_diganti.length ? ' (ID diganti: ' + h.id_diganti.join(', ') + ')' : ''));
  });
  Object.keys(lap.ubah).forEach(function (k) {
    var h = lap.ubah[k];
    b.push('• ' + (nama[k] || k) + ': ' + h.siswa + ' siswa diperbarui (' + h.sel + ' isian)' + (h.sudah_sama ? ', ' + h.sudah_sama + ' isian sudah sama' : '') +
      (h.bentrok + h.tidak_ada ? ', ' + (h.bentrok + h.tidak_ada) + ' dilewati' : ''));
  });
  if (lap.bentrok.length) {
    b.push('', 'Dilewati karena sudah diubah di aplikasi setelah data diekspor (tidak ditimpa, cek bila perlu):');
    lap.bentrok.slice(0, maksBentrok || 1e9).forEach(function (x) {
      b.push('  - ' + x.sheet + ' NISN ' + x.kunci + ' · ' + x.kolom + ': ' + (x.ket && x.kolom === '-' ? x.ket : 'sekarang "' + x.sekarang + '", file BK "' + x.baru + '"' + (x.ket ? ' (' + x.ket + ')' : '')));
    });
    if (maksBentrok && lap.bentrok.length > maksBentrok) b.push('  … dan ' + (lap.bentrok.length - maksBentrok) + ' lainnya (lihat sheet IMPOR_LOG).');
  }
  if ((lap.perbaikan || []).length) {
    b.push('', 'Perbaikan data:');
    lap.perbaikan.forEach(function (x) { b.push('  - ' + x); });
  }
  lap.catatan.forEach(function (c) { b.push('Catatan: ' + c); });
  if (hitung) b.push('', hitung.galat ? 'Hitung ulang prediksi belum selesai (' + hitung.galat + '). Tekan tombol "Tarik data" di aplikasi.' : 'Prediksi dihitung ulang untuk ' + hitung.jumlah + ' siswa (' + hitung.detik + ' detik).');
  return b.join('\n');
}

function menuPembaruanData() {
  var ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch (e) { ui = null; }
  var tampil = function (judul, pesan) { if (ui) ui.alert(judul, pesan, ui.ButtonSet.OK); else console.log(judul + '\n' + pesan); };
  var kurang = cekFile_();
  if (kurang.length) { tampil('File belum lengkap', 'Tempel juga file ' + kurang.join(', ') + ' di editor Apps Script, simpan, lalu jalankan menu ini lagi.'); return; }
  if (typeof dataPembaruan_ !== 'function') {
    tampil('Belum ada data pembaruan', 'File PembaruanData.gs belum ada di proyek Apps Script. Buka Extensions › Apps Script, klik + › Skrip, beri nama PembaruanData, tempel isi file PembaruanData.gs dari paket, simpan, lalu jalankan menu ini lagi.');
    return;
  }
  var pkt = dataPembaruan_();
  var props = PropertiesService.getScriptProperties(), tanda = 'PEMBARUAN:' + pkt.id, sebelumnya = props.getProperty(tanda);
  if (ui) {
    var tanya = (sebelumnya ? 'Pembaruan ini SUDAH diterapkan pada ' + sebelumnya.split(' · ')[0] + '. Menjalankannya lagi aman: isian yang sudah sama tidak diubah.\n\n' : '') +
      pkt.judul + ':\n• ' + (pkt.ringkasan || []).join('\n• ') +
      '\n\nIsian yang sudah diubah siswa/guru di aplikasi tidak ditimpa. Setelah itu prediksi semua siswa dihitung ulang (±1–3 menit). Lanjutkan?';
    if (ui.alert('Terapkan pembaruan data', tanya, ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  }
  setupDatabase_();                         // kolom & pengaturan baru (mis. PSIKOMETRI.mapel_peminatan), sama dengan menu 1
  try { pastikanAdminAwal_(); } catch (e) { console.warn('admin awal dilewati', e); }
  var lap;
  try { lap = terapkanPembaruan_(pkt); }
  catch (e) { tampil('Pembaruan data gagal', String(e && e.message || e) + '\n\nTidak ada data yang dihapus. Coba jalankan menu ini lagi beberapa saat kemudian.'); return; }
  bumpSemuaTabel_();
  // catat sekarang: bila hitung ulang di bawah terhenti karena batas waktu, jejak perubahan datanya tetap ada
  var lengkap = teksLaporanPembaruan_(lap, null, 0);
  if (!sebelumnya) props.setProperty(tanda, now_() + ' · ' + JSON.stringify({ sisip: lap.sisip, ubah: lap.ubah, bentrok: lap.bentrok.length }).slice(0, 8000));
  try { append_('IMPOR_LOG', [{ waktu: now_(), jenis: sebelumnya ? 'pembaruan_data (ulang)' : 'pembaruan_data', catatan: lengkap.slice(0, 45000) }]); } catch (e) { console.warn('IMPOR_LOG gagal', e); }
  audit_({ user_id: 'sistem' }, 'pembaruan_data', 'SPREADSHEET', pkt.id, { sisip: lap.sisip, ubah: lap.ubah, bentrok: lap.bentrok.length });
  MEMO_ = {};
  var hitung;
  try { hitung = hitungSemua_(); } catch (e) { hitung = { galat: String(e && e.message || e) }; }
  tampil('Pembaruan data selesai', teksLaporanPembaruan_(lap, hitung, 12) + '\n\nFile PembaruanData.gs sekarang boleh dihapus dari proyek Apps Script. Buka web app dan muat ulang halaman untuk melihat data baru.');
}

// ============================================================ PERIKSA & PERBAIKI DATA (v1.4.1)
// Kesalahan yang biasa muncul setelah sheet diedit langsung: ID akun ganda (baris akun disalin dari file lain), status
// berhuruf besar ("Aktif"), SISWA.user_id yang menunjuk akun yang sudah dihapus, dan ejaan mapel TKA. Tidak ada baris dihapus.
var PERBAIKAN_SEMUA_ = ['id_ganda_users', 'status_baku', 'tautan_akun_siswa', 'ejaan_mapel_tka'];
var STATUS_BAKU_ = { USERS: ['aktif', 'nonaktif', 'menunggu', 'verifikasi', 'terkunci'], SISWA: ['aktif', 'lulus', 'pindah', 'keluar'] };

function perbaikiData_(jenis, lap) {
  lap = lap || { catatan: [] };
  lap.perbaikan = lap.perbaikan || [];
  withLock_(function () {
    if (jenis.indexOf('id_ganda_users') >= 0) perbaikiIdGandaUsers_(lap);
    if (jenis.indexOf('status_baku') >= 0) bakukanStatus_(lap);
    if (jenis.indexOf('tautan_akun_siswa') >= 0) perbaikiTautanAkunSiswa_(lap);
    if (jenis.indexOf('ejaan_mapel_tka') >= 0) bakukanMapelTka_(lap);
  });
  return lap;
}

/** Dua akun dengan user_id sama membuat sesi tertukar dan reset password mengenai akun yang salah. Perbaikannya (Code.gs,
 *  perbaikiAkunGanda_) sama dengan yang dijalankan aplikasi secara otomatis: akun yang tercatat paling awal mempertahankan
 *  ID-nya, akun lain diberi ID baru, data yang jelas miliknya ikut dipindahkan, dan sesi dengan ID lama diakhiri. */
function perbaikiIdGandaUsers_(lap) {
  perbaikiAkunGanda_(lap);
  // NISN/email yang tercatat di lebih dari satu akun tidak bisa dirapikan otomatis: dilaporkan agar dicek admin
  invalidate_('USERS');
  var per = {};
  rows_('USERS').forEach(function (u) {
    var k = /^\d+$/.test(String(u.username).trim()) ? padNisn_(u.username) : String(u.username || '').trim().toLowerCase();
    if (k) (per[k] = per[k] || []).push(u);
  });
  Object.keys(per).forEach(function (k) {
    if (per[k].length > 1) lap.perbaikan.push('PERLU DICEK: username ' + k + ' tercatat di ' + per[k].length + ' baris USERS (baris ' + per[k].map(function (u) { return u._row; }).join(', ') + '). Nonaktifkan atau hapus baris yang tidak dipakai.');
  });
  invalidate_('SISWA');
  var sw = {};
  rows_('SISWA').forEach(function (x) { if (x.nisn) (sw[x.nisn] = sw[x.nisn] || []).push(x._row); });
  Object.keys(sw).forEach(function (k) {
    if (sw[k].length > 1) lap.perbaikan.push('PERLU DICEK: NISN ' + k + ' tercatat di ' + sw[k].length + ' baris SISWA (baris ' + sw[k].join(', ') + '). Hapus baris dobel.');
  });
  // ID ganda pada data siswa (TO, prestasi, laporan hasil, konseling, target) ikut dirapikan
  if (typeof rapikanIdData_ === 'function') {
    var rd = rapikanIdData_();
    Object.keys(rd).forEach(function (k) { lap.perbaikan.push(k + ': ' + rd[k] + ' baris diberi ID baru karena ID-nya dipakai lebih dari satu catatan.'); });
  }
}

function bakukanStatus_(lap) {
  // dibaca langsung dari sheet: aplikasi sudah membaca status berhuruf kecil, tetapi isi sel di sheet ikut dibakukan di sini
  Object.keys(STATUS_BAKU_).forEach(function (n) {
    invalidate_(n);
    var t = table_(n), c = t.header.indexOf('status');
    if (c < 0 || t.sheet.getLastRow() < 2) return;
    var rng = t.sheet.getRange(2, c + 1, t.sheet.getLastRow() - 1, 1), vals = rng.getValues(), ubah = 0;
    t.rows.forEach(function (r) {
      var v = String(vals[r._row - 2][0] === null || vals[r._row - 2][0] === undefined ? '' : vals[r._row - 2][0]), k = v.trim().toLowerCase();
      if (v && v !== k && STATUS_BAKU_[n].indexOf(k) >= 0) {
        vals[r._row - 2][0] = k; ubah++;
        lap.perbaikan.push(n + ' baris ' + r._row + (n === 'USERS' ? ' (' + r.username + ')' : ' (NISN ' + r.nisn + ')') + ': status "' + v + '" → "' + k + '".');
      }
    });
    if (ubah) { tandaiTulis_(n); rng.setValues(vals); }
    invalidate_(n);
  });
}

/** SISWA.user_id menentukan "sudah punya akun". Bila akunnya sudah tidak ada di USERS, siswa tidak bisa masuk maupun
 *  mendaftar ulang: tautan dikosongkan (atau dihubungkan ke akun siswa yang benar bila ada). */
/** SISWA.user_id menunjuk akun siswa ber-NISN sama. Diperbaiki bila kosong padahal akunnya ada, menunjuk akun yang tidak ada,
 *  menunjuk akun lain (bukan akun siswa ini — misalnya akun guru/admin karena ID pernah ganda), atau menunjuk akun nonaktif
 *  padahal siswa punya akun aktif. Bila siswa punya dua akun aktif, tautan yang sudah menunjuk salah satunya dibiarkan. */
function perbaikiTautanAkunSiswa_(lap) {
  invalidate_('USERS'); invalidate_('SISWA');
  var byId = {}, akunSiswa = {};
  rows_('USERS').forEach(function (u) {
    var id = String(u.user_id || '').trim();
    if (id) (byId[id] = byId[id] || []).push(u);
    if (u.role === 'siswa' && u.ref_id && u.status !== 'nonaktif' && u.status !== 'verifikasi') {
      var n = padNisn_(u.ref_id);
      // akun aktif diutamakan daripada akun yang masih menunggu persetujuan
      if (!akunSiswa[n] || (akunSiswa[n].status !== 'aktif' && u.status === 'aktif')) akunSiswa[n] = u;
    }
  });
  rows_('SISWA').forEach(function (s) {
    if (!s.nisn) return;
    var akun = akunSiswa[s.nisn], id = String(s.user_id || '').trim(), pemilik = id ? (byId[id] || []) : [];
    var milikSendiri = pemilik.length === 1 && pemilik[0].role === 'siswa' && padNisn_(pemilik[0].ref_id) === s.nisn;
    var tujuan = null, alasan = '';
    if (id && !pemilik.length) { tujuan = akun ? akun.user_id : ''; alasan = 'akun ' + id + ' tidak ada di USERS'; }
    else if (id && !milikSendiri) { tujuan = akun ? akun.user_id : ''; alasan = 'akun ' + id + ' bukan akun siswa ini (' + pemilik.map(function (u) { return u.username + ' / ' + u.role; }).join(', ') + ')'; }
    else if (id && milikSendiri && pemilik[0].status === 'nonaktif' && akun && akun.user_id !== id) { tujuan = akun.user_id; alasan = 'akun ' + id + ' sudah nonaktif'; }
    else if (!id && akun) { tujuan = akun.user_id; alasan = 'belum ditautkan'; }
    if (tujuan === null || String(tujuan) === id) return;
    update_('SISWA', s, { user_id: tujuan });
    lap.perbaikan.push('SISWA ' + s.rombel + ' NISN ' + s.nisn + ': ' + alasan + ' → ' + (tujuan ? 'dihubungkan ke akunnya (' + tujuan + ')' : 'dikosongkan, siswa bisa mendaftar akun lagi') + '.');
  });
  invalidate_('SISWA');
}
function bakukanMapelTka_(lap) {
  invalidate_('PROFIL_KARIER');
  var n = 0;
  rows_('PROFIL_KARIER').forEach(function (r) {
    var patch = {};
    ['mapel_tka_1', 'mapel_tka_2'].forEach(function (k) {
      var v = r[k] === null || r[k] === undefined ? '' : String(r[k]).trim();
      if (v && bakuMapel_(v) !== v) patch[k] = bakuMapel_(v);
    });
    if (Object.keys(patch).length) { update_('PROFIL_KARIER', r, patch); n++; }
  });
  invalidate_('PROFIL_KARIER');
  if (n) lap.perbaikan.push('PROFIL_KARIER: ejaan mapel TKA dibakukan pada ' + n + ' profil (mis. "kimia" → "Kimia", "ppkn" → "PPKn").');
}

function menuPerbaikiData() {
  var ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch (e) { ui = null; }
  var tampil = function (judul, pesan) { if (ui) ui.alert(judul, pesan, ui.ButtonSet.OK); else console.log(judul + '\n' + pesan); };
  var kurang = cekFile_();
  if (kurang.length) { tampil('File belum lengkap', 'Tempel juga file ' + kurang.join(', ') + ' di editor Apps Script, simpan, lalu jalankan menu ini lagi.'); return; }
  setupDatabase_();
  var lap;
  try { lap = perbaikiData_(PERBAIKAN_SEMUA_); }
  catch (e) { tampil('Pemeriksaan data gagal', String(e && e.message || e) + '\n\nTidak ada data yang dihapus. Coba lagi beberapa saat kemudian.'); return; }
  bumpSemuaTabel_();
  var teks = lap.perbaikan.length ? lap.perbaikan.map(function (x) { return '• ' + x; }).join('\n') : 'Tidak ada yang perlu diperbaiki.';
  if (lap.perbaikan.length) {
    try { append_('IMPOR_LOG', [{ waktu: now_(), jenis: 'perbaikan_data', catatan: teks.slice(0, 45000) }]); } catch (e) { console.warn('IMPOR_LOG gagal', e); }
    audit_({ user_id: 'sistem' }, 'perbaikan_data', 'SPREADSHEET', '', { jumlah: lap.perbaikan.length });
  }
  tampil('Periksa & perbaiki data', teks + (lap.perbaikan.length ? '\n\nTekan "Tarik data" di aplikasi agar perubahan langsung terlihat.' : ''));
}
