/**
 * Career Deck — Fitur.gs
 * Modul lanjutan sesuai blueprint: impor data (rapor, hasil TO, siswa), finalisasi rapor, wizard tahun ajaran,
 * lapor hasil seleksi (alumni) + kalibrasi, konseling, notifikasi, lupa password, psikometri, laporan SAPP per kelas,
 * audit log, cadangan database, dan jadwal otomatis (pagi, cadangan, email mingguan).
 *
 * Semua aksi di file ini didaftarkan di ROUTES_TAMBAHAN_ (dibaca handle_ di Code.gs saat permintaan masuk),
 * jadi urutan file di editor Apps Script tidak berpengaruh.
 */

/** Versi file ini; harus sama dengan CD_VERSION di Code.gs (dicek menu Setup & Admin › Alat). */
var FITUR_VERSION_ = '1.8.0';

// ============================================================ UTIL
function baris_(p, maks) {
  // baris kosong/rusak dari tempelan dilewati (bukan galat server)
  var rows = (Array.isArray(p.rows) ? p.rows : []).filter(function (r) { return r && typeof r === 'object'; });
  maks = maks || 1500;
  if (!rows.length) fail_('VALIDASI', 'Tidak ada baris data');
  if (rows.length > maks) fail_('VALIDASI', 'Maksimal ' + maks + ' baris per impor');
  return rows;
}
function modeImpor_(p) { return p.mode === 'simpan' ? 'simpan' : 'pratinjau'; }
/** NISN dari tempelan: hanya angka 8–10 digit (Excel sering membuang 0 di depan; dilengkapi otomatis). */
function nisnImpor_(v) {
  var raw = String(v === null || v === undefined ? '' : v).replace(/\s/g, '');
  return /^\d{8,10}$/.test(raw) ? padNisn_(raw) : '';
}
/** Isi nama/kelas di pratinjau hanya bila staf berhak atas siswa itu; pesan sama untuk "tidak ada" dan "bukan kelas Anda". */
function cocokSiswaImpor_(user, S, o, err) {
  var s = o.nisn ? S[o.nisn] : null;
  if (!o.nisn) { err.push('NISN harus 8–10 digit angka'); return null; }
  if (!s || !bolehUbahSiswa_(user, s.nisn)) { err.push(user.role === 'wali' ? 'NISN tidak ditemukan di kelas binaan Anda' : 'NISN tidak ditemukan di data siswa'); return null; }
  o.nama = s.nama; o.rombel = s.rombel;
  return s;
}
function bolehUbahSiswa_(user, nisn) { try { akses_(user, nisn, 'ubah'); return true; } catch (e) { return false; } }
function ringkasImpor_(out) {
  var valid = out.filter(function (o) { return !o.galat; });
  return { baris: out, ok: valid.length, galat: out.length - valid.length };
}
/** Hitung ulang prediksi siswa yang datanya berubah (massal bila banyak). */
function hitungUlangSebagian_(nisnList) {
  var uniq = {};
  (nisnList || []).forEach(function (n) { if (n) uniq[n] = 1; });
  var list = Object.keys(uniq);
  if (list.length > 60) { var r = hitungSemua_(); return { jumlah: r.jumlah, massal: true }; }
  list.forEach(function (n) { try { analisis_(n, true); } catch (e) { console.warn('hitung ulang ' + n, e); } });
  return { jumlah: list.length, massal: false };
}
function perluPersetujuan_(s) {
  return String(setting_('wajib_persetujuan_ortu', 'tidak')).toLowerCase() === 'ya' && String(s.persetujuan_ortu || '').indexOf('sudah') !== 0;
}
function cekPersetujuan_(user, s) {
  if (user.role === 'siswa' && perluPersetujuan_(s)) {
    fail_('PERLU_PERSETUJUAN', 'Fitur ini terbuka setelah orang tua menyetujui pengolahan data (lewat akun orang tua atau wali kelas).');
  }
}
function tahunBerikut_(ta) {
  var m = String(ta || '').match(/^(\d{4})\/(\d{4})$/);
  return m ? (+m[1] + 1) + '/' + (+m[2] + 1) : '';
}

// ============================================================ NOTIFIKASI
/** list: [{user_id, jenis, judul, pesan, link}] — ditulis sekaligus dalam satu kunci. Tidak boleh dipanggil di dalam withLock_. */
function notifBanyak_(list) {
  list = (list || []).filter(function (n) { return n && n.user_id; });
  if (!list.length) return 0;
  try {
    withLock_(function () {
      invalidate_('NOTIFIKASI');
      var base = +(nextId_('NOTIFIKASI', 'notif_id', 'NTF-', 7, list.length).replace('NTF-', '')), now = now_();
      append_('NOTIFIKASI', list.map(function (n, i) {
        return { notif_id: 'NTF-' + ('0000000' + (base + i)).slice(-7), user_id: n.user_id, jenis: str_(n.jenis, 20), judul: str_(n.judul, 120),
          pesan: str_(n.pesan, 300), link: str_(n.link, 80), dibaca: '', created_at: now };
      }));
    });
  } catch (e) { console.warn('notifikasi gagal', e); return 0; }
  return list.length;
}
function userSiswa_(nisn) {
  var u = rows_('USERS').filter(function (x) { return x.role === 'siswa' && x.ref_id === nisn && x.status === 'aktif'; })[0];
  return u ? u.user_id : '';
}
function penerimaSiswa_(nisn, tanpaOrtu) {
  var ids = [userSiswa_(nisn)];
  if (!tanpaOrtu) rows_('PARENT_LINK').forEach(function (r) { if (r.nisn === nisn && r.status === 'aktif' && r.parent_user_id) ids.push(r.parent_user_id); });
  return ids.filter(Boolean);
}
/** Notifikasi untuk siswa (dan orang tuanya). Orang tua bisa punya beberapa anak: tautannya membawa NISN agar halaman
 *  anak yang benar yang dibuka. Mengembalikan daftar (belum dikirim) agar bisa digabung dalam satu penulisan. */
function daftarNotifSiswa_(nisn, jenis, judul, pesan, link, tanpaOrtu) {
  var sid = userSiswa_(nisn), list = sid ? [{ user_id: sid, jenis: jenis, judul: judul, pesan: pesan, link: link }] : [];
  if (!tanpaOrtu) rows_('PARENT_LINK').forEach(function (r) {
    if (r.nisn === nisn && r.status === 'aktif' && r.parent_user_id && r.parent_user_id !== sid) list.push({ user_id: r.parent_user_id, jenis: jenis, judul: judul, pesan: pesan, link: (link || 'beranda') + '~' + nisn });
  });
  return list;
}
function notifSiswa_(nisn, jenis, judul, pesan, link, tanpaOrtu) {
  return notifBanyak_(daftarNotifSiswa_(nisn, jenis, judul, pesan, link, tanpaOrtu));
}
/** Staf aktif yang menangani siswa ini: guru BK (dan admin bila diminta) + wali kelas rombelnya. */
function stafUntuk_(nisn, peran) {
  var s = idx_('SISWA', 'nisn')[nisn], rombel = s ? String(s.rombel).toUpperCase() : '';
  var waliBoleh = s && (s.status !== 'lulus' || s.angkatan === angkatanLulusTerakhir_());
  return rows_('USERS').filter(function (u) {
    if (u.status !== 'aktif' || peran.indexOf(u.role) < 0) return false;
    if (u.role !== 'wali') return true;
    return waliBoleh && kelasBinaan_(u).indexOf(rombel) >= 0;
  }).map(function (u) { return u.user_id; });
}
function A_notifikasi(p, user) {
  var list = rows_('NOTIFIKASI').filter(function (n) { return n.user_id === user.user_id; })
    .sort(function (a, b) { return a.created_at === b.created_at ? (a.notif_id < b.notif_id ? 1 : -1) : (a.created_at < b.created_at ? 1 : -1); });
  return { belum: list.filter(function (n) { return n.dibaca !== 'ya'; }).length, items: list.slice(0, 40).map(strip_) };
}
/** "NADIA AZZAHRA PUTRI" → "Nadia Azzahra Putri" untuk teks notifikasi & email. */
function namaRapi_(n) { return String(n || '').toLowerCase().replace(/(^|[\s'’-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
function A_bacaNotifikasi(p, user) {
  var ids = Array.isArray(p.ids) ? p.ids.map(String) : null;
  withLock_(function () {
    invalidate_('NOTIFIKASI');
    var t = table_('NOTIFIKASI'), H = t.header, iU = H.indexOf('user_id'), iD = H.indexOf('dibaca'), iN = H.indexOf('notif_id');
    var last = t.sheet.getLastRow();
    if (last < 2 || iU < 0 || iD < 0) return;
    var vals = t.sheet.getRange(2, 1, last - 1, H.length).getValues(), ubah = false;
    var kolom = vals.map(function (r) {
      var cocok = String(r[iU]) === user.user_id && String(r[iD]) !== 'ya' && (!ids || ids.indexOf(String(r[iN])) >= 0);
      if (cocok) ubah = true;
      return [cocok ? 'ya' : r[iD]];
    });
    if (ubah) { tandaiTulis_('NOTIFIKASI'); t.sheet.getRange(2, iD + 1, kolom.length, 1).setValues(kolom); }
    invalidate_('NOTIFIKASI');
  });
  return A_notifikasi({}, user);
}

// ============================================================ IMPOR RAPOR & FINALISASI
var KOLOM_RAPOR_ = ['rata_kelas', 'rank_kelas', 'n_kelas', 'rata_angkatan', 'rank_angkatan', 'n_angkatan', 'batas_eligible', 'jumlah_nilai'];
function A_imporRapor(p, user) {
  var mode = modeImpor_(p), rows = baris_(p);
  var S = idx_('SISWA', 'nisn'), kuota = +setting_('kuota_eligible_persen', 40) || 40, seen = {}, out = [];
  rows.forEach(function (r, i) {
    var o = { baris: i + 1, nisn: nisnImpor_(r.nisn), semester: numOrNull_(r.semester) }, err = [];
    KOLOM_RAPOR_.forEach(function (k) { o[k] = numOrNull_(r[k]); });
    cocokSiswaImpor_(user, S, o, err);
    if (!(o.semester >= 1 && o.semester <= 6 && Math.round(o.semester) === o.semester)) err.push('Semester harus 1–6');
    if (o.rata_kelas === null && o.rank_angkatan === null) err.push('Isi rata-rata atau peringkat angkatan');
    if (o.rata_kelas !== null && (o.rata_kelas < 0 || o.rata_kelas > 100)) err.push('Rata-rata harus 0–100');
    if (o.rata_angkatan !== null && (o.rata_angkatan < 0 || o.rata_angkatan > 100)) err.push('Rata angkatan harus 0–100');
    if (o.rank_kelas !== null && o.n_kelas !== null && o.rank_kelas > o.n_kelas) err.push('Peringkat kelas melebihi jumlah siswa kelas');
    if (o.rank_angkatan !== null && o.n_angkatan !== null && o.rank_angkatan > o.n_angkatan) err.push('Peringkat angkatan melebihi jumlah angkatan');
    if (o.rank_angkatan !== null && o.n_angkatan === null) err.push('Isi jumlah siswa angkatan');
    if (o.batas_eligible === null && o.n_angkatan) o.batas_eligible = Math.round(kuota / 100 * o.n_angkatan);
    var key = o.nisn + '|' + o.semester;
    if (seen[key]) err.push('Baris ganda (sama dengan baris ' + seen[key] + ')'); else seen[key] = o.baris;
    o.galat = err.join('; ');
    out.push(o);
  });
  var ring = ringkasImpor_(out);
  if (mode === 'pratinjau') return ring;
  if (!ring.ok) fail_('VALIDASI', 'Tidak ada baris yang valid');
  withLock_(function () {
    invalidate_('RINGKASAN_RAPOR');
    var draf = {};
    rows_('RINGKASAN_RAPOR').forEach(function (r) { if (r.status === 'draft') draf[r.nisn + '|' + (+r.semester)] = r; });
    var baru = [], sumber = 'impor ' + user.nama + ' ' + today_();
    out.filter(function (o) { return !o.galat; }).forEach(function (o) {
      var rec = { nisn: o.nisn, semester: o.semester, sumber: sumber, status: 'draft' };
      KOLOM_RAPOR_.forEach(function (k) { rec[k] = o[k] === null ? '' : o[k]; });
      var d = draf[o.nisn + '|' + o.semester];
      if (d) update_('RINGKASAN_RAPOR', d, rec); else baru.push(rec);
    });
    append_('RINGKASAN_RAPOR', baru);
  });
  audit_(user, 'impor_rapor', 'RINGKASAN_RAPOR', '', { baris: ring.ok });
  return { disimpan: ring.ok, galat: ring.galat, draf: drafRapor_(user) };
}
function drafRapor_(user) {
  var S = idx_('SISWA', 'nisn'), g = {};
  rows_('RINGKASAN_RAPOR').forEach(function (r) {
    if (r.status !== 'draft') return;
    var s = S[r.nisn];
    if (!s || !bolehUbahSiswa_(user, s.nisn)) return;
    var k = s.rombel + '|' + r.semester;
    (g[k] = g[k] || { rombel: s.rombel, semester: +r.semester, n: 0, sumber: r.sumber }).n++;
  });
  return Object.keys(g).sort().map(function (k) { return g[k]; });
}
function A_drafRapor(p, user) { return drafRapor_(user); }
/** Draf → final (baris final lama untuk semester yang sama diarsipkan). hapus:true membuang draf. */
function A_finalkanRapor(p, user) {
  var rombel = str_(p.rombel).toUpperCase().replace(/\s+/g, ' '), sem = numOrNull_(p.semester), hapus = p.hapus === true;
  if (!rombel || !sem) fail_('VALIDASI', 'Pilih kelas dan semester');
  var S = idx_('SISWA', 'nisn'), kena = [];
  withLock_(function () {
    invalidate_('RINGKASAN_RAPOR');
    var all = rows_('RINGKASAN_RAPOR');
    var drafts = all.filter(function (r) {
      var s = S[r.nisn];
      return r.status === 'draft' && +r.semester === sem && s && String(s.rombel).toUpperCase() === rombel && bolehUbahSiswa_(user, s.nisn);
    });
    if (!drafts.length) fail_('VALIDASI', 'Tidak ada draf rapor untuk kelas dan semester ini');
    var dk = {};
    drafts.forEach(function (r) { dk[r.nisn] = 1; });
    if (hapus) {
      // hanya baris draf yang dihapus, dari bawah ke atas (sheet tidak ditulis ulang, rapor final tidak tersentuh)
      var t = table_('RINGKASAN_RAPOR'), H = t.header;
      drafts.slice().sort(function (a, b) { return b._row - a._row; }).forEach(function (r) {
        var v = t.sheet.getRange(r._row, 1, 1, H.length).getValues()[0];
        var isi = function (k) { var i = H.indexOf(k); return i < 0 ? '' : str_(nv_(k, v[i])); };
        if (isi('nisn') !== str_(r.nisn) || +isi('semester') !== +r.semester || isi('status').toLowerCase() !== 'draft') gagalBasi_('RINGKASAN_RAPOR', 'Data rapor baru saja berubah. Muat ulang lalu coba lagi.');
        tandaiTulis_('RINGKASAN_RAPOR');
        t.sheet.deleteRow(r._row);
      });
      invalidate_('RINGKASAN_RAPOR');
    } else {
      all.forEach(function (r) { if (dk[r.nisn] && +r.semester === sem && (r.status === 'final' || !r.status)) update_('RINGKASAN_RAPOR', r, { status: 'arsip' }); });
      drafts.forEach(function (r) { update_('RINGKASAN_RAPOR', r, { status: 'final', sumber: str_(r.sumber, 150) + ' · final ' + user.nama }); });
    }
    kena = Object.keys(dk);
  });
  audit_(user, hapus ? 'hapus_draf_rapor' : 'finalkan_rapor', 'RINGKASAN_RAPOR', rombel + ' smt ' + sem, { n: kena.length });
  var h = null;
  if (!hapus) {
    h = hitungUlangSebagian_(kena);
    var list = [];
    kena.forEach(function (n) { list = list.concat(daftarNotifSiswa_(n, 'rapor', 'Rapor semester ' + sem + ' sudah final', 'Peringkat angkatan dan prediksi peluang sudah diperbarui.', 'akademik')); });
    notifBanyak_(list);
  }
  return { jumlah: kena.length, dihapus: hapus, hitung: h, draf: drafRapor_(user) };
}

// ============================================================ IMPOR HASIL TO
function A_imporTO(p, user) {
  var mode = modeImpor_(p), rows = baris_(p, 3000), jenis = str_(p.jenis_tes).toUpperCase();
  var struk = master_().struktur[jenis];
  if (!struk || !struk.length) fail_('VALIDASI', 'Jenis tes tidak dikenal');
  var S = idx_('SISWA', 'nisn'), t = today_(), out = [], seen = {};
  rows.forEach(function (r, i) {
    var o = { baris: i + 1, nisn: nisnImpor_(r.nisn), tanggal: isoDate_(r.tanggal), nama_to: str_(r.nama_to, 80), penyelenggara: str_(r.penyelenggara, 60), skor: {} }, err = [];
    cocokSiswaImpor_(user, S, o, err);
    if (!o.tanggal) err.push('Tanggal yyyy-mm-dd wajib');
    else if (o.tanggal > t) err.push('Tanggal di masa depan');
    if (!o.nama_to) o.nama_to = 'TO ' + jenis + (o.tanggal ? ' ' + o.tanggal : '');
    var n = 0;
    struk.forEach(function (sub) {
      var raw = r[sub.kode] !== undefined ? r[sub.kode] : r[String(sub.kode).toLowerCase()];
      var v = numOrNull_(raw);
      if (v === null) return;
      if (v < +sub.skor_min || v > +sub.skor_max) err.push(sub.kode + ' di luar rentang ' + sub.skor_min + '–' + sub.skor_max);
      else { o.skor[sub.kode] = v; n++; }
    });
    if (!n) err.push('Tidak ada skor subtes');
    var key = o.nisn + '|' + o.tanggal + '|' + o.nama_to.toLowerCase();
    if (seen[key]) err.push('Baris ganda (sama dengan baris ' + seen[key] + ')'); else seen[key] = o.baris;
    o.galat = err.join('; ');
    out.push(o);
  });
  var ring = ringkasImpor_(out);
  if (mode === 'pratinjau') return ring;
  if (!ring.ok) fail_('VALIDASI', 'Tidak ada baris yang valid');
  var dilewati = 0, disimpan = [];
  withLock_(function () {
    invalidate_('HASIL_TO');
    var ada = {}, ke = {};
    rows_('HASIL_TO').forEach(function (r) {
      var j = String(r.jenis_tes).toUpperCase();
      // TO yang sudah dihapus atau ditolak tidak menghalangi impor ulang dengan skor yang benar
      if (r.status_verif !== 'dihapus' && r.status_verif !== 'ditolak') ada[r.nisn + '|' + j + '|' + r.tanggal + '|' + String(r.nama_to).toLowerCase()] = 1;
      if (j === jenis) ke[r.nisn] = Math.max(ke[r.nisn] || 0, +r.to_ke || 0);
    });
    var masuk = out.filter(function (o) {
      if (o.galat) return false;
      var k = o.nisn + '|' + jenis + '|' + o.tanggal + '|' + o.nama_to.toLowerCase();
      if (ada[k]) { dilewati++; return false; }
      ada[k] = 1;   // baris yang sama dua kali dalam satu tempelan hanya disimpan sekali
      return true;
    });
    // blok ID dipesan sekaligus agar tidak bentrok dengan TO yang dibuat sesudahnya
    var next = masuk.length ? +(nextId_('HASIL_TO', 'to_id', 'TO-', 6, masuk.length).replace('TO-', '')) : 0, now = now_(), baru = [];
    masuk.forEach(function (o) {
      var id = 'TO-' + ('000000' + (next++)).slice(-6);
      ke[o.nisn] = (ke[o.nisn] || 0) + 1;
      disimpan.push(o.nisn);
      Object.keys(o.skor).forEach(function (kode) {
        baru.push({ to_id: id, nisn: o.nisn, jenis_tes: jenis, to_ke: ke[o.nisn], nama_to: o.nama_to, tanggal: o.tanggal, subtes: kode, skor: o.skor[kode],
          penyelenggara: o.penyelenggara || 'Sekolah', status_verif: 'terverifikasi', input_oleh: user.user_id, bukti_url: '', created_at: now, catatan: 'impor massal ' + user.nama });
      });
    });
    append_('HASIL_TO', baru);
  });
  bumpVer_('TO');
  audit_(user, 'impor_to', 'HASIL_TO', jenis, { disimpan: disimpan.length, dilewati: dilewati });
  var h = hitungUlangSebagian_(disimpan);
  return { disimpan: disimpan.length, dilewati: dilewati, galat: ring.galat, hitung: h };
}

// ============================================================ IMPOR SISWA (admin)
var POLA_ROMBEL_ = /^(X|XI|XII) \S+$/;
function A_imporSiswa(p, user) {
  var mode = modeImpor_(p), rows = baris_(p, 2000), S = idx_('SISWA', 'nisn'), seen = {}, out = [];
  rows.forEach(function (r, i) {
    var o = {
      baris: i + 1, nisn: nisnImpor_(r.nisn), nis: str_(r.nis, 20), nama: str_(r.nama, 80).toUpperCase(), jk: str_(r.jk, 1).toUpperCase(),
      tgl_lahir: isoDate_(r.tgl_lahir), tempat_lahir: str_(r.tempat_lahir, 40).toUpperCase(),
      rombel: str_(r.rombel, 12).toUpperCase().replace(/\s+/g, ' '), angkatan: str_(r.angkatan, 6).toUpperCase(),
      asal_smp: str_(r.asal_smp, 80).toUpperCase(), kabupaten_kota: str_(r.kabupaten_kota, 40).toUpperCase(), wali_kelas: str_(r.wali_kelas, 80)
    }, err = [];
    if (!o.nisn) err.push('NISN harus 8–10 digit angka (tanpa huruf atau tanda baca)');
    if (!o.nama) err.push('Nama wajib');
    if (!o.tgl_lahir) err.push('Tanggal lahir yyyy-mm-dd wajib');
    if (!POLA_ROMBEL_.test(o.rombel)) err.push('Rombel seperti "X 1", "XI 2", "XII 3"');
    o.kelas = o.rombel.split(' ')[0];
    if (o.jk && ['L', 'P'].indexOf(o.jk) < 0) err.push('JK harus L atau P');
    if (o.angkatan && !/^A\d{1,3}$/.test(o.angkatan)) err.push('Angkatan seperti A18');
    o.aksi = S[o.nisn] ? 'perbarui' : 'baru';
    if (S[o.nisn]) { o.nama_lama = S[o.nisn].nama; o.rombel_lama = S[o.nisn].rombel; }
    if (o.aksi === 'baru' && !o.angkatan) err.push('Angkatan wajib untuk siswa baru');
    if (seen[o.nisn]) err.push('NISN ganda (sama dengan baris ' + seen[o.nisn] + ')'); else seen[o.nisn] = o.baris;
    o.galat = err.join('; ');
    out.push(o);
  });
  var ring = ringkasImpor_(out);
  if (mode === 'pratinjau') return ring;
  if (!ring.ok) fail_('VALIDASI', 'Tidak ada baris yang valid');
  var nBaru = 0, nUbah = 0;
  withLock_(function () {
    invalidate_('SISWA');
    var S2 = idx_('SISWA', 'nisn'), baru = [];
    out.filter(function (o) { return !o.galat; }).forEach(function (o) {
      var rec = {};
      ['nis', 'nama', 'jk', 'tgl_lahir', 'tempat_lahir', 'kelas', 'rombel', 'angkatan', 'asal_smp', 'kabupaten_kota', 'wali_kelas'].forEach(function (k) { if (o[k]) rec[k] = o[k]; });
      var ada = S2[o.nisn];
      if (ada) { update_('SISWA', ada, rec); nUbah++; }
      else { rec.nisn = o.nisn; rec.status = 'aktif'; baru.push(rec); nBaru++; }
    });
    append_('SISWA', baru);
  });
  audit_(user, 'impor_siswa', 'SISWA', '', { baru: nBaru, diperbarui: nUbah });
  return { baru: nBaru, diperbarui: nUbah, galat: ring.galat };
}

// ============================================================ WIZARD TAHUN AJARAN (admin)
/** "X 1" → "XI 1", "XI-2" → "XII-2", "XI.IPA" → "XII.IPA", "X" → "XI". null bila tidak berawalan X/XI yang dipisah spasi/tanda baca. */
function geserRombel_(rombel) {
  var m = String(rombel || '').replace(/\s+/g, ' ').trim().toUpperCase().match(/^(XI|X)(?=$|[\s\-._\/])(.*)$/);
  return m ? ({ X: 'XI', XI: 'XII' }[m[1]] + m[2]) : null;
}
function A_tahunAjaranBaru(p, user) {
  var jalankan = p.mode === 'jalankan';
  var cur = String(setting_('tahun_ajaran', '')).trim(), next = tahunBerikut_(cur);
  if (!next) fail_('VALIDASI', 'Isi pengaturan tahun_ajaran dengan format seperti 2026/2027 terlebih dahulu');
  var aktif = rows_('SISWA').filter(function (s) { return s.status === 'aktif' || !s.status; });
  var n = { lulus: 0, ke_xii: 0, ke_xi: 0, lain: 0 };
  aktif.forEach(function (s) {
    var k = String(s.kelas).toUpperCase();
    if (k === 'XII') n.lulus++; else if (k === 'XI') n.ke_xii++; else if (k === 'X') n.ke_xi++; else n.lain++;
  });
  var bt = String(setting_('batas_target', '')), btBaru = /^\d{4}-\d{2}-\d{2}$/.test(bt) ? (+bt.slice(0, 4) + 1) + bt.slice(4) : '';
  var info = {
    tahun_ajaran_lama: cur, tahun_ajaran_baru: next, batas_target_lama: bt, batas_target_baru: btBaru, jumlah: n,
    draf_rapor: rows_('RINGKASAN_RAPOR').filter(function (r) { return r.status === 'draft'; }).length,
    antrean: hitungAntrean_({ role: 'admin' }, false),
    contoh: (function () {
      var peta = {};
      aktif.forEach(function (s) { if (String(s.kelas).toUpperCase() !== 'XII') { var ke = geserRombel_(s.rombel); if (ke) peta[String(s.rombel).toUpperCase()] = ke; } });
      return Object.keys(peta).sort().map(function (k) { return { dari: k, ke: peta[k] }; });
    })(),
    // rombel kelas X/XI yang namanya tidak bisa dinaikkan otomatis (harus dirapikan dulu di sheet SISWA)
    tak_terpetakan: (function () {
      var t = {};
      aktif.forEach(function (s) { var k = String(s.kelas).toUpperCase(); if ((k === 'X' || k === 'XI') && !geserRombel_(s.rombel)) t[String(s.rombel) || '(kosong)'] = 1; });
      return Object.keys(t).sort();
    })(),
    // kelas X berisi lebih dari satu angkatan: kemungkinan siswa baru sudah diimpor sebelum kenaikan kelas
    angkatan_x: (function () {
      var a = {};
      aktif.forEach(function (s) { if (String(s.kelas).toUpperCase() === 'X') a[s.angkatan || '(kosong)'] = 1; });
      return Object.keys(a).sort();
    })()
  };
  if (!jalankan) return info;
  if (str_(p.konfirmasi).toUpperCase() !== 'NAIK KELAS') fail_('VALIDASI', 'Ketik NAIK KELAS untuk konfirmasi');
  if (info.tak_terpetakan.length) fail_('VALIDASI', 'Nama rombel berikut tidak bisa dinaikkan otomatis: ' + info.tak_terpetakan.join(', ') + '. Ubah dulu di sheet SISWA ke format seperti "X 1" atau "XI 2", lalu jalankan lagi.');
  // cegah dijalankan dua kali (klik ulang, dua admin, atau percobaan ulang setelah galat)
  if (str_(p.tahun_ajaran_lama) !== cur) fail_('TAHUN_AJARAN_BERUBAH', 'Tahun ajaran sudah berubah menjadi ' + cur + '. Muat ulang halaman ini.');
  var tanda = 'ROLLOVER_' + next;
  if (PropertiesService.getScriptProperties().getProperty(tanda)) fail_('TAHUN_AJARAN_BERUBAH', 'Kenaikan kelas ke ' + next + ' sudah pernah dijalankan.');
  var cad = backupSekarang_('sebelum tahun ajaran ' + next.replace('/', '-'));
  withLock_(function () {
    invalidate_('SETTINGS');
    MEMO_.__master = null;
    var skrg = '';
    rows_('SETTINGS').forEach(function (r) { if (r.key === 'tahun_ajaran') skrg = String(r.value).trim(); });
    if (skrg !== cur || PropertiesService.getScriptProperties().getProperty(tanda)) fail_('TAHUN_AJARAN_BERUBAH', 'Kenaikan kelas sudah dijalankan oleh pengguna lain. Muat ulang halaman ini.');
    invalidate_('SISWA');
    var t = table_('SISWA'), H = t.header, sh = t.sheet, last = sh.getLastRow();
    if (last < 2) fail_('VALIDASI', 'Sheet SISWA kosong');
    var iK = H.indexOf('kelas'), iR = H.indexOf('rombel'), iS = H.indexOf('status');
    var vals = sh.getRange(2, 1, last - 1, H.length).getValues().map(function (row) {
      row = row.map(function (v, i) { return v instanceof Date ? nv_(H[i], v) : v; });
      // status dibaca sama seperti pratinjau ("Aktif"/"AKTIF" yang diketik manual tetap dianggap aktif)
      var st = String(row[iS] || '').trim().toLowerCase();
      if (!st || st === 'aktif') {
        if (st) row[iS] = 'aktif';
        var k = String(row[iK]).trim().toUpperCase();
        if (k === 'XII') row[iS] = 'lulus';
        else if (k === 'XI' || k === 'X') { row[iK] = k === 'XI' ? 'XII' : 'XI'; var rb = geserRombel_(row[iR]); if (rb) row[iR] = rb; }
      }
      return row.map(function (v, i) { return typeof v === 'string' && v.charAt(0) !== "'" ? cellVal_(H[i], v) : v; });
    });
    tandaiTulis_('SISWA');
    sh.getRange(2, 1, vals.length, H.length).setValues(vals);
    // SISWA sudah berubah: pasang penanda sekarang agar percobaan ulang tidak menaikkan kelas dua kali
    PropertiesService.getScriptProperties().setProperty(tanda, now_() + ' ' + user.user_id);
    invalidate_('SISWA');
    invalidate_('SETTINGS');
    try {
      var btL = '', btB = '';
      rows_('SETTINGS').forEach(function (r) {
        if (r.key === 'tahun_ajaran') update_('SETTINGS', r, { value: next });
        // dibaca ulang di dalam kunci: nilai pratinjau bisa sudah diubah pengguna lain
        if (r.key === 'batas_target') { btL = str_(r.value); btB = isoDate_(btL) ? (+btL.slice(0, 4) + 1) + btL.slice(4) : ''; if (btB) update_('SETTINGS', r, { value: btB }); }
      });
      if (btB) sinkronKalenderBatasTarget_(btL, btB);
    } catch (e) {
      fail_('KESALAHAN_SERVER', 'Kelas sudah dinaikkan, tetapi pengaturan tahun_ajaran gagal diperbarui. Ubah tahun_ajaran menjadi ' + next + ' di Admin › Pengaturan (jangan jalankan ulang).');
    }
  });
  bumpVer_('MASTER');
  audit_(user, 'tahun_ajaran_baru', 'SISWA', next, n);
  MEMO_ = {};
  var h = hitungSemua_();
  info.selesai = true; info.cadangan = cad.nama; info.hitung = h;
  return info;
}

// ============================================================ LAPOR HASIL SELEKSI (alumni) & KALIBRASI
var HASIL_SELEKSI_ = ['diterima', 'tidak_diterima', 'cadangan', 'mengundurkan_diri'];
function hasilSiswa_(nisn) {
  var s = idx_('SISWA', 'nisn')[nisn], akun = s ? akunSiswa_(s) : '';
  return ambil_('ALUMNI', nisn).filter(function (a) { return a.status_verif !== 'dihapus'; })
    .map(function (a) { var o = strip_(a); o.oleh_siswa = unggahanSiswa_(a, akun); return o; })
    .sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
}
/** Isian laporan hasil seleksi (dipakai saat melapor dan saat mengubah laporan). */
function isianHasil_(p) {
  var m = master_(), jalur = str_(p.jalur).toUpperCase(), hasil = str_(p.hasil);
  if (!SC.NAMA_JALUR[jalur] && ['UMPN', 'LAINNYA'].indexOf(jalur) < 0) fail_('VALIDASI', 'Jalur tidak dikenal');
  if (HASIL_SELEKSI_.indexOf(hasil) < 0) fail_('VALIDASI', 'Pilih hasil seleksi');
  var prodi = m.prodi[str_(p.prodi_id)] || null, pt = prodi ? m.pt[prodi.pt_id] : (m.pt[str_(p.pt_id)] || null);
  var namaKampus = pt ? pt.nama : str_(p.nama_kampus, 100), namaProdi = prodi ? prodi.nama_prodi : str_(p.nama_prodi, 100);
  if (!namaKampus) fail_('VALIDASI', 'Pilih kampus dari daftar atau tulis namanya');
  var skor = numOrNull_(p.skor_utbk);
  if (skor !== null && (skor < 0 || skor > 1000)) fail_('VALIDASI', 'Skor UTBK 0–1000');
  var tahun = str_(p.tahun, 4) || today_().slice(0, 4);
  if (!/^20\d{2}$/.test(tahun)) fail_('VALIDASI', 'Tahun tidak valid');
  return { jalur: jalur, hasil: hasil, prodi: prodi, pt: pt, nama_kampus: namaKampus, nama_prodi: namaProdi, skor: skor, tahun: tahun, catatan: str_(p.catatan, 200) };
}
/** Label peluang target yang sama saat siswa mendaftar (untuk kalibrasi prediksi). */
function labelSaatDaftar_(nisn, prodi) {
  if (!prodi) return '';
  var tg = ambil_('TARGET', nisn).filter(function (x) { return x.prodi_id === prodi.prodi_id && x.status !== 'nonaktif'; })[0];
  return tg ? String(tg.label || '') : '';
}
function laporanGanda_(nisn, f, kecuali) {
  return ambil_('ALUMNI', nisn).some(function (a) {
    return a.alumni_id !== kecuali && a.jalur === f.jalur && String(a.nama_kampus) === f.nama_kampus && String(a.nama_prodi) === f.nama_prodi && ['ditolak', 'dihapus'].indexOf(a.status_verif) < 0;
  });
}
function A_laporHasil(p, user) {
  if (['siswa', 'wali', 'bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var s = akses_(user, user.role === 'siswa' ? user.ref_id : p.nisn, 'ubah');
  if (!(String(s.kelas).toUpperCase() === 'XII' || s.status === 'lulus')) fail_('VALIDASI', 'Lapor hasil seleksi dibuka untuk kelas XII dan alumni');
  var f = isianHasil_(p), label = labelSaatDaftar_(s.nisn, f.prodi);
  var staf = ['wali', 'bk', 'admin'].indexOf(user.role) >= 0;
  var id = withLock_(function () {
    invalidate_('ALUMNI');
    if (laporanGanda_(s.nisn, f, '')) fail_('VALIDASI', 'Hasil untuk jalur, kampus, dan prodi ini sudah dilaporkan');
    var nid = nextId_('ALUMNI', 'alumni_id', 'ALM-', 5), now = now_();
    append_('ALUMNI', [{ alumni_id: nid, nisn: s.nisn, nama: s.nama, angkatan: s.angkatan, tahun: f.tahun, jalur: f.jalur, pt_id: f.pt ? f.pt.pt_id : '',
      prodi_id: f.prodi ? f.prodi.prodi_id : '', nama_kampus: f.nama_kampus, nama_prodi: f.nama_prodi, hasil: f.hasil, skor_utbk: f.skor === null ? '' : f.skor,
      label_saat_daftar: label, status_verif: staf ? 'terverifikasi' : 'menunggu', verif_oleh: staf ? user.nama : '', catatan: f.catatan,
      created_at: now, updated_at: now, input_oleh: user.user_id }]);
    return nid;
  });
  audit_(user, 'lapor_hasil', 'ALUMNI', id, { nisn: s.nisn, hasil: f.hasil });
  return { alumni_id: id, hasil_seleksi: hasilSiswa_(s.nisn) };
}
/** Ubah laporan: siswa (laporannya sendiri → diverifikasi ulang) atau wali kelas/BK/admin (langsung terverifikasi). */
function A_ubahLaporHasil(p, user) {
  var id = str_(p.alumni_id);
  var awal = barisCatatan_('ALUMNI', 'alumni_id', id, p.nisn, 'Laporan')[0];
  if (awal.status_verif === 'dihapus') fail_('VALIDASI', 'Laporan tidak ditemukan atau sudah dihapus');
  var hak = bolehKelolaUnggahan_(user, awal, 'Laporan hasil seleksi');
  var f = isianHasil_(p);
  var info = withLock_(function () {
    invalidate_('ALUMNI');
    var a = barisCatatan_('ALUMNI', 'alumni_id', id, awal.nisn, 'Laporan')[0];
    if (a.status_verif === 'dihapus') fail_('VALIDASI', 'Laporan tidak ditemukan atau sudah dihapus');
    if (laporanGanda_(a.nisn, f, id)) fail_('VALIDASI', 'Hasil untuk jalur, kampus, dan prodi ini sudah dilaporkan');
    var prodiBaru = f.prodi ? f.prodi.prodi_id : '', lama = { status: a.status_verif, hasil: a.hasil, kampus: a.nama_kampus, prodi: a.nama_prodi, jalur: a.jalur, skor: a.skor_utbk };
    var patch = { tahun: f.tahun, jalur: f.jalur, pt_id: f.pt ? f.pt.pt_id : '', prodi_id: prodiBaru, nama_kampus: f.nama_kampus, nama_prodi: f.nama_prodi,
      hasil: f.hasil, skor_utbk: f.skor === null ? '' : f.skor, catatan: f.catatan, updated_at: now_(),
      status_verif: hak.staf ? 'terverifikasi' : 'menunggu', verif_oleh: hak.staf ? user.nama : '' };
    if (String(a.prodi_id || '') !== prodiBaru) patch.label_saat_daftar = labelSaatDaftar_(a.nisn, f.prodi);
    update_('ALUMNI', a, patch);
    return { nisn: a.nisn, lama: lama, judul: f.nama_kampus + (f.nama_prodi ? ' · ' + f.nama_prodi : '') };
  });
  audit_(user, 'ubah_hasil', 'ALUMNI', id, { nisn: info.nisn, sebelum: info.lama, hasil: f.hasil, jalur: f.jalur, kampus: f.nama_kampus });
  if (hak.staf) kabari_(info.nisn, 'hasil', 'Laporan hasil seleksi diperbaiki guru', info.judul + ' — diperbaiki ' + user.nama + ' dan sudah terverifikasi', 'hasil', true);
  else if (info.lama.status === 'terverifikasi') kabariWali_(info.nisn, 'Laporan hasil seleksi diubah siswa', namaSiswa_(info.nisn) + ' mengubah laporan ' + info.judul + '. Periksa di menu Verifikasi.', 'verifikasi');
  return { alumni_id: id, hasil_seleksi: hasilSiswa_(info.nisn) };
}
function A_hapusLaporHasil(p, user) {
  var id = str_(p.alumni_id), info = null;
  withLock_(function () {
    invalidate_('ALUMNI');
    var a = barisCatatan_('ALUMNI', 'alumni_id', id, p.nisn, 'Laporan')[0];
    if (a.status_verif === 'dihapus') fail_('VALIDASI', 'Laporan ini sudah dihapus');
    var hak = bolehKelolaUnggahan_(user, a, 'Laporan hasil seleksi', true);
    info = { nisn: a.nisn, status: a.status_verif, judul: a.nama_kampus + (a.nama_prodi ? ' · ' + a.nama_prodi : ''), staf: hak.staf };
    update_('ALUMNI', a, { status_verif: 'dihapus', updated_at: now_() });
  });
  audit_(user, 'hapus_hasil', 'ALUMNI', id, { nisn: info.nisn, status_sebelum: info.status });
  if (!info.staf && info.status === 'terverifikasi') kabariWali_(info.nisn, 'Siswa menghapus laporan hasil seleksi', namaSiswa_(info.nisn) + ' menghapus laporan ' + info.judul + ' (sebelumnya terverifikasi).', 'siswa~' + info.nisn + '~hasil');
  if (info.staf) kabari_(info.nisn, 'hasil', 'Laporan hasil seleksi dihapus guru', info.judul + ' — dihapus ' + user.nama, 'hasil', true);
  return { hasil_seleksi: hasilSiswa_(info.nisn) };
}
function A_verifikasiHasil(p, user) {
  var id = str_(p.alumni_id), setuju = p.keputusan === 'setuju', alasan = str_(p.alasan, 200);
  if (!setuju && !alasan) fail_('VALIDASI', 'Isi alasan penolakan');
  var a = withLock_(function () {
    invalidate_('ALUMNI');
    var r = barisCatatan_('ALUMNI', 'alumni_id', id, p.nisn, 'Laporan')[0];
    akses_(user, r.nisn, 'ubah');
    if (r.status_verif !== 'menunggu') fail_('VALIDASI', 'Laporan ini sudah diproses atau dihapus');
    update_('ALUMNI', r, { status_verif: setuju ? 'terverifikasi' : 'ditolak', verif_oleh: user.nama, catatan: setuju ? r.catatan : alasan, updated_at: now_() });
    return r;
  });
  notifSiswa_(a.nisn, 'hasil', setuju ? 'Laporan hasil seleksi diverifikasi' : 'Laporan hasil seleksi ditolak',
    a.nama_kampus + (a.nama_prodi ? ' · ' + a.nama_prodi : '') + (setuju ? '' : ' — ' + alasan), 'hasil', true);
  audit_(user, 'verifikasi_hasil', 'ALUMNI', id, { setuju: setuju });
  return hitungAntrean_(user, true);
}
function A_dataAlumni(p, user) {
  var rows = rows_('ALUMNI').filter(function (a) { return a.status_verif === 'terverifikasi'; });
  if (user.role === 'wali') rows = rows.filter(function (a) { return bolehLihat_(user, a.nisn); });
  var semuaTahun = {};
  rows.forEach(function (a) { semuaTahun[a.tahun] = 1; });
  var th = str_(p.tahun);
  if (th) rows = rows.filter(function (a) { return String(a.tahun) === th; });
  var st = master_().settings, harap = {
    'Aman': +st.peluang_aman || 0.8, 'Kompetitif': +st.peluang_kompetitif || 0.55,
    'Menantang': +st.peluang_menantang || 0.27, 'Sangat Menantang': +st.peluang_sangat_menantang || 0.08
  };
  var minSampel = +st.min_sampel_alumni || 5;
  var grup = function (f, meta) {
    var g = {};
    rows.forEach(function (a) {
      var k = f(a) || '—';
      var o = g[k] = g[k] || meta(k);
      o.n++; if (a.hasil === 'diterima') o.diterima++;
    });
    return Object.keys(g).map(function (k) { var o = g[k]; o.persen = o.n ? Math.round(o.diterima / o.n * 100) : null; o.cukup = o.n >= minSampel; return o; });
  };
  var urutLabel = ['Aman', 'Kompetitif', 'Menantang', 'Sangat Menantang'];
  var kal = grup(function (a) { return urutLabel.indexOf(a.label_saat_daftar) >= 0 ? a.label_saat_daftar : 'Tanpa label'; },
    function (k) { return { label: k, n: 0, diterima: 0, harapan: harap[k] === undefined ? null : Math.round(harap[k] * 100) }; })
    .sort(function (a, b) { var ia = urutLabel.indexOf(a.label), ib = urutLabel.indexOf(b.label); return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib); });
  var perJalur = grup(function (a) { return a.jalur; }, function (k) { return { jalur: k, nama: SC.NAMA_JALUR[k] || k, n: 0, diterima: 0 }; })
    .sort(function (a, b) { return b.n - a.n; });
  var perKampus = grup(function (a) { return a.nama_kampus; }, function (k) { return { kampus: k, n: 0, diterima: 0 }; })
    .sort(function (a, b) { return b.diterima - a.diterima || b.n - a.n; }).slice(0, 12);
  var siswaDiterima = {};
  rows.forEach(function (a) { if (a.hasil === 'diterima') siswaDiterima[a.nisn] = 1; });
  return {
    jumlah: rows.length, diterima: rows.filter(function (a) { return a.hasil === 'diterima'; }).length,
    siswa: Object.keys(rows.reduce(function (o, a) { o[a.nisn] = 1; return o; }, {})).length, siswa_diterima: Object.keys(siswaDiterima).length,
    kalibrasi: kal, per_jalur: perJalur, per_kampus: perKampus, min_sampel: minSampel,
    tahun: Object.keys(semuaTahun).sort().reverse(),
    daftar: rows.slice(-300).reverse().map(strip_)
  };
}

// ============================================================ KONSELING
var TOPIK_KONSELING_ = ['Pilihan jurusan & kampus', 'Strategi SNBP / SNBT', 'Sekolah kedinasan', 'Beasiswa & biaya', 'Belajar & try out', 'Pribadi / keluarga', 'Lainnya'];
/** Apakah pengajuan ini milik akun yang sedang masuk (baris lama tanpa pengaju_user_id: dicocokkan dari diajukan_oleh). */
function milikKonseling_(k, user) {
  if (k.pengaju_user_id) return k.pengaju_user_id === user.user_id;
  if (user.role === 'siswa') return k.diajukan_oleh === 'siswa' && k.nisn === user.ref_id;
  if (user.role === 'ortu') return String(k.diajukan_oleh) === 'orang tua: ' + user.nama;
  return false;
}
/**
 * Riwayat konseling untuk siswa / orang tua. Isi percakapan hanya untuk pengaju dan guru BK:
 * pihak lain (siswa ↔ orang tua) hanya melihat topik, status, dan jadwal; topik pribadi/keluarga pihak lain disembunyikan.
 */
function konselingSiswa_(nisn, user) {
  return ambil_('KONSELING', nisn).map(function (k) {
    if (milikKonseling_(k, user)) { var o = strip_(k); o.milik = true; return o; }
    if (k.topik === 'Pribadi / keluarga') return null;
    return { konseling_id: k.konseling_id, nisn: k.nisn, topik: k.topik, status: k.status, jadwal: k.jadwal, tempat: k.tempat, staf_nama: k.staf_nama,
      diajukan_oleh: k.diajukan_oleh, created_at: k.created_at, updated_at: k.updated_at, milik: false };
  }).filter(Boolean).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
}
/** Penerima kabar jawaban BK: hanya pengaju. */
function pengajuKonseling_(k) {
  if (k.pengaju_user_id) return [k.pengaju_user_id];
  return k.diajukan_oleh === 'siswa' ? [userSiswa_(k.nisn)].filter(Boolean) : penerimaSiswa_(k.nisn).filter(function (u) { return u !== userSiswa_(k.nisn); });
}
/** Cakupan antrean konseling: siswa aktif + alumni (BK/admin semua; wali hanya alumni angkatan terakhir kelasnya lewat akses_). */
function lingkupKonseling_(user) {
  var out = {};
  lingkupSiswa_(user).forEach(function (s) { out[s.nisn] = s; });
  rows_('SISWA').forEach(function (s) { if (s.status === 'lulus' && !out[s.nisn] && bolehLihat_(user, s.nisn)) out[s.nisn] = s; });
  return out;
}
function bolehLihat_(user, nisn) { try { akses_(user, nisn, 'lihat'); return true; } catch (e) { return false; } }
function A_ajukanKonseling(p, user) {
  if (['siswa', 'ortu'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var s = akses_(user, user.role === 'siswa' ? user.ref_id : (p.nisn || anak_(user)[0]), 'ubah');
  cekPersetujuan_(user, s);
  var topik = str_(p.topik, 60), pesan = str_(p.pesan, 1000), pref = str_(p.preferensi_waktu, 120);
  if (TOPIK_KONSELING_.indexOf(topik) < 0) fail_('VALIDASI', 'Pilih topik');
  if (pesan.length < 5) fail_('VALIDASI', 'Tulis singkat hal yang ingin dibicarakan');
  rateLimit_('kons:' + user.user_id, 6, 86400);
  var id = withLock_(function () {
    invalidate_('KONSELING');
    var terbuka = ambil_('KONSELING', s.nisn).filter(function (k) { return k.status === 'diajukan' && milikKonseling_(k, user); }).length;
    if (terbuka >= 2) fail_('VALIDASI', 'Masih ada 2 pengajuan Anda yang menunggu jawaban guru BK');
    var nid = nextId_('KONSELING', 'konseling_id', 'KNS-', 5), now = now_();
    append_('KONSELING', [{ konseling_id: nid, nisn: s.nisn, diajukan_oleh: user.role === 'ortu' ? 'orang tua: ' + user.nama : 'siswa', topik: topik, pesan: pesan,
      pengaju_user_id: user.user_id, preferensi_waktu: pref, status: 'diajukan', jadwal: '', tempat: '', staf_user_id: '', staf_nama: '', catatan_staf: '', respon_siswa: '', rating: '',
      created_at: now, updated_at: now }]);
    return nid;
  });
  audit_(user, 'ajukan_konseling', 'KONSELING', id, { nisn: s.nisn });
  notifBanyak_(stafUntuk_(s.nisn, ['bk']).map(function (u) {
    return { user_id: u, jenis: 'konseling', judul: 'Pengajuan konseling baru', pesan: topik + ' — ' + namaRapi_(s.nama) + ' (' + s.rombel + ')', link: 'konseling' };
  }));
  return { daftar: konselingSiswa_(s.nisn, user), topik: TOPIK_KONSELING_ };
}
function A_konseling(p, user) {
  if (user.role === 'siswa' || user.role === 'ortu') {
    var nisn = user.role === 'siswa' ? user.ref_id : (p.nisn || anak_(user)[0]);
    if (!nisn) return { daftar: [], topik: TOPIK_KONSELING_ };
    var s = akses_(user, nisn, 'lihat');
    return { daftar: konselingSiswa_(s.nisn, user), topik: TOPIK_KONSELING_ };
  }
  if (['bk', 'admin', 'wali', 'pimsek'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var lingkup = lingkupKonseling_(user);
  var semua = rows_('KONSELING').filter(function (k) { return lingkup[k.nisn]; });
  var hitung = { diajukan: 0, dijadwalkan: 0, selesai: 0, ditolak: 0, dibatalkan: 0 };
  semua.forEach(function (k) { if (hitung[k.status] !== undefined) hitung[k.status]++; });
  var st = str_(p.status), urut = { diajukan: 1, dijadwalkan: 2, selesai: 3, ditolak: 4, dibatalkan: 5 };
  var bolehIsi = user.role === 'bk' || user.role === 'admin';
  var list = semua.filter(function (k) { return !st || k.status === st; }).map(function (k) {
    var o = strip_(k); o.nama = lingkup[k.nisn].nama; o.rombel = lingkup[k.nisn].rombel;
    // isi percakapan konseling hanya untuk guru BK/admin; wali kelas & pimpinan melihat topik, status, dan jadwal
    if (!bolehIsi) { delete o.pesan; delete o.catatan_staf; delete o.respon_siswa; delete o.rating; }
    return o;
  }).sort(function (a, b) {
    var d = (urut[a.status] || 9) - (urut[b.status] || 9);
    if (d) return d;
    if (a.status === 'diajukan') return a.created_at < b.created_at ? -1 : 1;
    if (a.status === 'dijadwalkan') return a.jadwal < b.jadwal ? -1 : 1;
    return a.updated_at < b.updated_at ? 1 : -1;
  });
  return { daftar: list.slice(0, 300), hitung: hitung, topik: TOPIK_KONSELING_, boleh_jawab: bolehIsi };
}
function A_jawabKonseling(p, user) {
  if (['bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var id = str_(p.konseling_id), aksi = str_(p.aksi);
  if (['jadwalkan', 'selesai', 'tolak'].indexOf(aksi) < 0) fail_('VALIDASI', 'Aksi tidak dikenal');
  var jadwal = str_(p.jadwal, 16).replace('T', ' '), tempat = str_(p.tempat, 80), cat = str_(p.catatan, 500);
  if (aksi === 'jadwalkan' && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(jadwal)) fail_('VALIDASI', 'Isi tanggal dan jam konseling');
  if (aksi === 'tolak' && !cat) fail_('VALIDASI', 'Isi alasan atau saran untuk siswa');
  var k = withLock_(function () {
    invalidate_('KONSELING');
    var r = rows_('KONSELING').filter(function (x) { return x.konseling_id === id; })[0];
    if (!r) fail_('VALIDASI', 'Pengajuan tidak ditemukan');
    akses_(user, r.nisn, 'ubah');
    if (['selesai', 'ditolak', 'dibatalkan'].indexOf(r.status) >= 0) fail_('VALIDASI', 'Pengajuan ini sudah ditutup');
    var patch = { staf_user_id: user.user_id, staf_nama: user.nama, updated_at: now_() };
    if (aksi === 'jadwalkan') { patch.status = 'dijadwalkan'; patch.jadwal = jadwal; patch.tempat = tempat || 'Ruang BK'; if (cat) patch.catatan_staf = cat; }
    if (aksi === 'selesai') { patch.status = 'selesai'; if (cat) patch.catatan_staf = cat; }
    if (aksi === 'tolak') { patch.status = 'ditolak'; patch.catatan_staf = cat; }
    update_('KONSELING', r, patch);
    return r;
  });
  var judul = { jadwalkan: 'Konseling dijadwalkan', selesai: 'Sesi konseling selesai', tolak: 'Pengajuan konseling belum dapat dilayani' }[aksi];
  var pesan = aksi === 'jadwalkan' ? k.jadwal + ' · ' + k.tempat + (k.catatan_staf ? ' — ' + k.catatan_staf : '') : aksi === 'selesai' ? 'Beri tanggapan tentang sesi ini di menu Konseling.' : k.catatan_staf;
  // hanya pengaju yang dikabari (catatan BK bisa bersifat pribadi)
  var akunPengaju = idx_('USERS', 'user_id');
  notifBanyak_(pengajuKonseling_(k).map(function (u) {
    // orang tua bisa punya beberapa anak: tautannya membawa NISN agar konseling anak yang benar yang dibuka
    var a = akunPengaju[u];
    return { user_id: u, jenis: 'konseling', judul: judul, pesan: pesan, link: a && a.role === 'ortu' ? 'konseling~' + k.nisn : 'konseling' };
  }));
  audit_(user, 'jawab_konseling', 'KONSELING', id, { aksi: aksi });
  return A_konseling({ status: str_(p.filter) }, user);
}
function A_batalKonseling(p, user) {
  if (['siswa', 'ortu'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var id = str_(p.konseling_id);
  var nisn = withLock_(function () {
    invalidate_('KONSELING');
    var r = rows_('KONSELING').filter(function (x) { return x.konseling_id === id; })[0];
    if (!r) fail_('VALIDASI', 'Pengajuan tidak ditemukan');
    akses_(user, r.nisn, 'ubah');
    if (!milikKonseling_(r, user)) fail_('AKSES_DITOLAK', 'Pengajuan hanya bisa dibatalkan oleh yang mengajukan');
    if (['diajukan', 'dijadwalkan'].indexOf(r.status) < 0) fail_('VALIDASI', 'Pengajuan ini sudah ditutup');
    update_('KONSELING', r, { status: 'dibatalkan', updated_at: now_() });
    return r.nisn;
  });
  return { daftar: konselingSiswa_(nisn, user), topik: TOPIK_KONSELING_ };
}
function A_responKonseling(p, user) {
  if (['siswa', 'ortu'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var id = str_(p.konseling_id), respon = str_(p.respon, 500), rating = numOrNull_(p.rating);
  if (rating === null || rating < 1 || rating > 5 || Math.round(rating) !== rating) fail_('VALIDASI', 'Pilih nilai 1–5');
  var nisn = withLock_(function () {
    invalidate_('KONSELING');
    var r = rows_('KONSELING').filter(function (x) { return x.konseling_id === id; })[0];
    if (!r || !milikKonseling_(r, user)) fail_('VALIDASI', 'Pengajuan tidak ditemukan');
    akses_(user, r.nisn, 'lihat');
    if (r.status !== 'selesai') fail_('VALIDASI', 'Tanggapan diberikan setelah sesi selesai');
    update_('KONSELING', r, { respon_siswa: respon, rating: rating, updated_at: now_() });
    return r.nisn;
  });
  return { daftar: konselingSiswa_(nisn, user), topik: TOPIK_KONSELING_ };
}

// ============================================================ LUPA PASSWORD
function A_mintaReset(p) {
  var uname = str_(p.username, 120).toLowerCase(), tgl = isoDate_(p.tgl_lahir);
  if (!uname) fail_('VALIDASI', 'Isi NISN atau email');
  if (!tgl) fail_('VALIDASI', 'Isi tanggal lahir siswa (orang tua: tanggal lahir anak)');
  var key = /^\d+$/.test(uname) ? padNisn_(uname) : uname;
  rateLimit_('reset:' + key, 3, 3600);
  var t0 = Date.now(), pesan = 'Bila data cocok, permintaan diteruskan ke wali kelas atau guru BK. Password baru diberikan langsung oleh mereka.';
  try { return mintaReset_(key, tgl, pesan); }
  finally {
    // lama respons dibuat seragam (±1,6–2 detik) agar tidak membedakan akun yang ada dan tidak ada
    var sisa = 1600 + Math.floor(Math.random() * 400) - (Date.now() - t0);
    if (sisa > 0) { try { Utilities.sleep(sisa); } catch (e) { /* abaikan */ } }
  }
}
function mintaReset_(key, tgl, pesan) {
  pastikanAkunUnik_();
  var S = idx_('SISWA', 'nisn');
  // akun staf direset langsung oleh admin; siswa perlu tanggal lahir sendiri; orang tua perlu tanggal lahir salah satu anaknya.
  // Bila NISN/email tercatat di lebih dari satu baris, hanya diteruskan bila tepat satu akun yang cocok.
  var calon = rows_('USERS').filter(function (x) {
    var un = /^\d+$/.test(str_(x.username)) ? padNisn_(x.username) : str_(x.username).toLowerCase();
    if (!(un === key || (x.email && samaUsername_(x.email, key)))) return false;
    if (x.status === 'nonaktif' || x.status === 'verifikasi' || ['siswa', 'ortu'].indexOf(x.role) < 0) return false;
    return x.role === 'siswa' ? !!(S[x.ref_id] && S[x.ref_id].tgl_lahir === tgl) : anak_(x).some(function (n) { return S[n] && S[n].tgl_lahir === tgl; });
  });
  if (calon.length !== 1) return { pesan: pesan };
  var u = calon[0];
  // batas global hanya menghitung permintaan yang cocok, jadi tebakan acak tidak bisa menghabiskan kuota siswa asli
  rateLimit_('reset-cocok', 120, 3600);
  var baru = withLock_(function () {
    invalidate_('PERMINTAAN_RESET');
    if (rows_('PERMINTAAN_RESET').some(function (r) { return r.user_id === u.user_id && samaUsername_(r.username, u.username) && r.status === 'menunggu'; })) return false;
    var now = now_();
    append_('PERMINTAAN_RESET', [{ req_id: nextId_('PERMINTAAN_RESET', 'req_id', 'RST-', 5), user_id: u.user_id, username: u.username, nama: u.nama,
      role: u.role, nisn: u.role === 'siswa' ? u.ref_id : '', status: 'menunggu', diproses_oleh: '', created_at: now, updated_at: now }]);
    return true;
  });
  // kabari staf yang berwenang (wali kelas & BK untuk siswa; BK untuk orang tua)
  if (baru) {
    var penerima = u.role === 'siswa' ? stafUntuk_(u.ref_id, ['wali', 'bk']) : rows_('USERS').filter(function (x) { return x.role === 'bk' && x.status === 'aktif'; }).map(function (x) { return x.user_id; });
    notifBanyak_(penerima.map(function (id) { return { user_id: id, jenis: 'reset', judul: 'Permintaan reset password', pesan: namaRapi_(u.nama) + (u.role === 'ortu' ? ' (orang tua)' : ''), link: 'verifikasi' }; }));
  }
  return { pesan: pesan };
}
/** Sama dengan aturan A_resetPassword: admin semua; BK siswa & ortu; wali siswa kelas binaan. */
function bolehProsesReset_(user, req) {
  if (user.role === 'admin') return true;
  if (user.role === 'bk') return req.role === 'siswa' || req.role === 'ortu';
  if (user.role === 'wali') return req.role === 'siswa' && bolehUbahSiswa_(user, req.nisn);
  return false;
}
/** Akun pemohon reset: ID dan username di permintaan harus menunjuk akun yang sama. Bila ID-nya sudah berubah (dirapikan),
 *  dicari lewat username + peran. Tidak pernah jatuh ke akun lain yang kebetulan memakai ID itu. */
function akunPermintaan_(req) {
  pastikanAkunUnik_();
  var g = grupAkun_(), byId = (g.per[str_(req.user_id)] || []).filter(function (u) { return samaUsername_(u.username, req.username); });
  if (byId.length === 1) return byId[0];
  var byName = rows_('USERS').filter(function (u) { return samaUsername_(u.username, req.username) && u.role === req.role; });
  if (byName.length === 1) return byName[0];
  fail_('VALIDASI', 'Akun pemohon tidak ditemukan atau sudah berubah. Abaikan permintaan ini dan minta pemohon mengajukan lagi.');
}
function A_prosesReset(p, user) {
  var id = str_(p.req_id), tolak = p.aksi === 'tolak';
  var cari = function () { invalidate_('PERMINTAAN_RESET'); return rows_('PERMINTAAN_RESET').filter(function (x) { return x.req_id === id; })[0]; };
  var req = withLock_(function () {
    var r = cari();
    if (!r || r.status !== 'menunggu') fail_('VALIDASI', 'Permintaan tidak ditemukan atau sudah diproses');
    if (!bolehProsesReset_(user, r)) fail_('AKSES_DITOLAK');
    update_('PERMINTAAN_RESET', r, { status: tolak ? 'ditolak' : 'diproses', diproses_oleh: user.nama, updated_at: now_() });
    return strip_(r);
  });
  var hasil = null;
  if (!tolak) {
    try { var akun = akunPermintaan_(req); hasil = A_resetPassword({ user_id: akun.user_id, username: akun.username }, user); }
    catch (e) {
      try { withLock_(function () { var r = cari(); if (r) update_('PERMINTAAN_RESET', r, { status: 'menunggu', diproses_oleh: '', updated_at: now_() }); }); } catch (e2) { console.warn('permintaan reset gagal dikembalikan', e2); }
      throw e;
    }
    // password baru sudah tersimpan: langkah sesudahnya tidak boleh membuat password itu hilang dari layar
    try { withLock_(function () { var r = cari(); if (r) update_('PERMINTAAN_RESET', r, { status: 'selesai', updated_at: now_() }); }); } catch (e) { console.warn('status permintaan reset belum diperbarui', e); }
  }
  audit_(user, 'proses_reset', 'PERMINTAAN_RESET', id, { tolak: tolak });
  var antrean = null;
  try { antrean = hitungAntrean_(user, true); } catch (e) { console.warn('hitung antrean gagal', e); }
  return { hasil: hasil, antrean: antrean };
}

// ============================================================ PSIKOMETRI (BK)
function A_simpanPsikometri(p, user) {
  if (['bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var s = akses_(user, p.nisn, 'ubah'), d = p.data || {}, patch = {};
  ['r', 'i', 'a', 's', 'e', 'c', 'verbal', 'numerik', 'logika', 'spasial'].forEach(function (k) {
    if (d[k] === undefined) return;
    var v = numOrNull_(d[k]);
    if (v !== null && (v < 0 || v > 100)) fail_('VALIDASI', 'Skor ' + k.toUpperCase() + ' harus 0–100');
    patch[k] = v === null ? '' : v;
  });
  ['iq_1', 'iq_2'].forEach(function (k) {
    if (d[k] === undefined) return;
    var v = numOrNull_(d[k]);
    if (v !== null && (v < 40 || v > 200)) fail_('VALIDASI', 'Skor IQ harus 40–200');
    patch[k] = v === null ? '' : v;
  });
  if (d.mbti !== undefined) {
    var mb = str_(d.mbti, 4).toUpperCase();
    if (mb && !/^[EI][SN][TF][JP]$/.test(mb)) fail_('VALIDASI', 'MBTI 4 huruf, misalnya INTJ');
    patch.mbti = mb;
  }
  ['kategori_iq', 'rekom_teks', 'peminatan'].forEach(function (k) { if (d[k] !== undefined) patch[k] = str_(d[k], 200); });
  // psikogram (v1.5.0): kemampuan berpikir, kepribadian, sikap kerja — skala 0–6 seperti laporan psikotes
  kolomAspekPsiko_().forEach(function (k) {
    if (d[k] === undefined) return;
    var v = numOrNull_(d[k]);
    if (v !== null && (v < 0 || v > 6)) fail_('VALIDASI', 'Nilai psikogram harus 0–6');
    patch[k] = v === null ? '' : v;
  });
  // mapel paket peminatan (v1.4.1): daftar dipisah koma/titik koma/baris baru, disimpan "A, B, C" tanpa duplikat
  if (d.mapel_peminatan !== undefined) patch.mapel_peminatan = daftarMapel_(d.mapel_peminatan);
  var kode = d.kode_riasec !== undefined ? str_(d.kode_riasec, 3).toUpperCase() : '';
  if (kode && !/^[RIASEC]{3}$/.test(kode)) fail_('VALIDASI', 'Kode RIASEC 3 huruf dari R, I, A, S, E, C');
  var enam = ['r', 'i', 'a', 's', 'e', 'c'];
  if (!kode && enam.every(function (k) { return patch[k] !== undefined && patch[k] !== ''; })) {
    kode = enam.slice().sort(function (x, y) { return patch[y] - patch[x]; }).slice(0, 3).join('').toUpperCase();
  }
  if (kode || d.kode_riasec !== undefined) patch.kode_riasec = kode;
  patch.tanggal = isoDate_(d.tanggal) || today_();
  patch.sumber = 'aplikasi (' + user.nama + ')';
  withLock_(function () {
    if (patch.mapel_peminatan !== undefined) pastikanKolom_('PSIKOMETRI', ['mapel_peminatan']);
    var aspekBaru = kolomAspekPsiko_().filter(function (k) { return patch[k] !== undefined; });
    if (aspekBaru.length) pastikanKolom_('PSIKOMETRI', aspekBaru);
    invalidate_('PSIKOMETRI');
    var row = terakhir_(ambil_('PSIKOMETRI', s.nisn));
    if (row) update_('PSIKOMETRI', row, patch);
    else { patch.nisn = s.nisn; append_('PSIKOMETRI', [patch]); }
  });
  audit_(user, 'simpan_psikometri', 'PSIKOMETRI', s.nisn, Object.keys(patch));
  return paketSiswa_(user, analisis_(s.nisn, true), true);
}

/** "Biologi; kimia , Biologi" -> "Biologi, Kimia" (ejaan dibakukan, tanpa duplikat, maks. 8 mapel). */
function daftarMapel_(v) {
  var seen = {}, out = [];
  String(v === null || v === undefined ? '' : v).split(/[,;\n|]+/).forEach(function (x) {
    x = bakuMapel_(x);
    if (!x || seen[x.toLowerCase()] || out.length >= 8) return;
    seen[x.toLowerCase()] = 1; out.push(x);
  });
  return out.join(', ');
}

// Laporan SAPP (per kelas & per siswa): lihat bagian "LAPORAN SAPP PER SISWA (v1.5.0)" di bawah.

// ============================================================ AUDIT & CADANGAN
function A_auditLog(p, user) {
  var n = Math.min(500, Math.max(20, +p.limit || 200)), q = str_(p.q).toLowerCase(), U = idx_('USERS', 'user_id');
  var rows = rows_('AUDIT_LOG');
  var nama = function (r) { return U[r.user_id] ? U[r.user_id].nama : r.user_id; };
  var list = q ? rows.filter(function (r) { return (r.aksi + ' ' + r.ref + ' ' + r.detail + ' ' + nama(r)).toLowerCase().indexOf(q) >= 0; }) : rows;
  return { total: rows.length, items: list.slice(-n).reverse().map(function (r) { var o = strip_(r); o.nama = nama(r); return o; }) };
}
function folderBackup_() {
  var id = setting_('folder_backup_id', ''), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); } catch (e) { f = null; } }
  if (!f) {
    f = DriveApp.createFolder('CareerDeck_Backup');
    var fid = f.getId();
    withLock_(function () {
      invalidate_('SETTINGS');
      var row = rows_('SETTINGS').filter(function (r) { return r.key === 'folder_backup_id'; })[0];
      if (row) update_('SETTINGS', row, { value: fid });
      else append_('SETTINGS', [{ key: 'folder_backup_id', value: fid, keterangan: 'Folder Drive cadangan (otomatis)' }]);
    });
    bumpVer_('MASTER');
  }
  return f;
}
/** Salin spreadsheet ke folder CareerDeck_Backup. Hanya salinan "(harian)" yang dipangkas; salinan manual & sebelum wizard permanen. */
function backupSekarang_(alasan) {
  var ss = ss_(), folder = folderBackup_();
  var nama = ss.getName() + ' — cadangan ' + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH.mm') + (alasan ? ' (' + alasan + ')' : '');
  DriveApp.getFileById(ss.getId()).makeCopy(nama, folder);
  var simpan = Math.max(3, +setting_('backup_simpan', 14) || 14), harian = [], semua = 0, it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(); semua++; if (/\(harian\)$/.test(f.getName())) harian.push(f); }
  harian.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  var buang = harian.slice(simpan);
  buang.forEach(function (f) { try { f.setTrashed(true); } catch (e) { /* abaikan */ } });
  PropertiesService.getScriptProperties().setProperty('LAST_BACKUP', now_());
  return { nama: nama, jumlah: semua - buang.length };
}
function A_backupSekarang(p, user) {
  var r = backupSekarang_('manual ' + user.nama);
  audit_(user, 'backup', 'DRIVE', r.nama, '');
  return r;
}

// ============================================================ JADWAL OTOMATIS
/** 05.00 — pengingat tenggat 7 hari ke depan (sekali per item per minggu) dan bersih-bersih data lama. */
function jobPagi() {
  tandaiJob_('jobPagi');
  MEMO_ = {};
  try { pastikanAkunUnik_(); } catch (e) { console.warn('perapian akun gagal', e); }
  var t = today_(), batas = addDaysIso_(t, 7), seminggu = addDaysIso_(t, -7), sudah = {}, list = [];
  rows_('NOTIFIKASI').forEach(function (n) { if (n.jenis === 'tenggat' && String(n.created_at).slice(0, 10) >= seminggu) sudah[n.user_id + '|' + n.pesan] = 1; });
  rows_('RINGKASAN_SISWA').forEach(function (r) {
    var tt = String(r.tenggat_terdekat || ''), i = tt.indexOf('|');
    if (i < 10) return;
    var tgl = tt.slice(0, 10), teks = tt.slice(i + 1);
    if (tgl < t || tgl > batas) return;
    var uid = userSiswa_(r.nisn);
    var pesan = teks + ' — tenggat ' + tgl;
    if (!uid || sudah[uid + '|' + pesan]) return;
    list.push({ user_id: uid, jenis: 'tenggat', judul: 'Tenggat dalam 7 hari', pesan: pesan, link: 'checklist' });
  });
  notifBanyak_(list);
  try { bersihkanDaftarStaf_(); } catch (e) { console.warn('bersih pendaftaran guru gagal', e); }
  try {
    withLock_(function () {
      invalidate_('NOTIFIKASI'); invalidate_('PERMINTAAN_RESET');
      var tua = addDaysIso_(t, -120);
      var n = table_('NOTIFIKASI').rows, sisaN = n.filter(function (x) { return String(x.created_at).slice(0, 10) >= tua; });
      if (sisaN.length !== n.length) rewrite_('NOTIFIKASI', sisaN.map(strip_));
      var r = table_('PERMINTAAN_RESET').rows, lama = addDaysIso_(t, -60);
      var sisaR = r.filter(function (x) { return x.status === 'menunggu' || String(x.updated_at).slice(0, 10) >= lama; });
      if (sisaR.length !== r.length) rewrite_('PERMINTAAN_RESET', sisaR.map(strip_));
    });
  } catch (e) { console.warn('bersih data lama gagal', e); }
  // catatan galat disimpan 30 hari
  try {
    if (ss_().getSheetByName('LOG_GALAT')) {
      withLock_(function () {
        invalidate_('LOG_GALAT');
        var g = table_('LOG_GALAT').rows, batasG = addDaysIso_(t, -30);
        var sisaG = g.filter(function (x) { return String(x.waktu).slice(0, 10) >= batasG; });
        if (sisaG.length !== g.length) rewrite_('LOG_GALAT', sisaG.map(strip_));
      });
    }
  } catch (e) { console.warn('bersih log galat gagal', e); }
  // pemeriksaan sistem harian: masalah baru dikabarkan ke admin (dan guru BK untuk masalah serius)
  var periksa = null;
  try { periksa = periksaHarian_(); } catch (e) { console.warn('pemeriksaan harian gagal', e); }
  return { pengingat: list.length, periksa: periksa ? periksa.ringkas : null };
  // salinan halaman siswa disiapkan sebelum jam sekolah (berlaku 6 jam)
  try { MEMO_ = {}; siapkanMassal_(0, 150000); } catch (e) { console.warn('siapkan salinan pagi gagal', e); }
}
function jobBackup() { tandaiJob_('jobBackup'); return backupSekarang_('harian'); }
/** Senin 06.00 — ringkasan mingguan ke email guru BK, wali kelas, dan admin (bila email_ringkasan = ya). */
function jobRingkasanMingguan() {
  tandaiJob_('jobRingkasanMingguan');
  if (String(setting_('email_ringkasan', 'ya')).toLowerCase() !== 'ya') return { dikirim: 0 };
  MEMO_ = {};
  var url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (e) { url = ''; }
  var sekolah = setting_('sekolah', ''), dikirim = 0;
  rows_('USERS').filter(function (u) { return ['bk', 'admin', 'wali'].indexOf(u.role) >= 0 && u.status === 'aktif' && /@/.test(String(u.email || '')); }).forEach(function (u) {
    try {
      var user = strip_(u);
      var ant = hitungAntrean_(user, false) || {}, st = statistik_(user, {}), perh = perhatian_(user).slice(0, 10);
      var kons = user.role === 'wali' ? 0 : rows_('KONSELING').filter(function (k) { return k.status === 'diajukan'; }).length;
      var esc = function (x) { return String(x === null || x === undefined ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
      var baris = function (k, v) { return '<tr><td style="padding:4px 12px 4px 0;color:#555">' + esc(k) + '</td><td style="padding:4px 0;font-weight:bold">' + esc(v) + '</td></tr>'; };
      var html = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#132420">' +
        '<h2 style="color:#0d5e57;margin:0 0 4px">Career Deck — ringkasan mingguan</h2><p style="margin:0 0 12px;color:#555">' + esc(sekolah) + ' · ' + esc(today_()) + '</p>' +
        '<table>' + baris('Siswa dalam cakupan', st.jumlah_siswa) + baris('Sudah punya target', st.punya_target) +
        baris('Menunggu verifikasi', (ant.n_to || 0) + ' TO · ' + (ant.n_prestasi || 0) + ' prestasi · ' + (ant.n_hasil || 0) + ' hasil seleksi') +
        baris('Permintaan reset password', ant.n_reset || 0) + (user.role === 'wali' ? '' : baris('Pengajuan konseling baru', kons)) +
        (user.role === 'admin' ? baris('Pendaftaran akun guru menunggu', ant.n_staf || 0) : '') + '</table>' +
        (perh.length ? '<h3 style="margin:16px 0 6px">Perlu perhatian</h3><ul>' + perh.map(function (x) { return '<li>' + esc(namaRapi_(x.nama)) + ' (' + esc(x.rombel) + ') — ' + esc(x.alasan) + '</li>'; }).join('') + '</ul>' : '') +
        (url ? '<p><a href="' + esc(url) + '" style="color:#0d5e57">Buka Career Deck</a></p>' : '') +
        '<p style="color:#888;font-size:12px">Email otomatis. Nonaktifkan lewat Admin › Pengaturan › email_ringkasan.</p></div>';
      MailApp.sendEmail({ to: u.email, subject: 'Career Deck — ringkasan mingguan ' + today_(), htmlBody: html, name: 'Career Deck' });
      dikirim++;
    } catch (e) { console.warn('email ringkasan gagal ' + u.email, e); }
  });
  return { dikirim: dikirim };
}

// ============================================================ HALAMAN DEPAN (gerbang) — diedit admin & guru BK
// [teks bawaan, panjang maksimal]. Nilai kosong di SETTINGS = teks bawaan, sehingga teks bawaan versi berikutnya tetap terpakai.
var TEKS_GERBANG_ = {
  gerbang_judul: ['Satu pintu menuju kampus impianmu.', 120],
  gerbang_deskripsi: ['Lihat peluangmu di setiap jalur, skor yang perlu dikejar, syarat dan dokumen yang belum lengkap, serta beasiswa yang cocok — untuk PTN, Politeknik, PTS, dan Sekolah Kedinasan.', 400],
  pintu_ptn_judul: ['PTN · Politeknik · PTS · Kedinasan', 80],
  pintu_ptn_isi: ['Target kampus, prediksi peluang per jalur, Peta Kebutuhan 8 dimensi, jadwal seleksi, dan pendampingan guru BK.', 300],
  pintu_ptn_chip: ['SNBP, UTBK-SNBT, Mandiri, PMDK-PN, PTS, SSCASN', 200],
  pintu_ptn_tombol: ['Masuk PTN & Kedinasan', 40],
  pintu_ptln_judul: ['Kuliah Luar Negeri (PTLN)', 80],
  pintu_ptln_isi: ['Program Study Abroad sekolah: persiapan IELTS, pemilihan kampus, dan beasiswa luar negeri.', 300],
  pintu_ptln_tombol: ['Masuk PTLN', 40],
  pintu_ptln_nonaktif: ['Layanan PTLN sedang dalam pemeliharaan', 80],
  pintu_rt_judul: ['Ruang Tumbuh', 80],
  pintu_rt_isi: ['Layanan wellbeing dan konseling siswa: ruang aman untuk bercerita, didampingi guru BK dan wali kelas.', 300],
  pintu_rt_tombol: ['Masuk Ruang Tumbuh', 40],
  pintu_rt_nonaktif: ['Layanan Ruang Tumbuh belum tersedia', 80]
};
var JALUR_KALENDER_ = ['TKA', 'SNBP', 'SNBT', 'MANDIRI', 'PMDK_PN', 'UMPN', 'PTS', 'SSCASN', 'TNI_POLRI', 'BEASISWA', 'SEKOLAH', 'LAINNYA'];
var KATEGORI_KALENDER_ = ['Semua', 'PTN', 'Politeknik', 'PTS', 'Kedinasan'];
var MAKS_PENGUMUMAN_ = 3;
function teksGerbang_() {
  var st = master_().settings, out = {};
  Object.keys(TEKS_GERBANG_).forEach(function (k) { out[k] = str_(st[k]) || TEKS_GERBANG_[k][0]; });
  return out;
}
function tautanAman_(v) { return /^https:\/\/\S+$/.test(String(v || '')) ? String(v) : ''; }
// nilai yang mungkin diketik manual di spreadsheet: bandingkan tanpa peduli huruf besar/kecil
function penting_(x) { return /^penting$/i.test(str_(x.tingkat)); }
function disembunyikan_(x) { return x.tampil === false || /^(tidak|false|no|0)$/i.test(str_(x.tampil)); }
/** Pengumuman yang tayang hari ini dari daftar mentah: maks. 3, "penting" lebih dulu, lalu yang terbaru. */
function pengumumanTayang_(list) {
  var t = today_();
  return (list || []).filter(function (x) {
    return str_(x.judul) && !disembunyikan_(x) && (!x.mulai || String(x.mulai) <= t) && (!x.sampai || String(x.sampai) >= t);
  }).sort(function (a, b) {
    var pa = penting_(a) ? 0 : 1, pb = penting_(b) ? 0 : 1;
    if (pa !== pb) return pa - pb;
    if (String(a.mulai) !== String(b.mulai)) return String(a.mulai) < String(b.mulai) ? 1 : -1;
    return String(a.pengumuman_id) < String(b.pengumuman_id) ? 1 : -1;
  }).slice(0, MAKS_PENGUMUMAN_);
}
/** Untuk halaman gerbang publik: tanpa ID dan nama pembuat. */
function pengumumanAktif_() {
  return pengumumanTayang_(master_().pengumuman).map(function (x) {
    return { judul: str_(x.judul), isi: str_(x.isi), tautan: tautanAman_(x.tautan), tingkat: penting_(x) ? 'penting' : 'info', sampai: x.sampai || '' };
  });
}
function urutPengumuman_() {
  return rows_('PENGUMUMAN').map(strip_).sort(function (a, b) {
    if (String(a.mulai) !== String(b.mulai)) return String(a.mulai) < String(b.mulai) ? 1 : -1;
    return String(a.pengumuman_id) < String(b.pengumuman_id) ? 1 : -1;
  });
}
function hasilPengumuman_() {
  var list = urutPengumuman_();
  return { pengumuman: list, tayang: pengumumanTayang_(list).map(function (x) { return str_(x.pengumuman_id); }) };
}
function urutKalender_() {
  return rows_('KALENDER_SELEKSI').map(strip_).sort(function (a, b) {
    if (String(a.tgl_mulai) !== String(b.tgl_mulai)) return String(a.tgl_mulai) < String(b.tgl_mulai) ? -1 : 1;
    return String(a.event_id) < String(b.event_id) ? -1 : 1;
  });
}
/** Jadwal "Batas penetapan … target" (jalur Agenda sekolah) yang tanggal selesainya = batas_target mencerminkan pengaturan itu. */
function adalahBatasTarget_(e) { return String(e.jalur || '').toUpperCase() === 'SEKOLAH' && /batas[\s\S]*target/i.test(String(e.nama || '')); }
/** Satu-satunya jadwal yang terhubung dengan batas_target (bila ada beberapa yang cocok: ID terkecil). */
function eventBatasTarget_(rows, bt) {
  if (!isoDate_(bt)) return null;
  return rows.filter(function (r) { return adalahBatasTarget_(r) && str_(r.tgl_selesai) === bt; })
    .sort(function (a, b) { return String(a.event_id) < String(b.event_id) ? -1 : 1; })[0] || null;
}
function hasilKalender_(tambahan) {
  var bt = str_(master_().settings.batas_target), list = urutKalender_(), hub = eventBatasTarget_(list, bt);
  var out = { kalender: list, batas_target: bt, batas_target_event: hub ? str_(hub.event_id) : '' };
  for (var k in (tambahan || {})) out[k] = tambahan[k];
  return out;
}
/** Geser jadwal batas target di kalender saat batas_target berubah (Pengaturan / kenaikan kelas). Dipanggil di dalam kunci. */
function sinkronKalenderBatasTarget_(lama, baru) {
  if (!isoDate_(lama) || !isoDate_(baru) || lama === baru) return 0;
  try {
    invalidate_('KALENDER_SELEKSI');
    var r = eventBatasTarget_(rows_('KALENDER_SELEKSI'), lama);
    if (!r) return 0;
    // jadwal beberapa hari digeser utuh (tanggal mulai ikut bergeser sejauh tanggal selesai)
    var hari = Math.round((Date.parse(baru + 'T00:00:00Z') - Date.parse(lama + 'T00:00:00Z')) / 86400000), m = isoDate_(r.tgl_mulai);
    update_('KALENDER_SELEKSI', r, { tgl_mulai: m ? addDaysIso_(m, hari) : baru, tgl_selesai: baru });
    return 1;
  } catch (e) { console.warn('sinkron kalender batas target gagal', e); return 0; }
}
/** Isi ID yang kosong/ganda (baris yang diketik manual di spreadsheet) agar setiap baris bisa diubah & dihapus satu per satu. */
function pastikanIdUnik_(sheet, field, prefix, width) {
  var bermasalah = function (rows) {
    var seen = {};
    return rows.some(function (r) { var k = str_(r[field]); if (!k || seen[k]) return true; seen[k] = 1; return false; });
  };
  try { if (!bermasalah(rows_(sheet))) return 0; } catch (e) { return 0; }   // sheet belum ada (Setup belum dijalankan)
  var n = 0;
  withLock_(function () {
    invalidate_(sheet);
    var t = table_(sheet), col = t.header.indexOf(field) + 1, seen = {}, max = 0;
    if (col < 1) return;
    t.rows.forEach(function (r) { var k = str_(r[field]), m = k.match(/(\d+)$/); if (m && k.indexOf(prefix) === 0) max = Math.max(max, parseInt(m[1], 10)); });
    t.rows.forEach(function (r) {
      var k = str_(r[field]);
      if (k && !seen[k]) { seen[k] = 1; return; }
      var s = String(++max);
      while (s.length < width) s = '0' + s;
      seen[prefix + s] = 1;
      // hanya sel ID yang ditulis: isi kolom lain (rumus, tanggal) di baris yang diketik manual tidak tersentuh
      tandaiTulis_(sheet);
      t.sheet.getRange(r._row, col).setValue(cellVal_(field, prefix + s));
      n++;
    });
    invalidate_(sheet);
  });
  if (n) { bumpVer_('MASTER'); MEMO_.__master = null; }
  return n;
}
/** Cari tepat satu baris berdasarkan ID (dibandingkan sebagai teks). Dipanggil di dalam kunci. */
/** HASIL_TO: satu to_id = satu TO milik satu siswa (beberapa baris subtes). Baris yang disalin ke siswa lain, salinan blok subtes
 *  yang sama, atau baris tanpa to_id diberi ID baru agar tidak bergabung ke TO lain. Mengembalikan jumlah baris yang diubah. */
function pastikanIdTO_() {
  var bermasalah = function (rows) {
    var g = {};
    return rows.some(function (r) {
      var id = str_(r.to_id), sub = str_(r.subtes).toUpperCase();
      if (!id) return true;
      var x = g[id] = g[id] || { nisn: r.nisn, sub: {} };
      if (x.nisn !== r.nisn || x.sub[sub]) return true;
      x.sub[sub] = 1;
      return false;
    });
  };
  try { if (!bermasalah(rows_('HASIL_TO'))) return 0; } catch (e) { return 0; }
  var n = 0;
  withLock_(function () {
    invalidate_('HASIL_TO');
    var grup = {}, baru = [];
    table_('HASIL_TO').rows.slice().sort(function (a, b) { return a._row - b._row; }).forEach(function (r) {
      var id = str_(r.to_id), sub = str_(r.subtes).toUpperCase();
      var kunci = id || ('kosong|' + r.nisn + '|' + String(r.jenis_tes).toUpperCase() + '|' + r.tanggal + '|' + String(r.nama_to).toLowerCase());
      var daftar = grup[kunci] = grup[kunci] || [];
      var k = daftar.filter(function (x) { return x.nisn === r.nisn && !x.sub[sub]; })[0];
      if (!k) { k = { nisn: r.nisn, sub: {}, rows: [] }; if (!id || daftar.length) baru.push(k); daftar.push(k); }
      k.sub[sub] = 1;
      k.rows.push(r);
    });
    if (!baru.length) return;
    var awal = +nextId_('HASIL_TO', 'to_id', 'TO-', 6, baru.length).replace('TO-', ''), peta = {};
    baru.forEach(function (k, i) { var x = String(awal + i); while (x.length < 6) x = '0' + x; k.rows.forEach(function (r) { peta[r._row] = 'TO-' + x; }); });
    n = ubahKolom_('HASIL_TO', 'to_id', function (v, r) { return peta[r._row]; });
  });
  if (n) bumpVer_('TO');
  return n;
}
/** Perbaikan ID ganda pada sheet data siswa (dijalankan tombol Tarik data oleh BK/admin dan jadwal malam). */
function rapikanIdData_() {
  var hasil = {};
  [['KALENDER_SELEKSI', 'event_id', 'EV-', 3], ['PENGUMUMAN', 'pengumuman_id', 'PGM-', 4], ['PRESTASI', 'prestasi_id', 'PRS-', 5],
    ['ALUMNI', 'alumni_id', 'ALM-', 5], ['KONSELING', 'konseling_id', 'KNS-', 5], ['TARGET', 'target_id', 'TGT-', 5], ['MENTORING', 'mentoring_id', 'MNT-', 5]]
    .forEach(function (x) { try { var n = pastikanIdUnik_(x[0], x[1], x[2], x[3]); if (n) hasil[x[0]] = n; } catch (e) { console.warn('perbaikan ID ' + x[0] + ' dilewati', e); } });
  try { var t = pastikanIdTO_(); if (t) hasil.HASIL_TO = t; } catch (e) { console.warn('perbaikan ID HASIL_TO dilewati', e); }
  return hasil;
}
function barisById_(sheet, field, id, label) {
  if (!id) fail_('VALIDASI', label + ' tidak ditemukan');
  var cocok = rows_(sheet).filter(function (x) { return str_(x[field]) === id; });
  if (!cocok.length) fail_('VALIDASI', label + ' tidak ditemukan');
  if (cocok.length > 1) fail_('VALIDASI', 'ID ' + id + ' dipakai lebih dari satu baris. Muat ulang halaman ini (ID diperbaiki otomatis), lalu coba lagi.');
  return cocok[0];
}
function A_infoGerbang(p, user) {
  // baris tanpa ID tetap tampil (tanpa tombol ubah/hapus) bila perbaikan ID gagal, misalnya karena kunci sedang dipakai
  try { pastikanIdUnik_('KALENDER_SELEKSI', 'event_id', 'EV-', 3); } catch (e) { console.warn('perbaikan ID kalender dilewati', e); }
  try { pastikanIdUnik_('PENGUMUMAN', 'pengumuman_id', 'PGM-', 4); } catch (e) { console.warn('perbaikan ID pengumuman dilewati', e); }
  var st = master_().settings, bawaan = {}, batas = {};
  Object.keys(TEKS_GERBANG_).forEach(function (k) { bawaan[k] = TEKS_GERBANG_[k][0]; batas[k] = TEKS_GERBANG_[k][1]; });
  var peng = null;
  try { peng = hasilPengumuman_(); } catch (e) { peng = null; }   // sheet PENGUMUMAN belum ada
  var kal = hasilKalender_();
  return {
    teks: teksGerbang_(), bawaan: bawaan, batas: batas,
    url_ptln: URL_PTLN_, url_ruang_tumbuh: str_(st.url_ruang_tumbuh), kontak_bantuan: str_(st.kontak_bantuan),
    pengumuman: peng ? peng.pengumuman : null, tayang: peng ? peng.tayang : [], maks_pengumuman: MAKS_PENGUMUMAN_,
    kalender: kal.kalender, batas_target: kal.batas_target, batas_target_event: kal.batas_target_event,
    jalur_kalender: JALUR_KALENDER_, kategori_kalender: KATEGORI_KALENDER_, hari_ini: today_()
  };
}
/** Tulis beberapa baris SETTINGS sekaligus (editor halaman depan). Hanya yang berubah yang ditulis dan dicatat di audit (lama → baru). */
function simpanSettingSebagian_(items, user, aksi) {
  var ubah = {};
  withLock_(function () {
    invalidate_('SETTINGS');
    var byKey = {};
    rows_('SETTINGS').forEach(function (r) { byKey[r.key] = r; });
    var baru = [];
    Object.keys(items).forEach(function (k) {
      var ada = !!byKey[k], lama = ada ? str_(byKey[k].value) : '', v = String(items[k]);
      if (lama === v) return;
      if (ada) update_('SETTINGS', byKey[k], { value: v });
      else baru.push({ key: k, value: v, keterangan: 'diedit dari Admin › Halaman depan' });
      ubah[k] = [lama.slice(0, 100), v.slice(0, 100)];
    });
    append_('SETTINGS', baru);
  });
  var keys = Object.keys(ubah);
  if (!keys.length) return 0;
  bumpVer_('MASTER');
  MEMO_.__master = null;
  audit_(user, aksi, 'SETTINGS', keys.join(', ').slice(0, 200), ubah);
  return keys.length;
}
function A_simpanInfoGerbang(p, user) {
  var d = p.data || {}, items = {};
  Object.keys(TEKS_GERBANG_).forEach(function (k) {
    if (d[k] === undefined) return;
    var v = str_(d[k]);
    if (v.length > TEKS_GERBANG_[k][1]) fail_('VALIDASI', 'Teks terlalu panjang (maks. ' + TEKS_GERBANG_[k][1] + ' karakter)');
    items[k] = v === TEKS_GERBANG_[k][0] ? '' : v;
  });
  // tautan PTLN Deck permanen (URL_PTLN_ di Code.gs): tidak diubah dari sini
  [['url_ruang_tumbuh', 'Ruang Tumbuh']].forEach(function (x) {
    if (d[x[0]] === undefined) return;
    var v = str_(d[x[0]], 300);
    if (v && !tautanAman_(v)) fail_('VALIDASI', 'Tautan ' + x[1] + ' harus diawali https:// tanpa spasi');
    items[x[0]] = v;
  });
  if (d.kontak_bantuan !== undefined) items.kontak_bantuan = str_(d.kontak_bantuan, 120);
  var n = simpanSettingSebagian_(items, user, 'simpan_halaman_depan');
  var out = A_infoGerbang({}, user);
  out.berubah = n;
  return out;
}
function A_simpanPengumuman(p, user) {
  var id = str_(p.pengumuman_id), judul = str_(p.judul, 100), isi = str_(p.isi, 400), tautan = str_(p.tautan, 300);
  var tingkat = str_(p.tingkat).toLowerCase() === 'penting' ? 'penting' : 'info', mulai = isoDate_(p.mulai) || today_(), sampai = isoDate_(p.sampai);
  var tampil = (p.tampil === false || /^(tidak|false)$/i.test(str_(p.tampil))) ? 'tidak' : 'ya';
  if (!judul) fail_('VALIDASI', 'Judul pengumuman wajib diisi');
  if (tautan && !tautanAman_(tautan)) fail_('VALIDASI', 'Tautan harus diawali https:// tanpa spasi');
  if (sampai && sampai < mulai) fail_('VALIDASI', 'Tanggal selesai tidak boleh sebelum tanggal mulai');
  var rec = { judul: judul, isi: isi, tautan: tautan, tingkat: tingkat, mulai: mulai, sampai: sampai, tampil: tampil, updated_at: now_() };
  var ref = withLock_(function () {
    invalidate_('PENGUMUMAN');
    if (id) {
      update_('PENGUMUMAN', barisById_('PENGUMUMAN', 'pengumuman_id', id, 'Pengumuman'), rec);
      return id;
    }
    rec.pengumuman_id = nextId_('PENGUMUMAN', 'pengumuman_id', 'PGM-', 4);
    rec.dibuat_oleh = user.nama; rec.created_at = rec.updated_at;
    append_('PENGUMUMAN', [rec]);
    return rec.pengumuman_id;
  });
  bumpVer_('MASTER'); MEMO_.__master = null;
  audit_(user, 'simpan_pengumuman', 'PENGUMUMAN', ref, { judul: judul, tingkat: tingkat, mulai: mulai, sampai: sampai, tampil: tampil, tautan: tautan });
  return hasilPengumuman_();
}
/** Hapus tepat satu baris (bukan menulis ulang sheet, agar baris lain & rumus di sheet tidak tersentuh). */
function hapusBaris_(sheet, field, id, label) {
  var hapus = null;
  withLock_(function () {
    invalidate_(sheet);
    var t = table_(sheet), r = barisById_(sheet, field, id, label);
    // pastikan baris di posisi itu masih data yang sama sebelum dihapus
    var sel = t.sheet.getRange(r._row, t.header.indexOf(field) + 1).getValue();
    if (str_(nv_(field, sel)) !== id) gagalBasi_(sheet);
    hapus = strip_(r);
    tandaiTulis_(sheet);
    t.sheet.deleteRow(r._row);
    invalidate_(sheet);
  });
  return hapus;
}
function A_hapusPengumuman(p, user) {
  var id = str_(p.pengumuman_id);
  var lama = hapusBaris_('PENGUMUMAN', 'pengumuman_id', id, 'Pengumuman');
  bumpVer_('MASTER'); MEMO_.__master = null;
  audit_(user, 'hapus_pengumuman', 'PENGUMUMAN', id, { judul: lama.judul });
  return hasilPengumuman_();
}
function A_simpanKalender(p, user) {
  var id = str_(p.event_id), nama = str_(p.nama, 120), jalur = str_(p.jalur, 30).toUpperCase(), kategori = str_(p.kategori, 30) || 'Semua';
  var mulai = isoDate_(p.tgl_mulai), selesai = isoDate_(p.tgl_selesai) || mulai, status = str_(p.status).toLowerCase() === 'resmi' ? 'resmi' : 'estimasi';
  var link = str_(p.link, 300), ket = str_(p.keterangan, 300);
  // nilai lama yang diketik manual di spreadsheet (di luar daftar) tetap diterima selama tidak diganti
  var lama = id ? rows_('KALENDER_SELEKSI').filter(function (x) { return str_(x.event_id) === id; })[0] : null;
  if (!nama) fail_('VALIDASI', 'Nama kegiatan wajib diisi');
  if (JALUR_KALENDER_.indexOf(jalur) < 0) {
    if (lama && str_(lama.jalur).toUpperCase() === jalur) jalur = str_(lama.jalur);
    else fail_('VALIDASI', 'Pilih jalur dari daftar');
  }
  var katBaku = KATEGORI_KALENDER_.filter(function (k) { return k.toLowerCase() === kategori.toLowerCase(); })[0];
  if (katBaku) kategori = katBaku;
  else if (lama && str_(lama.kategori).toLowerCase() === kategori.toLowerCase()) kategori = str_(lama.kategori);
  else fail_('VALIDASI', 'Pilih kategori dari daftar');
  if (!mulai) fail_('VALIDASI', 'Tanggal mulai wajib diisi');
  if (selesai < mulai) fail_('VALIDASI', 'Tanggal selesai tidak boleh sebelum tanggal mulai');
  if (link && !tautanAman_(link)) fail_('VALIDASI', 'Tautan harus diawali https:// tanpa spasi');
  var rec = { nama: nama, jalur: jalur, kategori: kategori, tgl_mulai: mulai, tgl_selesai: selesai, status: status, link: link, keterangan: ket };
  var batasBaru = '';
  var ref = withLock_(function () {
    invalidate_('KALENDER_SELEKSI');
    if (id) {
      var r = barisById_('KALENDER_SELEKSI', 'event_id', id, 'Jadwal');
      // jadwal yang terhubung dengan batas_target: pengaturan ikut digeser agar halaman Target & pengingat sama dengan kalender
      invalidate_('SETTINGS');
      var sRow = rows_('SETTINGS').filter(function (k) { return k.key === 'batas_target'; })[0] || null;
      var hub = sRow ? eventBatasTarget_(rows_('KALENDER_SELEKSI'), str_(sRow.value)) : null;
      var ikut = hub === r && adalahBatasTarget_(rec) && rec.tgl_selesai !== str_(r.tgl_selesai);
      update_('KALENDER_SELEKSI', r, rec);
      if (ikut) { update_('SETTINGS', sRow, { value: rec.tgl_selesai }); batasBaru = rec.tgl_selesai; }
      return id;
    }
    rec.event_id = nextId_('KALENDER_SELEKSI', 'event_id', 'EV-', 3);
    append_('KALENDER_SELEKSI', [rec]);
    return rec.event_id;
  });
  bumpVer_('MASTER'); MEMO_.__master = null;
  audit_(user, 'simpan_kalender', 'KALENDER_SELEKSI', ref, { nama: nama, jalur: jalur, tgl: mulai + '..' + selesai, status: status, link: link });
  if (batasBaru) audit_(user, 'simpan_settings', 'SETTINGS', 'batas_target', { batas_target: batasBaru, dari: 'kalender ' + ref });
  return hasilKalender_({ batas_target_berubah: batasBaru });
}
function A_hapusKalender(p, user) {
  var id = str_(p.event_id);
  var lama = hapusBaris_('KALENDER_SELEKSI', 'event_id', id, 'Jadwal');
  bumpVer_('MASTER'); MEMO_.__master = null;
  audit_(user, 'hapus_kalender', 'KALENDER_SELEKSI', id, { nama: lama.nama, tgl: lama.tgl_mulai + '..' + lama.tgl_selesai });
  return hasilKalender_();
}

// ============================================================ PENDAFTARAN AKUN GURU (BK, wali kelas, kepala sekolah) — disetujui admin
// Alur: isi formulir → kode 6 digit dikirim ke email (bukti email milik pendaftar) → status "menunggu" → admin menyetujui/menolak.
// Akun belum bisa dipakai sebelum disetujui. Pendaftaran yang belum diverifikasi dihapus otomatis setelah 2 hari (jobPagi).
var PERAN_DAFTAR_STAF_ = { bk: 'Guru BK', wali: 'Wali kelas', pimsek: 'Kepala sekolah / pimpinan' };
var MAKS_MENUNGGU_STAF_ = 30, MENIT_KODE_STAF_ = 30;
function peranDaftarValid_(peran) { return Object.prototype.hasOwnProperty.call(PERAN_DAFTAR_STAF_, peran); }
function daftarStafDibuka_() { return !/^(tidak|no|n|false|0|tutup|off)$/i.test(str_(setting_('daftar_staf', 'ya')).replace(/[.\s]+$/, '')); }
/** Email staf: hanya karakter ASCII terlihat (menolak spasi tak terlihat & huruf tiruan yang mirip alamat asli). */
function emailStafValid_(email) { return /^[\x21-\x7e]+$/.test(email) && /^[^@\s]+@[^@\s]+\.[a-z0-9-]{2,}$/i.test(email); }
function normRombel_(x) { return String(x || '').trim().toUpperCase().replace(/\s+/g, ' '); }
/** Nama rombel siswa aktif (untuk pilihan kelas binaan wali kelas). */
function daftarRombel_() {
  var ada = {};
  rows_('SISWA').forEach(function (s) { if (s.status && s.status !== 'aktif') return; var r = normRombel_(s.rombel); if (r) ada[r] = 1; });
  return Object.keys(ada).sort();
}
function kelasBinaanDiminta_(teks) {
  var ada = {}, hasil = [];
  daftarRombel_().forEach(function (r) { ada[r] = 1; });
  String(teks || '').split(',').map(normRombel_).filter(Boolean).forEach(function (k) {
    if (!ada[k]) fail_('VALIDASI', 'Kelas ' + k + ' tidak ada di data siswa');
    if (hasil.indexOf(k) < 0) hasil.push(k);
  });
  return hasil;
}
function stafMenunggu_() {
  return rows_('USERS').filter(function (u) { return u.status === 'menunggu' && ROLES_STAF_.indexOf(u.role) >= 0; });
}
/** Hapus satu baris USERS (dipanggil di dalam kunci). ID tidak dipakai ulang karena nextId_ menyimpan nomor tertinggi. */
function hapusUserBaris_(row) {
  var t = table_('USERS'), isi = t.sheet.getRange(row._row, 1, 1, t.header.length).getValues()[0];
  var nilai = function (k) { var i = t.header.indexOf(k); return i < 0 ? '' : str_(isi[i]); };
  // baris di posisi ini harus akun yang sama persis (ID + username): dua akun bisa ber-ID sama di sheet yang diedit manual
  if (nilai('user_id') !== str_(row.user_id) || !samaUsername_(nilai('username'), row.username)) gagalBasi_('USERS');
  tandaiTulis_('USERS');
  t.sheet.deleteRow(row._row);
  invalidate_('USERS');
}
function escHtml_(x) { return String(x === null || x === undefined ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function urlAplikasi_() { try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; } }
/** Kirim email dari akun pemilik. Batas harian email yang dipicu pengunjung anonim dicek sebelum data dibuat (lihat A_daftarStaf). */
function kirimEmailStaf_(to, subjek, isiHtml) {
  MailApp.sendEmail({ to: to, name: 'Career Deck', subject: subjek,
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;color:#132420">' + isiHtml + '<p style="color:#888;font-size:12px">Email otomatis dari Career Deck ' + escHtml_(setting_('sekolah', '')) + '.</p></div>' });
}
function sha_(x) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(x), Utilities.Charset.UTF_8)); }
/** Buat kode 6 digit baru untuk email ini (disimpan sebagai hash di cache, berlaku 30 menit, maks. 5 kali salah). */
function kodeStafBaru_(email) {
  var h = Utilities.getUuid().replace(/-/g, ''), kode = ('000000' + (parseInt(h.slice(0, 12), 16) % 1000000)).slice(-6), salt = h.slice(12, 28);
  cache_().put('VK:' + email, JSON.stringify({ s: salt, h: sha_(salt + kode), n: 0 }), MENIT_KODE_STAF_ * 60);
  return kode;
}
function kirimKodeStaf_(u, kode) {
  kirimEmailStaf_(u.email, 'Kode verifikasi pendaftaran Career Deck: ' + kode,
    '<p>Assalamu\'alaikum ' + escHtml_(u.nama) + ',</p><p>Kode verifikasi pendaftaran akun guru Career Deck Anda:</p>' +
    '<p style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#0d5e57">' + kode + '</p>' +
    '<p>Data yang didaftarkan: <b>' + escHtml_(PERAN_DAFTAR_STAF_[u.role] || u.role) + '</b>' + (u.kelas_binaan ? ' kelas ' + escHtml_(u.kelas_binaan) : '') + ', atas nama ' + escHtml_(u.nama) + '.</p>' +
    '<p>Kode berlaku ' + MENIT_KODE_STAF_ + ' menit dan hanya bisa dipakai di halaman pendaftaran tempat Anda mengisi formulir. Setelah itu, admin sekolah akan memeriksa dan menyetujui akun Anda.</p>' +
    '<p style="color:#555">Bila Anda tidak mendaftar atau data di atas bukan milik Anda, abaikan email ini: akun tidak dibuat tanpa kode ini.</p>');
}
/** Respons sama untuk email baru maupun yang sudah terdaftar, agar orang lain tidak bisa mengecek email siapa yang punya akun.
 *  token: pengikat antara formulir yang mengisi password dan kode di email (disimpan sebagai hash di kolom ref_id). */
function responsDaftarStaf_(email, kode, token) {
  var out = { verifikasi: true, email: email, token: token || Utilities.getUuid(), pesan: 'Kode verifikasi 6 digit dikirim ke ' + email + '. Periksa juga folder spam. Bila email ini sudah punya akun, yang dikirim adalah petunjuk masuk.' };
  if (kode && typeof DEMO_TAMPILKAN_KODE_ !== 'undefined' && DEMO_TAMPILKAN_KODE_) out.kode_demo = kode;   // hanya di demo browser
  return out;
}
function A_infoDaftarStaf(p) {
  var buka = daftarStafDibuka_();
  return { dibuka: buka, peran: Object.keys(PERAN_DAFTAR_STAF_).map(function (k) { return [k, PERAN_DAFTAR_STAF_[k]]; }), rombel: buka ? daftarRombel_() : [], menit_kode: MENIT_KODE_STAF_ };
}
function A_daftarStaf(p) {
  if (!daftarStafDibuka_()) fail_('PENDAFTARAN_DITUTUP', 'Pendaftaran akun guru sedang ditutup. Hubungi admin sekolah.');
  var peran = str_(p.peran), nama = str_(p.nama, 80), email = str_(p.email, 120).toLowerCase();
  if (!peranDaftarValid_(peran)) fail_('VALIDASI', 'Pilih peran: Guru BK, Wali kelas, atau Kepala sekolah');
  if (nama.length < 3) fail_('VALIDASI', 'Isi nama lengkap beserta gelar');
  if (!emailStafValid_(email)) fail_('VALIDASI', 'Format email tidak valid (gunakan huruf, angka, dan tanda baca biasa)');
  var pwd = cekPasswordBaru_(p.password);
  var kb = peran === 'wali' ? kelasBinaanDiminta_(str_(p.kelas_binaan, 200)) : [];
  if (peran === 'wali' && !kb.length) fail_('VALIDASI', 'Pilih kelas binaan');
  rateLimit_('daftar-staf', 60, 3600);
  rateLimit_('daftar-staf:' + email, 5, 3600);
  rateLimit_('email-daftar-staf', 50, 86400);   // kuota email harian akun pemilik; dicek sebelum data dibuat, sama untuk semua email
  var token = Utilities.getUuid();
  var hasil = withLock_(function () {
    invalidate_('USERS');
    var semua = rows_('USERS');
    // batas antrean dihitung dari pendaftaran yang sudah diverifikasi (butuh kotak surat asli) dan berlaku sama untuk semua email
    if (semua.filter(function (x) { return x.status === 'menunggu' && ROLES_STAF_.indexOf(x.role) >= 0; }).length >= MAKS_MENUNGGU_STAF_) {
      fail_('VALIDASI', 'Terlalu banyak pendaftaran yang belum diproses. Hubungi admin sekolah.');
    }
    var ada = semua.filter(function (x) { return String(x.email).toLowerCase() === email || String(x.username).toLowerCase() === email; })[0];
    if (ada && ada.status !== 'verifikasi') return { sudah: ada };
    var salt = Utilities.getUuid().replace(/-/g, '');
    // mendaftar ulang sebelum verifikasi mengganti data & token: kode lama tidak bisa dipakai oleh formulir lain
    var data = { role: peran, nama: nama, kelas_binaan: kb.join(', '), password_hash: hash_(pwd, salt), salt: salt, created_at: now_(), ref_id: 'vt:' + sha_(token) };
    if (ada) { update_('USERS', ada, data); return { baru: strip_(ada) }; }
    data.user_id = nextId_('USERS', 'user_id', 'USR-', 5); data.username = email; data.email = email; data.status = 'verifikasi';
    data.gagal_login = 0; data.terkunci_sampai = ''; data.last_login = '';
    append_('USERS', [data]);
    return { baru: data };
  });
  if (hasil.sudah) {
    try {
      kirimEmailStaf_(email, 'Email Anda sudah terdaftar di Career Deck',
        '<p>Ada permintaan pendaftaran akun guru dengan email ini, tetapi email ini sudah terdaftar di Career Deck.</p>' +
        '<p>Bila itu Anda, masuk dengan email ini' + (urlAplikasi_() ? ' di <a href="' + escHtml_(urlAplikasi_()) + '">' + escHtml_(urlAplikasi_()) + '</a>' : '') + '. Lupa password? Hubungi admin sekolah.</p>' +
        '<p style="color:#555">Bila bukan Anda, abaikan email ini.</p>');
    } catch (e) { console.warn('email info pendaftaran gagal', e); }
    audit_({ user_id: 'publik' }, 'daftar_staf_email_terpakai', 'USERS', hasil.sudah.user_id, { email: email });
    return responsDaftarStaf_(email, '', '');
  }
  var kode = kodeStafBaru_(email);
  try { kirimKodeStaf_(hasil.baru, kode); }
  catch (e) { console.warn('email kode verifikasi gagal', e); if (!(typeof DEMO_TAMPILKAN_KODE_ !== 'undefined' && DEMO_TAMPILKAN_KODE_)) fail_('EMAIL_GAGAL', 'Email kode verifikasi gagal dikirim. Coba lagi beberapa saat lagi, atau minta admin membuatkan akun.'); }
  audit_(hasil.baru, 'daftar_staf', 'USERS', hasil.baru.user_id, { peran: peran, email: email, kelas_binaan: hasil.baru.kelas_binaan });
  return responsDaftarStaf_(email, kode, token);
}
/** Pendaftaran belum terverifikasi milik formulir ini (token cocok). */
function pendaftaranToken_(email, token) {
  var th = 'vt:' + sha_(token);
  return rows_('USERS').filter(function (x) { return x.status === 'verifikasi' && String(x.email).toLowerCase() === email && str_(x.ref_id) === th; })[0] || null;
}
function A_kirimUlangKodeStaf(p) {
  var email = str_(p.email, 120).toLowerCase(), token = str_(p.token, 60);
  if (!emailStafValid_(email)) fail_('VALIDASI', 'Format email tidak valid');
  rateLimit_('daftar-staf:' + email, 5, 3600);
  rateLimit_('email-daftar-staf', 50, 86400);
  var u = token ? pendaftaranToken_(email, token) : null, kode = '';
  if (u) {
    kode = kodeStafBaru_(email);
    try { kirimKodeStaf_(u, kode); } catch (e) { console.warn('email kode verifikasi gagal', e); }
  }
  return responsDaftarStaf_(email, kode, token);
}
function A_verifikasiStaf(p) {
  var email = str_(p.email, 120).toLowerCase(), kode = str_(p.kode).replace(/\D/g, ''), token = str_(p.token, 60);
  if (!emailStafValid_(email) || kode.length !== 6) fail_('VALIDASI', 'Masukkan kode 6 digit dari email');
  rateLimit_('vk:' + email, 12, 3600);
  var c = cache_(), k = 'VK:' + email;
  // hitungan salah dibaca-diperiksa-ditulis di dalam kunci agar batas 5 kali tidak bisa dilewati dengan permintaan serentak
  var u = withLock_(function () {
    var raw = c.get(k), d = null;
    try { d = raw ? JSON.parse(raw) : null; } catch (e) { d = null; }
    if (!d) fail_('KODE_KEDALUWARSA', 'Kode sudah kedaluwarsa atau terlalu sering salah. Tekan "Kirim ulang kode".');
    invalidate_('USERS');
    var row = token ? pendaftaranToken_(email, token) : null;
    if (sha_(d.s + kode) !== d.h || !row) {
      d.n = (+d.n || 0) + 1;
      if (d.n >= 5) c.remove(k); else c.put(k, JSON.stringify(d), MENIT_KODE_STAF_ * 60);
      fail_('KODE_SALAH', 'Kode salah' + (d.n >= 5 ? '. Minta kode baru dengan "Kirim ulang kode".' : '. Periksa lagi email Anda, atau isi ulang formulir bila data pendaftaran diubah.'));
    }
    update_('USERS', row, { status: 'menunggu', created_at: now_(), ref_id: '' });
    c.remove(k);
    return strip_(row);
  });
  audit_(u, 'verifikasi_staf', 'USERS', u.user_id, { email: email });
  notifBanyak_(rows_('USERS').filter(function (a) { return a.role === 'admin' && a.status === 'aktif'; }).map(function (a) {
    return { user_id: a.user_id, jenis: 'akun', judul: 'Pendaftaran akun guru baru', pesan: u.nama + ' — ' + (PERAN_DAFTAR_STAF_[u.role] || u.role) + (u.kelas_binaan ? ' ' + u.kelas_binaan : ''), link: 'verifikasi' };
  }));
  return { menunggu: true, pesan: 'Email terverifikasi. Pendaftaran menunggu persetujuan admin sekolah.' };
}
/** Admin menyetujui pendaftaran (peran & kelas binaan boleh disesuaikan). */
function A_setujuiStaf(p, user) {
  var id = str_(p.user_id), peran = str_(p.peran);
  if (ROLES_STAF_.indexOf(peran) < 0) fail_('VALIDASI', 'Peran tidak dikenal');
  var kb = peran === 'wali' ? kelasBinaanDiminta_(str_(p.kelas_binaan, 200)) : [];
  if (peran === 'wali' && !kb.length) fail_('VALIDASI', 'Wali kelas wajib punya kelas binaan');
  var sasaran = akunSasaran_(p, user, '');
  var u = withLock_(function () {
    invalidate_('USERS');
    var row = sasaran ? akunTepat_(sasaran) : null;
    if (!row || row.status !== 'menunggu' || ROLES_STAF_.indexOf(row.role) < 0) fail_('VALIDASI', 'Pendaftaran tidak ditemukan atau sudah diproses');
    update_('USERS', row, { role: peran, kelas_binaan: kb.join(', '), status: 'aktif', gagal_login: 0, terkunci_sampai: '' });
    return strip_(row);
  });
  audit_(user, 'setujui_staf', 'USERS', id, { peran: peran, email: u.email, kelas_binaan: u.kelas_binaan });
  var namaPeran = PERAN_DAFTAR_STAF_[peran] || (peran === 'admin' ? 'Admin' : peran), terkirim = false;
  notifBanyak_([{ user_id: id, jenis: 'akun', judul: 'Akun disetujui', pesan: 'Selamat datang di Career Deck sebagai ' + namaPeran + '.', link: 'beranda' }]);
  try {
    var url = urlAplikasi_();
    kirimEmailStaf_(u.email, 'Akun Career Deck Anda sudah disetujui',
      '<p>Assalamu\'alaikum ' + escHtml_(u.nama) + ',</p>' +
      '<p>Akun Career Deck Anda sudah disetujui sebagai <b>' + escHtml_(namaPeran) + '</b>' + (u.kelas_binaan ? ' (kelas ' + escHtml_(u.kelas_binaan) + ')' : '') + '.</p>' +
      '<p>Masuk dengan email <b>' + escHtml_(u.email) + '</b> dan password yang Anda buat saat mendaftar' + (url ? ' di <a href="' + escHtml_(url) + '" style="color:#0d5e57">' + escHtml_(url) + '</a>' : '') + '.</p>' +
      '<p style="color:#555">Bila Anda tidak merasa mendaftar, segera hubungi admin sekolah.</p>');
    terkirim = true;
  } catch (e) { console.warn('email persetujuan gagal', e); }
  return { user_id: id, email_terkirim: terkirim };
}
/** Admin menolak pendaftaran: baris akun yang masih menunggu dihapus (jejaknya tetap di audit log, ID tidak dipakai ulang). */
function A_tolakStaf(p, user) {
  var id = str_(p.user_id), alasan = str_(p.alasan, 200), lama = null;
  var sasaran = akunSasaran_(p, user, '');
  withLock_(function () {
    invalidate_('USERS');
    var row = sasaran ? akunTepat_(sasaran) : null;
    if (!row || row.status !== 'menunggu' || row.role === 'siswa' || row.role === 'ortu') fail_('VALIDASI', 'Pendaftaran tidak ditemukan atau sudah diproses');
    lama = strip_(row);
    hapusUserBaris_(row);
  });
  audit_(user, 'tolak_staf', 'USERS', id, { nama: lama.nama, email: lama.email, peran: lama.role, alasan: alasan });
  return true;
}
/** Dipanggil jobPagi: hapus pendaftaran guru yang tidak diverifikasi dalam 2 hari. */
function bersihkanDaftarStaf_() {
  var batas = addDaysIso_(today_(), -2) + ' 00:00:00', n = 0;
  withLock_(function () {
    invalidate_('USERS');
    var basi = rows_('USERS').filter(function (u) { return u.status === 'verifikasi' && String(u.created_at) < batas; })
      .sort(function (a, b) { return b._row - a._row; });   // dari bawah agar nomor baris di atasnya tidak bergeser
    basi.forEach(function (u) { hapusUserBaris_(u); n++; invalidate_('USERS'); rows_('USERS'); });
  });
  return n;
}

// ============================================================ UBAH & HAPUS UNGGAHAN, PERBAIKAN DATA SISWA OLEH GURU (v1.4.0)
// Siswa bisa mengubah dan menghapus setiap data yang ia unggah sendiri (hasil TO, prestasi, laporan hasil seleksi).
// Perubahan oleh siswa kembali "menunggu" verifikasi wali kelas. Wali kelas (kelas binaannya), guru BK, dan admin bisa
// memperbaiki data siswa yang keliru — termasuk data yang diimpor sekolah — dan perubahan oleh guru langsung terverifikasi.

/** ID akun siswa pemilik data (kolom SISWA.user_id; cadangan: akun aktif di USERS). */
function akunSiswa_(s) { return str_(s && s.user_id) || (s && s.nisn ? userSiswa_(s.nisn) : ''); }
/** Apakah baris ini diunggah siswa itu sendiri (kolom input_oleh). Baris lama tanpa input_oleh dianggap milik siswa bila
 *  masih menunggu/ditolak, karena data yang dimasukkan guru selalu langsung berstatus terverifikasi. */
function unggahanSiswa_(row, akun) {
  var oleh = str_(row.input_oleh);
  if (oleh) return !!akun && oleh === akun;
  var st = str_(row.status_verif);
  return st === 'menunggu' || st === 'ditolak';
}
/** Hak mengubah/menghapus: siswa pemilik unggahan, atau wali kelas/BK/admin yang berhak atas siswa itu.
 *  hapus = true: tanpa syarat persetujuan orang tua (menghapus data sendiri selalu boleh). */
function bolehKelolaUnggahan_(user, row, label, hapus) {
  if (['siswa', 'wali', 'bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var s = akses_(user, row.nisn, 'ubah');
  if (user.role !== 'siswa') return { s: s, staf: true };
  if (!unggahanSiswa_(row, user.user_id)) fail_('AKSES_DITOLAK', label + ' ini dicatat oleh sekolah. Bila ada yang keliru, minta wali kelas atau guru BK memperbaikinya.');
  if (!hapus) cekPersetujuan_(user, s);
  return { s: s, staf: false };
}
function namaSiswa_(nisn) { var s = idx_('SISWA', 'nisn')[nisn]; return s ? namaRapi_(s.nama) : nisn; }
/** Kabari wali kelas siswa ini (mis. siswa mengubah/menghapus data yang sudah diverifikasi). Tidak pernah menggagalkan aksi. */
function kabariWali_(nisn, judul, pesan, link) {
  try {
    notifBanyak_(stafUntuk_(nisn, ['wali']).map(function (u) { return { user_id: u, jenis: 'verifikasi', judul: judul, pesan: pesan, link: link || 'verifikasi' }; }));
  } catch (e) { console.warn('kabar wali dilewati', e); }
}
/** Validasi skor per subtes sesuai STRUKTUR_TES. bolehTotal: skor total resmi (baris TOTAL, mis. dari impor rapor/SAPP)
 *  ikut disimpan bila diisi; bila dikosongkan, skor TO dihitung dari subtes. */
function skorSubtes_(sub, skor, bolehTotal) {
  var rows = [], salah = [];
  skor = skor || {};
  sub.forEach(function (x) {
    if (skor[x.kode] === undefined || skor[x.kode] === '' || skor[x.kode] === null) return;
    var v = numOrNull_(skor[x.kode]);
    if (v === null || v < +x.skor_min || v > +x.skor_max) salah.push(x.subtes + ' (' + x.skor_min + '–' + x.skor_max + ')');
    else rows.push({ subtes: String(x.kode).toUpperCase(), skor: v });
  });
  if (bolehTotal && skor.TOTAL !== undefined && skor.TOTAL !== '' && skor.TOTAL !== null) {
    var jumlah = sub.length && sub[0].agregasi === 'jumlah';
    var maks = sub.reduce(function (a, x) { return jumlah ? a + (+x.skor_max || 0) : Math.max(a, +x.skor_max || 0); }, 0);
    var tv = numOrNull_(skor.TOTAL);
    if (tv === null || tv < 0 || tv > maks) salah.push('Skor total (0–' + maks + ')');
    else rows.push({ subtes: 'TOTAL', skor: tv });
  }
  if (salah.length) fail_('VALIDASI', 'Skor di luar rentang: ' + salah.join(', '));
  if (!rows.length) fail_('VALIDASI', 'Isi minimal satu skor subtes');
  return rows;
}
/** Hapus satu baris subtes HASIL_TO setelah memastikan isinya masih sama. Dipanggil di dalam kunci, dari baris terbawah. */
function hapusBarisTO_(r) {
  var t = table_('HASIL_TO'), H = t.header, v = t.sheet.getRange(r._row, 1, 1, H.length).getValues()[0];
  if (str_(v[H.indexOf('to_id')]) !== str_(r.to_id) || str_(v[H.indexOf('subtes')]).toUpperCase() !== str_(r.subtes).toUpperCase()) gagalBasi_('HASIL_TO');
  tandaiTulis_('HASIL_TO');
  t.sheet.deleteRow(r._row);
}
function A_ubahTO(p, user) {
  var id = str_(p.to_id);
  var awal = barisCatatan_('HASIL_TO', 'to_id', id, p.nisn, 'TO', true)[0];
  if (awal.status_verif === 'dihapus') fail_('VALIDASI', 'TO ini sudah dihapus');
  var hak = bolehKelolaUnggahan_(user, awal, 'Hasil TO');
  var jenis = str_(p.jenis_tes).toUpperCase(), sub = master_().struktur[jenis];
  if (!sub) fail_('VALIDASI', 'Jenis tes tidak dikenal');
  var tgl = isoDate_(p.tanggal);
  if (!tgl || tgl > today_()) fail_('VALIDASI', 'Tanggal TO wajib diisi dan tidak boleh di masa depan');
  var nama = str_(p.nama_to, 80);
  if (!nama) fail_('VALIDASI', 'Nama TO wajib diisi');
  // skor total resmi hanya untuk TO yang memang punya baris TOTAL (impor sekolah) atau diubah guru
  var adaTotal = rows_('HASIL_TO').some(function (r) { return r.to_id === id && r.nisn === awal.nisn && String(r.subtes).toUpperCase() === 'TOTAL'; });
  var baru = skorSubtes_(sub, p.skor, hak.staf || adaTotal);
  var buktiId = simpanBukti_(hak.s.nisn, p.bukti, 'TO');
  var info = withLock_(function () {
    invalidate_('HASIL_TO');
    var rs = rows_('HASIL_TO').filter(function (r) { return r.to_id === id && r.nisn === hak.s.nisn; }).sort(function (a, b) { return a._row - b._row; });
    if (!rs.length || rs[0].status_verif === 'dihapus' || rs[0].nisn !== hak.s.nisn) fail_('VALIDASI', 'TO ini sudah dihapus atau tidak ditemukan');
    var lama = rs[0], jenisLama = String(lama.jenis_tes).toUpperCase();
    var lain = rows_('HASIL_TO').filter(function (r) { return r.nisn === lama.nisn && String(r.jenis_tes).toUpperCase() === jenis && r.to_id !== id; });
    if (lain.some(function (r) { return String(r.nama_to).toLowerCase() === nama.toLowerCase() && r.status_verif !== 'ditolak' && r.status_verif !== 'dihapus'; })) fail_('VALIDASI', 'TO dengan nama ini sudah ada');
    var ke = jenis === jenisLama ? lama.to_ke : lain.reduce(function (mx, r) { return Math.max(mx, +r.to_ke || 0); }, 0) + 1;
    var umum = { jenis_tes: jenis, to_ke: ke, nama_to: nama, tanggal: tgl, penyelenggara: str_(p.penyelenggara, 60),
      status_verif: hak.staf ? 'terverifikasi' : 'menunggu', catatan: hak.staf ? 'diubah ' + user.nama : '', bukti_url: buktiId || lama.bukti_url };
    var skorLama = {};
    rs.forEach(function (r) { skorLama[String(r.subtes).toUpperCase()] = r.skor; });
    // dicatat sebelum baris diperbarui (update_ ikut mengubah objek baris di memori)
    var sebelum = { jenis: jenisLama, nama: lama.nama_to, tanggal: lama.tanggal, skor: skorLama, status: lama.status_verif || 'terverifikasi' };
    // baris subtes yang masih diisi diperbarui, subtes baru ditambah, subtes yang dikosongkan dihapus
    var pakai = {}, hapus = [], tambah = [];
    rs.forEach(function (r) {
      var k = String(r.subtes).toUpperCase();
      if (pakai[k] || !baru.some(function (b) { return b.subtes === k; })) hapus.push(r); else pakai[k] = r;
    });
    baru.forEach(function (b) {
      var o = {};
      for (var k in umum) o[k] = umum[k];
      o.subtes = b.subtes; o.skor = b.skor;
      if (pakai[b.subtes]) update_('HASIL_TO', pakai[b.subtes], o);
      else { o.to_id = id; o.nisn = lama.nisn; o.input_oleh = lama.input_oleh; o.created_at = lama.created_at; tambah.push(o); }
    });
    // baris baru ditulis di bawah lebih dulu, lalu baris lama dihapus dari bawah ke atas: nomor baris yang belum dihapus
    // tidak bergeser, dan sheet tidak pernah kehabisan baris data (Sheets menolak menghapus semua baris yang tidak dibekukan)
    if (tambah.length) append_('HASIL_TO', tambah);
    hapus.sort(function (a, b) { return b._row - a._row; }).forEach(hapusBarisTO_);
    invalidate_('HASIL_TO');
    return { nisn: lama.nisn, status: sebelum.status, sebelum: sebelum };
  });
  bumpVer_('TO');
  var judul = jenis + ' · ' + nama;
  audit_(user, 'ubah_to', 'HASIL_TO', id, { nisn: info.nisn, sebelum: info.sebelum, sesudah: { jenis: jenis, nama: nama, tanggal: tgl, skor: baru }, status_sebelum: info.status });
  if (hak.staf) kabari_(info.nisn, 'verifikasi', 'Hasil TO diperbaiki guru', judul + ' — diperbaiki ' + user.nama + ' dan sudah terverifikasi', 'tes');
  else if (info.status === 'terverifikasi') kabariWali_(info.nisn, 'Hasil TO diubah siswa', namaSiswa_(info.nisn) + ' mengubah ' + judul + ' yang sudah terverifikasi. Periksa di menu Verifikasi.', 'verifikasi');
  return paketSiswa_(user, analisis_(info.nisn, true), true);
}
/** Isian prestasi (dipakai saat mengubah). */
function isianPrestasi_(p) {
  var f = { nama_kegiatan: str_(p.nama_kegiatan, 120), kategori: str_(p.kategori, 40), tingkat: str_(p.tingkat, 40), peringkat: str_(p.peringkat, 40),
    tahun: str_(p.tahun, 4), penyelenggara: str_(p.penyelenggara, 80), link: str_(p.link, 300) };
  if (!f.nama_kegiatan || !f.kategori) fail_('VALIDASI', 'Nama kegiatan dan kategori wajib diisi');
  if (!/^20\d{2}$/.test(f.tahun)) fail_('VALIDASI', 'Tahun tidak valid');
  if (f.link && !/^https:\/\//.test(f.link)) fail_('VALIDASI', 'Tautan harus diawali https://');
  return f;
}
function A_ubahPrestasi(p, user) {
  var id = str_(p.prestasi_id);
  var awal = barisCatatan_('PRESTASI', 'prestasi_id', id, p.nisn, 'Prestasi')[0];
  if (awal.status_verif === 'dihapus') fail_('VALIDASI', 'Prestasi ini sudah dihapus');
  var hak = bolehKelolaUnggahan_(user, awal, 'Prestasi');
  var f = isianPrestasi_(p);
  var bukti = simpanBukti_(hak.s.nisn, p.bukti, 'PRESTASI');
  var info = withLock_(function () {
    invalidate_('PRESTASI');
    var r = barisCatatan_('PRESTASI', 'prestasi_id', id, hak.s.nisn, 'Prestasi')[0];
    if (r.status_verif === 'dihapus') fail_('VALIDASI', 'Prestasi ini sudah dihapus atau tidak ditemukan');
    var dup = ambil_('PRESTASI', r.nisn).some(function (x) {
      return x.prestasi_id !== id && String(x.nama_kegiatan).toLowerCase() === f.nama_kegiatan.toLowerCase() && String(x.tahun) === f.tahun && String(x.peringkat) === f.peringkat && x.status_verif !== 'ditolak' && x.status_verif !== 'dihapus';
    });
    if (dup) fail_('VALIDASI', 'Prestasi yang sama sudah dicatat');
    var sebelum = { nama: r.nama_kegiatan, kategori: r.kategori, tingkat: r.tingkat, peringkat: r.peringkat, tahun: r.tahun, poin: r.poin, status: r.status_verif };
    var patch = { nama_kegiatan: f.nama_kegiatan, kategori: f.kategori, tingkat: f.tingkat, peringkat: f.peringkat, penyelenggara: f.penyelenggara, tahun: f.tahun,
      poin: poinPrestasi_(f.kategori, f.tingkat, f.peringkat), status_verif: hak.staf ? 'terverifikasi' : 'menunggu', alasan_tolak: '', verif_oleh: hak.staf ? user.nama : '' };
    if (bukti) patch.bukti_url = bukti; else if (f.link) patch.bukti_url = f.link;
    update_('PRESTASI', r, patch);
    return { nisn: r.nisn, sebelum: sebelum };
  });
  audit_(user, 'ubah_prestasi', 'PRESTASI', id, { nisn: info.nisn, sebelum: info.sebelum, sesudah: { nama: f.nama_kegiatan, kategori: f.kategori, tingkat: f.tingkat, peringkat: f.peringkat, tahun: f.tahun } });
  if (hak.staf) kabari_(info.nisn, 'verifikasi', 'Prestasi diperbaiki guru', f.nama_kegiatan + ' — diperbaiki ' + user.nama + ' dan sudah terverifikasi', 'prestasi');
  else if (info.sebelum.status === 'terverifikasi') kabariWali_(info.nisn, 'Prestasi diubah siswa', namaSiswa_(info.nisn) + ' mengubah prestasi ' + f.nama_kegiatan + ' yang sudah terverifikasi. Periksa di menu Verifikasi.', 'verifikasi');
  return paketSiswa_(user, analisis_(info.nisn, true), true);
}
function A_hapusPrestasi(p, user) {
  var id = str_(p.prestasi_id), info = null;
  withLock_(function () {
    invalidate_('PRESTASI');
    var r = barisCatatan_('PRESTASI', 'prestasi_id', id, p.nisn, 'Prestasi')[0];
    if (r.status_verif === 'dihapus') fail_('VALIDASI', 'Prestasi ini sudah dihapus');
    var hak = bolehKelolaUnggahan_(user, r, 'Prestasi', true);
    info = { nisn: r.nisn, status: r.status_verif, nama: r.nama_kegiatan, staf: hak.staf };
    update_('PRESTASI', r, { status_verif: 'dihapus', alasan_tolak: 'dihapus ' + user.nama + ' ' + now_() });
  });
  audit_(user, 'hapus_prestasi', 'PRESTASI', id, { nisn: info.nisn, nama: info.nama, status_sebelum: info.status });
  if (!info.staf && info.status === 'terverifikasi') kabariWali_(info.nisn, 'Siswa menghapus prestasi', namaSiswa_(info.nisn) + ' menghapus prestasi ' + info.nama + ' (sebelumnya terverifikasi).', 'siswa~' + info.nisn + '~prestasi');
  if (info.staf) kabari_(info.nisn, 'verifikasi', 'Prestasi dihapus guru', info.nama + ' — dihapus ' + user.nama, 'prestasi', true);
  return paketSiswa_(user, analisis_(info.nisn, true), true);
}

/** Data sekolah siswa yang boleh diperbaiki dari aplikasi: [panjang maksimum, label]. NISN tidak bisa diubah (kunci semua sheet). */
var KOLOM_DATA_SISWA_ = {
  nama: [80, 'Nama'], nis: [20, 'NIS'], jk: [1, 'Jenis kelamin'], tgl_lahir: [10, 'Tanggal lahir'], tempat_lahir: [40, 'Tempat lahir'],
  asal_smp: [80, 'Asal SMP'], kabupaten_kota: [40, 'Domisili'], no_hp: [20, 'Nomor HP'], email: [120, 'Email'],
  rombel: [12, 'Kelas'], angkatan: [6, 'Angkatan'], wali_kelas: [80, 'Wali kelas'], status: [10, 'Status']
};
var KOLOM_SISWA_BK_ = ['nis', 'rombel', 'angkatan', 'wali_kelas', 'status'];   // hanya guru BK & admin
var STATUS_SISWA_ = ['aktif', 'lulus', 'pindah', 'keluar'];
/** Tanggal YYYY-MM-DD yang benar-benar ada (menolak mis. 2009-13-40 atau 2010-02-30). */
function tanggalSah_(v) {
  if (!isoDate_(v)) return false;
  var d = new Date(v + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
/** Penulisan baku seperti hasil impor data siswa: nama & alamat huruf kapital, spasi tunggal. */
function normDataSiswa_(k, v) {
  v = String(v || '').trim();
  if (['nama', 'tempat_lahir', 'asal_smp', 'kabupaten_kota', 'jk', 'rombel', 'angkatan'].indexOf(k) >= 0) return v.toUpperCase().replace(/\s+/g, ' ');
  if (k === 'email' || k === 'status') return v.toLowerCase();
  return v;
}
function A_ubahDataSiswa(p, user) {
  if (['wali', 'bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var s = akses_(user, p.nisn, 'ubah'), d = p.data || {}, patch = {}, ubah = {}, bk = user.role === 'bk' || user.role === 'admin';
  Object.keys(KOLOM_DATA_SISWA_).forEach(function (k) {
    if (d[k] === undefined || d[k] === null) return;
    var lbl = KOLOM_DATA_SISWA_[k][1], v = normDataSiswa_(k, str_(d[k], 200)), lama = str_(s[k]);
    if (v.length > KOLOM_DATA_SISWA_[k][0]) fail_('VALIDASI', lbl + ' terlalu panjang (maks. ' + KOLOM_DATA_SISWA_[k][0] + ' karakter)');
    if (v === lama || v === normDataSiswa_(k, lama)) return;
    if (!bk && KOLOM_SISWA_BK_.indexOf(k) >= 0) fail_('AKSES_DITOLAK', lbl + ' hanya bisa diubah guru BK atau admin');
    if (k === 'nama' && v.length < 2) fail_('VALIDASI', 'Nama wajib diisi');
    if (k === 'jk' && v && ['L', 'P'].indexOf(v) < 0) fail_('VALIDASI', 'Jenis kelamin L atau P');
    if (k === 'tgl_lahir' && (!tanggalSah_(v) || v < '1990-01-01' || v > today_())) fail_('VALIDASI', 'Tanggal lahir wajib diisi dengan tanggal yang benar (YYYY-MM-DD)');
    if (k === 'no_hp' && v && !/^(08|\+628)\d{8,12}$/.test(v.replace(/[\s-]/g, ''))) fail_('VALIDASI', 'Nomor HP diawali 08 atau +62, 10–14 digit');
    if (k === 'email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) fail_('VALIDASI', 'Format email tidak valid');
    if (k === 'rombel' && !POLA_ROMBEL_.test(v)) fail_('VALIDASI', 'Kelas seperti "X 1", "XI 2", "XII 3"');
    if (k === 'angkatan' && v && !/^A\d{1,3}$/.test(v)) fail_('VALIDASI', 'Angkatan seperti A18');
    if (k === 'status' && STATUS_SISWA_.indexOf(v) < 0) fail_('VALIDASI', 'Status: aktif, lulus, pindah, atau keluar');
    if (k === 'nis' && v && !/^[A-Za-z0-9.\/-]+$/.test(v)) fail_('VALIDASI', 'NIS hanya huruf, angka, titik, garis miring, atau tanda hubung');
    patch[k] = v;
    ubah[k] = [lama.slice(0, 80), v.slice(0, 80)];
  });
  if (patch.rombel) patch.kelas = patch.rombel.split(' ')[0];
  var keys = Object.keys(ubah);
  if (!keys.length) return paketSiswa_(user, analisis_(s.nisn, true), true);
  withLock_(function () {
    invalidate_('SISWA');
    update_('SISWA', siswaByNisn_(s.nisn), patch);
    if (patch.nama) {
      // nama akun siswa ikut diperbaiki (tampil di menu akun & daftar pengguna)
      invalidate_('USERS');
      rows_('USERS').filter(function (u) { return u.role === 'siswa' && u.ref_id === s.nisn; }).forEach(function (u) { update_('USERS', u, { nama: patch.nama }); });
    }
  });
  MEMO_ = {};
  audit_(user, 'ubah_data_siswa', 'SISWA', s.nisn, ubah);
  kabari_(s.nisn, 'verifikasi', 'Data sekolah diperbarui', keys.map(function (k) { return KOLOM_DATA_SISWA_[k][1]; }).join(', ') + ' diperbarui oleh ' + user.nama + '.', 'profil', true);
  return paketSiswa_(user, analisis_(s.nisn, true), true);
}

// ============================================================ TARIK DATA DARI GOOGLE SHEET (v1.4.0)
/** Tombol "Tarik data" untuk guru & admin: perubahan yang diketik langsung di spreadsheet langsung dipakai aplikasi.
 *  Cache server dibersihkan (data master, pengaturan, kalender, pengumuman, hasil TO), ID yang kosong/ganda di baris
 *  ketikan manual diperbaiki, lalu prediksi dihitung ulang: wali kelas untuk kelas binaannya, guru BK/admin/kepala sekolah
 *  untuk semua siswa. Hitung ulang massal dibatasi sekali per JEDA_TARIK_DETIK_ agar klik beruntun tidak membebani server. */
var JEDA_TARIK_DETIK_ = 45;
function A_tarikData(p, user) {
  var t0 = Date.now();
  // semua cache tabel (v1.5.0), data master, dan hasil TO tidak berlaku lagi: isi sheet dibaca ulang
  bumpSemuaTabel_();
  MEMO_ = {};
  // ID ganda (baris yang disalin manual di sheet) dirapikan oleh BK/admin; wali & kepala sekolah hanya memuat ulang data
  var rapi = (user.role === 'bk' || user.role === 'admin') ? rapikanIdData_() : {};
  if (rapi.HASIL_TO) { bumpVer_('TO'); MEMO_ = {}; }
  var semua = user.role !== 'wali', kunci = 'TARIK:' + (semua ? 'SEMUA' : user.user_id), c = cache_();
  var sebelumnya = c.get(kunci), hitung = { jumlah: 0 };
  if (!sebelumnya) {
    c.put(kunci, now_(), JEDA_TARIK_DETIK_);
    try { hitung = semua ? hitungSemua_() : hitungUlangSebagian_(lingkupSiswa_(user).map(function (x) { return x.nisn; })); }
    catch (e) { c.remove(kunci); throw e; }
  }
  var jumlah = {};
  ['SISWA', 'RINGKASAN_RAPOR', 'HASIL_TO', 'PRESTASI', 'KALENDER_SELEKSI'].forEach(function (n) { try { jumlah[n] = rows_(n).length; } catch (e) { jumlah[n] = 0; } });
  audit_(user, 'tarik_data', 'SPREADSHEET', '', { dihitung: hitung.jumlah || 0, dilewati: !!sebelumnya, id_dirapikan: rapi });
  return { waktu: now_(), detik: Math.round((Date.now() - t0) / 100) / 10, dihitung: hitung.jumlah || 0, baru_saja: sebelumnya || '', jumlah: jumlah };
}

// ============================================================ PEMERIKSAAN SISTEM & UJI AKSES (v1.4.2)
/** Pemeriksaan kesalahan otomatis untuk admin & guru BK (Admin › Pemeriksaan). Setiap pemeriksaan berdiri sendiri: yang gagal
 *  dijalankan dilaporkan sebagai masalah, pemeriksaan lain tetap berjalan. Hasil berupa daftar
 *  { id, kelompok, judul, status: ok|info|peringatan|masalah, jumlah, pesan, contoh[], saran, perbaikan } — "perbaikan" menunjuk
 *  tombol perbaikan otomatis yang aman (PERBAIKAN_OTOMATIS_). Uji akses menjalankan fungsi halaman yang sama dengan aplikasi
 *  untuk setiap akun aktif, tanpa menulis apa pun (UJI_KERING_), lalu memeriksa bahwa data yang kembali memang milik akun itu. */
var KELOMPOK_PERIKSA_ = ['Instalasi & jadwal', 'Akun & akses masuk', 'Data siswa', 'Catatan siswa', 'Master & pengaturan', 'Galat tercatat', 'Uji akses akun'];
var PERAN_DIKENAL_ = ['siswa', 'ortu', 'wali', 'bk', 'pimsek', 'admin'];
var NAMA_PERAN_ = { siswa: 'Siswa', ortu: 'Orang tua', wali: 'Wali kelas', bk: 'Guru BK', pimsek: 'Kepala sekolah', admin: 'Admin' };
var STATUS_AKUN_DIKENAL_ = ['aktif', 'nonaktif', 'menunggu', 'verifikasi', 'terkunci'];
var JOB_INTERVAL_HARI_ = { jobMalam: 2, jobPagi: 2, jobBackup: 2, jobRingkasanMingguan: 8 };
var NAMA_JOB_ = { jobMalam: 'Hitung ulang malam (01.00)', jobPagi: 'Pengingat & pemeriksaan pagi (05.00)', jobBackup: 'Cadangan harian (23.00)', jobRingkasanMingguan: 'Ringkasan mingguan (Senin 06.00)' };

function barisAman_(name) { try { return rows_(name); } catch (e) { return null; } }
/** Selisih hari dari tanggal (awal teks yyyy-MM-dd) ke hari ini; null bila bukan tanggal. */
function selisihHari_(iso) {
  var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/), t = today_().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m || !t) return null;
  return Math.round((Date.UTC(+t[1], +t[2] - 1, +t[3]) - Date.UTC(+m[1], +m[2] - 1, +m[3])) / 86400000);
}
function unameKunci_(v) { var s = str_(v); return /^\d+$/.test(s) ? padNisn_(s) : s.toLowerCase(); }
function akunBisaMasuk_(u) { return u.status === 'aktif' || u.status === 'terkunci' || u.status === ''; }
function siswaAktif_(s) { return s.status === 'aktif' || !s.status; }
function hitungPer_(list, f) { var o = {}; list.forEach(function (x) { var k = f(x) || '—'; o[k] = (o[k] || 0) + 1; }); return o; }
function teksPer_(o) { return Object.keys(o).sort().map(function (k) { return k + ': ' + o[k]; }); }

/** Perbaikan otomatis yang aman (tidak menghapus data). peran: siapa yang boleh menjalankan dari aplikasi. */
var PERBAIKAN_OTOMATIS_ = {
  rapikan_akun: { judul: 'Rapikan ID akun ganda', peran: ['admin', 'bk'], jalankan: function () {
    MEMO_ = {};
    var ids = pastikanAkunUnik_();
    MEMO_ = {};
    var sisa = grupAkun_().ganda;
    return { pesan: ids.length ? 'ID akun ganda dirapikan: ' + ids.join(', ') + '. Pemilik akun yang ID-nya diganti cukup masuk lagi.' + (sisa.length ? ' Masih ada ' + sisa.length + ' ID ganda; jalankan sekali lagi.' : '') : 'Tidak ada ID akun ganda.' };
  } },
  tautkan_akun: { judul: 'Tautkan ulang akun siswa', peran: ['admin', 'bk'], jalankan: function () {
    if (typeof perbaikiData_ !== 'function') fail_('VALIDASI', 'Setup.gs versi ' + CD_VERSION + ' belum terpasang di proyek Apps Script.');
    MEMO_ = {};
    pastikanAkunUnik_();
    var lap = perbaikiData_(['tautan_akun_siswa']);
    return { pesan: lap.perbaikan.length ? lap.perbaikan.length + ' tautan akun siswa diperbaiki.' : 'Semua tautan akun siswa sudah benar.', rincian: lap.perbaikan };
  } },
  rapikan_id: { judul: 'Beri ID baru pada catatan ber-ID ganda/kosong', peran: ['admin', 'bk'], jalankan: function () {
    MEMO_ = {};
    var r = rapikanIdData_(), k = Object.keys(r);
    bumpVer_('TO'); bumpVer_('MASTER');
    return { pesan: k.length ? k.map(function (n) { return n + ': ' + r[n] + ' baris'; }).join(', ') + ' diberi ID baru. Isi catatan tidak berubah.' : 'Semua ID catatan sudah unik.' };
  } },
  hitung_ulang: { judul: 'Hitung ulang semua prediksi', peran: ['admin', 'bk'], jalankan: function () {
    var r = hitungSemua_();
    return { pesan: 'Prediksi ' + r.jumlah + ' siswa dihitung ulang (' + r.detik + ' detik)' + (r.gagal ? '; ' + r.gagal + ' siswa gagal dihitung (lihat rinciannya di bawah).' : '.') };
  } },
  bakukan_status: { judul: 'Bakukan isian status', peran: ['admin', 'bk'], jalankan: function () {
    if (typeof perbaikiData_ !== 'function') fail_('VALIDASI', 'Setup.gs versi ' + CD_VERSION + ' belum terpasang di proyek Apps Script.');
    var lap = perbaikiData_(['status_baku']);
    return { pesan: lap.perbaikan.length ? lap.perbaikan.length + ' isian status dibakukan.' : 'Semua isian status sudah baku.', rincian: lap.perbaikan };
  } },
  lengkapi_struktur: { judul: 'Lengkapi sheet & kolom database', peran: ['admin'], jalankan: function () {
    if (typeof setupDatabase_ !== 'function') fail_('VALIDASI', 'Setup.gs versi ' + CD_VERSION + ' belum terpasang di proyek Apps Script.');
    var log = setupDatabase_(ss_());
    MEMO_ = {};
    return { pesan: log };
  } },
  pasang_jadwal: { judul: 'Pasang ulang jadwal otomatis', peran: ['admin'], jalankan: function () {
    if (typeof pasangTrigger_ !== 'function') fail_('VALIDASI', 'Setup.gs versi ' + CD_VERSION + ' belum terpasang di proyek Apps Script.');
    var n = pasangTrigger_();
    return { pesan: n + ' jadwal otomatis terpasang: hitung ulang 01.00, pengingat & pemeriksaan 05.00, cadangan 23.00, ringkasan mingguan Senin 06.00.' };
  } },
  cadangan: { judul: 'Buat cadangan database sekarang', peran: ['admin'], jalankan: function () {
    var r = backupSekarang_('manual');
    return { pesan: 'Cadangan dibuat: ' + r.nama + '.' };
  } }
};

function A_pemeriksaan(p, user) {
  var lengkap = str_(p.mode) === 'lengkap', c = cache_();
  if (lengkap) {
    var jalan = c.get('PERIKSA:JALAN');
    if (jalan) fail_('PEMERIKSAAN_BERJALAN', 'Pemeriksaan lengkap sedang berjalan (dimulai pukul ' + String(jalan).slice(11, 16) + '). Tunggu beberapa menit, lalu tekan Periksa lagi.');
    c.put('PERIKSA:JALAN', now_(), 420);
  }
  var h;
  try { h = pemeriksaanSistem_({ mode: lengkap ? 'lengkap' : 'cepat', versiTampilan: str_(p.versi_tampilan, 20), peran: user.role }); }
  finally { if (lengkap) c.remove('PERIKSA:JALAN'); }
  return hasilPeriksaUntuk_(h, user);
}
/** Tombol perbaikan hanya ditawarkan kepada peran yang boleh menjalankannya. */
function hasilPeriksaUntuk_(h, user) {
  h.hasil.forEach(function (c) {
    if (!c.perbaikan) return;
    var f = PERBAIKAN_OTOMATIS_[c.perbaikan];
    c.perbaikan_judul = f ? f.judul : '';
    c.boleh_perbaiki = !!f && f.peran.indexOf(user.role) >= 0;
  });
  h.peran = user.role;
  return h;
}
function A_perbaikiOtomatis(p, user) {
  var kode = str_(p.kode), f = PERBAIKAN_OTOMATIS_.hasOwnProperty(kode) ? PERBAIKAN_OTOMATIS_[kode] : null;
  if (!f) fail_('VALIDASI', 'Perbaikan tidak dikenal. Muat ulang halaman.');
  if (f.peran.indexOf(user.role) < 0) fail_('AKSES_DITOLAK', 'Perbaikan ini hanya bisa dijalankan admin.');
  var t0 = Date.now(), r = f.jalankan(user) || {};
  MEMO_ = {};
  audit_(user, 'perbaikan_otomatis', 'SISTEM', kode, { pesan: str_(r.pesan, 300), rincian: (r.rincian || []).length });
  var h = pemeriksaanSistem_({ mode: 'cepat', versiTampilan: str_(p.versi_tampilan, 20), peran: user.role });
  return { kode: kode, judul: f.judul, pesan: str_(r.pesan, 2000) || 'Selesai.', rincian: (r.rincian || []).slice(0, 40).map(function (x) { return str_(x, 300); }),
    detik: Math.round((Date.now() - t0) / 100) / 10, periksa: hasilPeriksaUntuk_(h, user) };
}
/** Galat dari perangkat pengguna (tampilan). Publik karena galat bisa terjadi sebelum masuk; angka panjang & email disamarkan. */
function A_laporGalat(p) {
  rateLimit_('lapor-galat', 150, 3600);
  var bersih = function (v, max) {
    return str_(v, max * 3).replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]').replace(/\d{6,}/g, '[angka]').slice(0, max);
  };
  var pesan = bersih(p.pesan, 300);
  if (!pesan) return { dicatat: false };
  var detail = ['halaman: ' + bersih(p.halaman, 60), 'versi tampilan: ' + bersih(p.versi, 20), 'perangkat: ' + bersih(p.perangkat, 160), bersih(p.detail, 900)]
    .filter(function (x) { return x && !/: $/.test(x); }).join(' | ');
  return { dicatat: catatGalat_('tampilan', bersih(p.aksi || p.halaman, 60), pesan, detail, PERAN_DIKENAL_.indexOf(str_(p.peran)) >= 0 ? str_(p.peran) : '') };
}
/** Ringkasan pemeriksaan terakhir (beranda admin & BK). */
function periksaRingkas_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('PERIKSA_TERAKHIR') || 'null'); } catch (e) { return null; }
}
/** Dijalankan jobPagi: pemeriksaan cepat + notifikasi bila ada masalah/peringatan baru (atau masih ada setelah 3 hari). */
function periksaHarian_() {
  var h = pemeriksaanSistem_({ mode: 'cepat', harian: true });
  var masalah = h.hasil.filter(function (c) { return c.status === 'masalah'; }), peringatan = h.hasil.filter(function (c) { return c.status === 'peringatan'; });
  var props = PropertiesService.getScriptProperties(), lama = {};
  try { lama = JSON.parse(props.getProperty('PERIKSA_NOTIF') || '{}') || {}; } catch (e) { lama = {}; }
  var sig = masalah.map(function (c) { return 'M:' + c.id; }).concat(peringatan.map(function (c) { return 'P:' + c.id; })).sort().join('|');
  if (!sig) { if (lama.sig) props.setProperty('PERIKSA_NOTIF', JSON.stringify({ sig: '', waktu: today_() })); return h; }
  var ulang = !lama.waktu || (selisihHari_(lama.waktu) || 0) >= 3;
  if (sig === lama.sig && !ulang) return h;
  var penerima = rows_('USERS').filter(function (u) { return u.status === 'aktif' && (u.role === 'admin' || (u.role === 'bk' && masalah.length)); });
  var judul = 'Pemeriksaan sistem: ' + (masalah.length ? masalah.length + ' masalah' : '') + (masalah.length && peringatan.length ? ', ' : '') + (peringatan.length ? peringatan.length + ' peringatan' : '');
  var isi = masalah.concat(peringatan).slice(0, 3).map(function (c) { return c.judul; }).join('; ') + '. Buka Admin › Pemeriksaan untuk penyebab dan tombol perbaikannya.';
  notifBanyak_(penerima.map(function (u) { return { user_id: u.user_id, jenis: 'sistem', judul: judul, pesan: isi, link: 'admin~periksa' }; }));
  props.setProperty('PERIKSA_NOTIF', JSON.stringify({ sig: sig, waktu: today_() }));
  return h;
}

/** Penjelasan galat yang dikenal: kemungkinan penyebab + langkah. */
function analisaGalat_(pesan) {
  var p = String(pesan || '');
  if (/SHEET_TIDAK_ADA/.test(p)) return 'Sheet database belum ada: tekan "Lengkapi struktur" (admin) atau jalankan menu 1. Setup.';
  if (/DB_TIDAK_DITEMUKAN/.test(p)) return 'Program tidak menemukan spreadsheet database: jalankan menu Career Deck › 1. Setup dari spreadsheet database.';
  if (/SIBUK_COBA_LAGI/.test(p)) return 'Banyak penyimpanan bersamaan; biasanya hilang sendiri. Bila sering, hindari impor besar di jam sibuk.';
  if (/Prediksi gagal dihitung/.test(p)) return 'Lihat pemeriksaan "Prediksi berhasil dihitung" di kelompok Data siswa.';
  if (/Exceeded maximum execution time|timed out|timeout/i.test(p)) return 'Proses melebihi batas waktu Google (6 menit). Bagi impor menjadi beberapa bagian.';
  if (/Service invoked too many times|quota|kuota|Bandwidth|too many times/i.test(p)) return 'Kuota harian Google tercapai; coba lagi besok atau kurangi email/impor massal.';
  if (/BUKAN_JSON|Unexpected token|not valid JSON/i.test(p)) return 'Server menjawab bukan data: periksa deployment (akses "Anyone") dan URL /exec di index.html.';
  if (/JARINGAN|Failed to fetch|NetworkError|Load failed|network/i.test(p)) return 'Koneksi perangkat pengguna terputus saat memuat; biasanya bukan kesalahan aplikasi.';
  if (/ResizeObserver|^Script error\.?$/i.test(p)) return 'Pesan bawaan browser yang tidak mengganggu pemakaian.';
  if (/is not defined|is not a function|Cannot read propert|of undefined|of null/i.test(p)) return 'Galat program, biasanya karena file .gs/index.html tidak sama versinya (lihat "Versi file program"). Bila versinya sudah sama, kirim baris ini ke pengembang.';
  return 'Catat langkah pengguna saat galat muncul lalu coba ulangi. Bila terus terjadi, kirim baris ini ke pengembang.';
}

/** Halaman yang dibuka tiap peran (aksi API yang sama dengan tampilan). '@anak' = per anak, '@kelas' = per siswa kelas binaan,
 *  '@kelas1' = kelas binaan pertama, '@contoh' = satu siswa aktif sebagai contoh. */
var SKENARIO_UJI_ = {
  siswa: ['me', 'beranda', 'siswa', 'rekomendasi', 'simulasi', 'konseling', 'notifikasi', 'laporanSiswa'],
  ortu: ['me', 'notifikasi', 'konseling', 'beranda@anak', 'siswa@anak', 'rekomendasi@anak', 'laporanSiswa@anak'],
  wali: ['me', 'beranda', 'daftarSiswa', 'antrean', 'konseling', 'dataAlumni', 'statistik', 'users', 'drafRapor', 'notifikasi', 'laporanKelas@kelas1', 'siswa@kelas'],
  bk: ['me', 'beranda', 'daftarSiswa', 'antrean', 'konseling', 'dataAlumni', 'statistik', 'users', 'drafRapor', 'notifikasi', 'settings', 'infoGerbang', 'diagnostik', 'siswa@contoh', 'laporanSiswa@contoh', 'psikotesKelas', 'narasiKelas'],
  admin: ['me', 'beranda', 'daftarSiswa', 'antrean', 'konseling', 'dataAlumni', 'statistik', 'users', 'drafRapor', 'notifikasi', 'settings', 'infoGerbang', 'diagnostik', 'auditLog', 'siswa@contoh', 'laporanSiswa@contoh', 'psikotesKelas', 'narasiKelas'],
  pimsek: ['me', 'beranda', 'daftarSiswa', 'statistik', 'dataAlumni', 'konseling', 'notifikasi', 'laporanKelas@kelas1', 'siswa@contoh']
};
var NAMA_AKSI_UJI_ = {
  me: 'Akun saya', beranda: 'Beranda', siswa: 'Data siswa (Target, Tes, Akademik, Prestasi, Beasiswa, Checklist, Profil, Hasil, Laporan)',
  rekomendasi: 'Rekomendasi prodi', simulasi: 'Simulasi', konseling: 'Konseling', notifikasi: 'Notifikasi', daftarSiswa: 'Daftar siswa',
  antrean: 'Verifikasi', dataAlumni: 'Alumni', statistik: 'Statistik', users: 'Pengguna / akun siswa', drafRapor: 'Impor data',
  laporanKelas: 'Laporan kelas', laporanSiswa: 'Laporan SAPP siswa', settings: 'Pengaturan', infoGerbang: 'Halaman depan & kalender', diagnostik: 'Alat & diagnostik',
  auditLog: 'Audit log', publik: 'Halaman gerbang', katalog: 'Katalog prodi', infoDaftarStaf: 'Daftar akun guru', ping: 'Koneksi server',
  psikotesKelas: 'Psikotes & narasi (tabel psikotes)', narasiKelas: 'Psikotes & narasi (narasi rekomendasi)'
};
function ruteAksi_(a) {
  if (ROUTES_.hasOwnProperty(a)) return ROUTES_[a];
  return typeof ROUTES_TAMBAHAN_ !== 'undefined' && ROUTES_TAMBAHAN_.hasOwnProperty(a) ? ROUTES_TAMBAHAN_[a] : null;
}
function pesanGalatUji_(e) {
  var m = String(e && e.message || e), isi = m.indexOf(':') > 0 ? m.slice(m.indexOf(':') + 1).trim() : '';
  if (/^SISWA_TIDAK_DITEMUKAN/.test(m)) return 'Data siswa tidak ditemukan (NISN tidak ada di sheet SISWA).';
  if (/^AKSES_DITOLAK/.test(m)) return 'Akses ditolak' + (isi ? ': ' + isi : '.');
  if (/^SESI_BERAKHIR/.test(m)) return 'Akun tidak dikenali (pengguna akan langsung keluar lagi setelah masuk).';
  if (/^SHEET_TIDAK_ADA/.test(m)) return 'Sheet database belum ada (' + isi + ').';
  return m.slice(0, 220);
}
/** Pemeriksaan isi jawaban: data milik akun yang benar, cakupan wali, dan data rahasia tidak ikut terkirim. */
function periksaKeluaranUji_(aksi, out, user, p) {
  var r = user.role;
  if (aksi === 'me') {
    if (!out || str_(out.user_id) !== str_(user.user_id) || !samaUsername_(out.username, user.username)) return 'Data akun yang kembali bukan milik akun ini.';
    if (r === 'siswa' && (!out.siswa || out.siswa.nisn !== user.ref_id)) return 'Akun siswa tidak tertaut ke data siswa (NISN "' + (user.ref_id || 'kosong') + '" tidak ada di sheet SISWA).';
  }
  if ((aksi === 'beranda' || aksi === 'siswa') && (r === 'siswa' || p.nisn)) {
    var harap = padNisn_(p.nisn || user.ref_id);
    if (!out || !out.siswa || out.siswa.nisn !== harap) return 'Halaman menampilkan data siswa lain (' + (out && out.siswa ? out.siswa.nisn : 'kosong') + ', seharusnya ' + harap + ').';
  }
  if (out && out.psiko && r !== 'bk' && r !== 'admin' && (out.psiko.iq_1 !== undefined || out.psiko.iq_2 !== undefined)) return 'Skor IQ mentah ikut terkirim ke ' + (NAMA_PERAN_[r] || r) + ' (seharusnya hanya guru BK/admin).';
  if (r === 'wali' && aksi === 'daftarSiswa') {
    var kb = kelasBinaan_(user), luar = ((out && out.siswa) || []).filter(function (s) { return kb.indexOf(normRombelKode_(s.rombel)) < 0; });
    if (luar.length) return luar.length + ' siswa di luar kelas binaan ikut tampil.';
  }
  if (r === 'wali' && aksi === 'users') {
    var kb2 = kelasBinaan_(user), luar2 = ((out && out.users) || []).filter(function (x) { return x.role !== 'siswa' || kb2.indexOf(normRombelKode_(x.rombel)) < 0; });
    if (luar2.length) return luar2.length + ' akun di luar kelas binaan ikut tampil.';
  }
  if ((r === 'wali' || r === 'pimsek') && aksi === 'konseling' && ((out && out.daftar) || []).some(function (k) { return k.pesan !== undefined || k.catatan_staf !== undefined; })) return 'Isi percakapan konseling ikut terkirim ke ' + NAMA_PERAN_[r] + '.';
  if (aksi === 'laporanSiswa') {
    var ls = out && out.siswa && out.siswa[0], harapL = padNisn_(p.nisn || user.ref_id);
    if (!ls || !ls.siswa || ls.siswa.nisn !== harapL) return 'Laporan menampilkan data siswa lain (' + (ls && ls.siswa ? ls.siswa.nisn : 'kosong') + ', seharusnya ' + harapL + ').';
    if (ls.psiko && (ls.psiko.iq_1 !== undefined || ls.psiko.iq_2 !== undefined)) return 'Skor IQ mentah ikut di laporan (seharusnya hanya kategori).';
  }
  if (aksi === 'laporanKelas') {
    var g = ((out && out.siswa) || []).filter(function (s) { return s.galat; });
    if (g.length) return 'Laporan kelas gagal untuk ' + g.length + ' siswa: ' + String(g[0].galat).slice(0, 160);
  }
  return '';
}
/** Pilih beberapa akun per peran secara bergiliran (setiap pemeriksaan cepat menguji akun yang berbeda). */
function sampelPerPeran_(list, n) {
  var per = {}, out = [], props = PropertiesService.getScriptProperties();
  var giliran = +(props.getProperty('UJI_GILIRAN') || 0) || 0;
  try { props.setProperty('UJI_GILIRAN', String(giliran + 1)); } catch (e) { /* abaikan */ }
  list.forEach(function (u) { (per[u.role] = per[u.role] || []).push(u); });
  Object.keys(per).forEach(function (r) {
    var a = per[r], mulai = (giliran * n) % a.length;
    for (var i = 0; i < Math.min(n, a.length); i++) out.push(a[(mulai + i) % a.length]);
  });
  return out;
}
/** Uji akses: setiap akun (atau contoh per peran) "membuka" halaman-halamannya. Tidak ada yang ditulis ke database. */
function ujiAksesAkun_(opsi) {
  var t0 = opsi.t0 || Date.now(), batas = opsi.batasMs || 30000;
  var semua = rows_('USERS').filter(function (u) { return PERAN_DIKENAL_.indexOf(u.role) >= 0 && akunBisaMasuk_(u) && str_(u.user_id); });
  // peran bergiliran (siswa, ortu, wali, ...) agar semua peran teruji walau batas waktu tercapai
  var per = {}, urut = [];
  (opsi.lengkap ? semua : sampelPerPeran_(semua, 2)).forEach(function (u) { (per[u.role] = per[u.role] || []).push(u); });
  for (var putaran = 0, sisa = true; sisa; putaran++) {
    sisa = false;
    PERAN_DIKENAL_.forEach(function (r) { if (per[r] && per[r][putaran]) { urut.push(per[r][putaran]); sisa = true; } });
  }
  var h = { total: semua.length, rencana: urut.length, diuji: 0, per_peran: {}, aksi: 0, n_gagal: 0, gagal: [], terpotong: false,
    maks_kb: 0, maks_aksi: '', menulis: {}, nisn_teruji: {}, data_siswa: { diuji: 0, total: 0, gagal: [], mulai: 0 }, publik: [], mulai: 0, akun_sudah: '' };
  // pemeriksaan lengkap yang terhenti oleh batas waktu Google dilanjutkan dari titik berhentinya (berlaku 1 hari)
  var props = PropertiesService.getScriptProperties(), kursor = null;
  if (opsi.lengkap) {
    try { kursor = JSON.parse(props.getProperty('UJI_KURSOR') || 'null'); } catch (e) { kursor = null; }
    if (!kursor || !kursor.waktu || (selisihHari_(kursor.waktu) || 0) > 1 || kursor.n !== urut.length) kursor = null;
  }
  var simpanKursor = function (fase, i) { try { props.setProperty('UJI_KURSOR', JSON.stringify({ fase: fase, i: i, n: urut.length, waktu: now_(), akun_sudah: fase === 'siswa' ? (kursor && kursor.akun_sudah) || now_() : '' })); } catch (e) { /* abaikan */ } };
  var contohNisn = (rows_('SISWA').filter(function (s) { return s.nisn && siswaAktif_(s); })[0] || {}).nisn || '';
  var jalankan = function (aksi, p, user, u) {
    var r = ruteAksi_(aksi), label = NAMA_AKSI_UJI_[aksi] || aksi;
    h.aksi++;
    var gagal = function (pesan) {
      h.n_gagal++;
      if (h.gagal.length < 300) h.gagal.push({ username: str_(u.username), nama: namaRapi_(u.nama), role: u.role, aksi: aksi, halaman: label, nisn: p.nisn || '', pesan: String(pesan).slice(0, 240) });
    };
    if (!r) return gagal('Aksi "' + aksi + '" tidak dikenal server (file .gs belum versi terbaru).');
    if (r.roles && r.roles.indexOf(user.role) < 0) return gagal('Halaman ini ada di menu ' + NAMA_PERAN_[user.role] + ', tetapi server menolak aksesnya.');
    try {
      var out = r.fn(JSON.parse(JSON.stringify(p)), user);
      var json = JSON.stringify(out === undefined ? null : out) || '';
      if (json.length > h.maks_kb * 1024) { h.maks_kb = Math.round(json.length / 1024); h.maks_aksi = label; }
      if (json.length > 4500000) gagal('Data terlalu besar untuk dikirim ke perangkat (' + Math.round(json.length / 104857.6) / 10 + ' MB).');
      var salah = periksaKeluaranUji_(aksi, out, user, p);
      if (salah) gagal(salah);
    } catch (e) {
      var m = String(e && e.message || e);
      // fungsi baca yang sekaligus merapikan data (mis. ID kosong) dicegah menulis selama uji: bukan galat akses
      if (/^UJI_KERING/.test(m)) { h.menulis[label] = 1; return; }
      gagal(pesanGalatUji_(e));
    }
    if (aksi === 'siswa' && p.nisn) h.nisn_teruji[padNisn_(p.nisn)] = 1;
    if (aksi === 'siswa' && user.role === 'siswa') h.nisn_teruji[user.ref_id] = 1;
  };
  UJI_KERING_ = true;
  try {
    ['ping', 'publik', 'katalog', 'infoDaftarStaf'].forEach(function (a) {
      try { var r = ruteAksi_(a); if (!r) throw new Error('aksi tidak dikenal server'); JSON.stringify(r.fn({}, null)); }
      catch (e) { h.publik.push((NAMA_AKSI_UJI_[a] || a) + ': ' + pesanGalatUji_(e)); }
    });
    var mulaiAkun = kursor && kursor.fase === 'akun' ? Math.min(+kursor.i || 0, urut.length) : 0;
    if (kursor && kursor.fase === 'siswa') { mulaiAkun = urut.length; h.akun_sudah = kursor.akun_sudah || kursor.waktu; }
    h.mulai = mulaiAkun < urut.length ? mulaiAkun : 0;
    for (var i = mulaiAkun; i < urut.length; i++) {
      if (i > mulaiAkun && Date.now() - t0 > batas) { h.terpotong = true; if (opsi.lengkap) simpanKursor('akun', i); break; }
      var u = urut[i], user = strip_(u);
      delete user.password_hash; delete user.salt;
      user._token = 'UJI-AKSES';
      h.diuji++;
      h.per_peran[u.role] = (h.per_peran[u.role] || 0) + 1;
      (SKENARIO_UJI_[u.role] || []).forEach(function (langkah) {
        var bag = langkah.split('@'), aksi = bag[0], sasaran = bag[1], daftar = [{}];
        if (sasaran === 'anak') daftar = anak_(user).map(function (n) { return { nisn: n }; });
        else if (sasaran === 'kelas') daftar = lingkupSiswa_(user).map(function (s) { return { nisn: s.nisn }; });
        else if (sasaran === 'kelas1') {
          var kls = user.role === 'wali' ? kelasBinaan_(user).filter(function (k) { return lingkupSiswa_(user).some(function (s) { return normRombelKode_(s.rombel) === k; }); })
            : (lingkupSiswa_(user)[0] ? [lingkupSiswa_(user)[0].rombel] : []);
          daftar = kls.slice(0, 1).map(function (k) { return { rombel: k }; });
        } else if (sasaran === 'contoh') daftar = contohNisn ? [{ nisn: contohNisn }] : [];
        else if (aksi === 'simulasi') daftar = [{ ubah: {} }];
        daftar.forEach(function (p) { jalankan(aksi, p, user, u); });
      });
    }
    // data setiap siswa (yang belum teruji lewat akunnya sendiri) bisa dibuka — sebagai guru BK
    if (opsi.lengkap && !h.terpotong) {
      var staf = { user_id: 'UJI-SISTEM', username: 'uji-sistem', role: 'bk', nama: 'Uji sistem', status: 'aktif', _token: 'UJI-AKSES' };
      // urutan tetap (urutan baris SISWA) agar lanjutan berikutnya mulai dari siswa yang belum teruji
      var daftarSiswa = rows_('SISWA').filter(function (s) { return s.nisn && (siswaAktif_(s) || s.status === 'lulus'); });
      var mulaiSiswa = kursor && kursor.fase === 'siswa' ? Math.min(+kursor.siswa_i || +kursor.i || 0, daftarSiswa.length) : 0;
      h.data_siswa.mulai = mulaiSiswa;
      h.data_siswa.total = daftarSiswa.filter(function (s, k) { return k >= mulaiSiswa && !h.nisn_teruji[s.nisn]; }).length;
      for (var j = mulaiSiswa; j < daftarSiswa.length; j++) {
        if (j > mulaiSiswa && Date.now() - t0 > batas) { h.terpotong = true; simpanKursor('siswa', j); break; }
        var s = daftarSiswa[j];
        if (h.nisn_teruji[s.nisn]) continue;
        h.data_siswa.diuji++;
        try {
          var out = A_siswa({ nisn: s.nisn }, staf), json = JSON.stringify(out) || '';
          if (!out || !out.siswa || out.siswa.nisn !== s.nisn) throw new Error('data yang kembali bukan milik siswa ini');
          if (json.length > 4500000) throw new Error('data terlalu besar (' + Math.round(json.length / 104857.6) / 10 + ' MB)');
        } catch (e) {
          if (!/^UJI_KERING/.test(String(e && e.message))) h.data_siswa.gagal.push({ nisn: s.nisn, nama: namaRapi_(s.nama), rombel: s.rombel, pesan: pesanGalatUji_(e) });
        }
      }
    }
    // selesai sampai akhir: lanjutan berikutnya kembali dari awal
    if (opsi.lengkap && !h.terpotong) { try { props.deleteProperty('UJI_KURSOR'); } catch (e) { /* abaikan */ } }
  } finally { UJI_KERING_ = false; }
  return h;
}

/** Inti pemeriksaan. opsi.mode: 'cepat' (uji akses contoh akun) | 'lengkap' (semua akun + data setiap siswa). */
function pemeriksaanSistem_(opsi) {
  opsi = opsi || {};
  var t0 = Date.now(), mode = opsi.mode === 'lengkap' ? 'lengkap' : 'cepat', hasil = [], K = KELOMPOK_PERIKSA_;
  var props = PropertiesService.getScriptProperties();
  MEMO_ = {};
  try { pastikanAkunUnik_(); } catch (e) { /* dilaporkan di pemeriksaan akun */ }
  var cek = function (id, kelompok, judul, fn) {
    var c = { id: id, kelompok: kelompok, judul: judul, status: 'ok', jumlah: 0, pesan: '', contoh: [], saran: '', perbaikan: '' };
    try {
      var r = fn();
      if (r) for (var k in r) c[k] = r[k];
    } catch (e) {
      c.status = 'masalah';
      c.pesan = 'Pemeriksaan ini gagal dijalankan: ' + String(e && e.message || e).slice(0, 200);
      c.saran = 'Biasanya karena sheet atau kolom database belum lengkap. Jalankan menu Career Deck › 1. Setup di spreadsheet, lalu periksa lagi.';
    }
    c.jumlah_contoh = (c.contoh || []).length;
    c.contoh = (c.contoh || []).slice(0, 15).map(function (x) { return str_(x, 400); });
    hasil.push(c);
  };
  var U = barisAman_('USERS') || [], SW = barisAman_('SISWA') || [], sIdx = {};
  SW.forEach(function (s) { if (s.nisn && !sIdx[s.nisn]) sIdx[s.nisn] = s; });
  var namaS = function (s) { return (s.rombel ? s.rombel + ' · ' : '') + namaRapi_(s.nama); };
  // guru BK tidak melihat rincian akun admin, kepala sekolah, guru BK lain, dan pendaftaran guru (sama dengan Admin › Pengguna)
  var sembunyikan = opsi.peran === 'bk';
  var stafRahasia = function (u) { return sembunyikan && (['admin', 'pimsek', 'bk'].indexOf(u.role) >= 0 || u.status === 'menunggu' && u.role === 'wali' || u.status === 'verifikasi'); };
  var namaU = function (u) { return stafRahasia(u) ? 'akun ' + (NAMA_PERAN_[u.role] || 'staf').toLowerCase() + ' (rinciannya hanya untuk admin)' : namaRapi_(u.nama) + ' (' + str_(u.username) + ')'; };
  var labelU = function (u) { return stafRahasia(u) ? namaU(u) : (NAMA_PERAN_[u.role] || u.role) + ' ' + namaU(u); };

  // ---------------------------------------------------------------- instalasi & jadwal
  cek('versi_file', K[0], 'Versi file program sama', function () {
    var v = versiFile_(), beda = Object.keys(v).filter(function (k) { return v[k] !== CD_VERSION; }).map(function (k) { return k + ' (' + v[k] + ')'; });
    if (opsi.versiTampilan && opsi.versiTampilan !== CD_VERSION) beda.push('index.html (' + opsi.versiTampilan + ')');
    if (!beda.length) return { pesan: 'Code.gs, Fitur.gs, Setup.gs' + (opsi.versiTampilan ? ', dan index.html' : '') + ' sama-sama versi ' + CD_VERSION + '.' };
    return { status: 'masalah', jumlah: beda.length, contoh: beda, pesan: 'Ada file yang belum versi ' + CD_VERSION + ', sehingga sebagian fitur bisa gagal atau berperilaku lain.',
      saran: 'Tempel ulang file tersebut dari paket terbaru (Ekstensi › Apps Script; index.html juga di GitHub Pages bila dipakai), simpan, lalu Terapkan › Kelola deployment › Edit › Versi baru.' };
  });
  cek('file_aset', K[0], 'Gambar halaman depan desktop (Aset.gs) terpasang', function () {
    var a = typeof ASET_GERBANG_ !== 'undefined' && ASET_GERBANG_ && ASET_GERBANG_.gambar ? ASET_GERBANG_ : null;
    if (a) return { pesan: 'Aset.gs terpasang (gambar versi ' + a.versi + '). Halaman depan di layar lebar memakai desain gerbang sekolah.' };
    if (typeof DEMO_TAMPILKAN_KODE_ !== 'undefined') return { pesan: 'Mode demo: gambar halaman depan desktop hanya disertakan di aplikasi sekolah.' };
    return { status: 'peringatan', jumlah: 1, pesan: 'File Aset.gs belum ada, sehingga halaman depan di laptop/komputer memakai ilustrasi bawaan, bukan desain gerbang sekolah.',
      saran: 'Di Ekstensi › Apps Script klik + › Skrip, beri nama Aset, tempel seluruh isi Aset.gs dari paket, simpan, lalu Terapkan › Kelola deployment › Edit › Versi baru.' };
  });
  cek('fungsi_ganda', K[0], 'Tidak ada file .gs lain yang menimpa program', function () {
    var t = typeof cekFungsiGanda_ === 'function' ? cekFungsiGanda_() : '';
    return t ? { status: 'masalah', jumlah: 1, pesan: t } : { pesan: 'Fungsi doGet/doPost milik Career Deck.' };
  });
  cek('file_index', K[0], 'File tampilan (index) ada di Apps Script', function () {
    var t = typeof cekIndex_ === 'function' ? cekIndex_() : '';
    return t ? { status: 'peringatan', jumlah: 1, pesan: t, saran: 'Bila sekolah hanya memakai alamat GitHub Pages, peringatan ini boleh diabaikan.' } : { pesan: 'File index ada.' };
  });
  cek('struktur_db', K[0], 'Struktur database lengkap (sheet & kolom)', function () {
    if (typeof SCHEMA_ === 'undefined' || !Object.keys(SCHEMA_).length) return { status: 'info', pesan: 'Daftar struktur ada di Setup.gs, yang belum terpasang atau masih versi lama.' };
    var ss = ss_(), otomatis = { LOG_GALAT: 1, REKOMENDASI_BK: 1, NILAI_MAPEL: 1 }, kolomOtomatis = { 'USERS.sesi_sejak': 1, 'USERS.wajib_ganti': 1, 'SESSIONS.username': 1 };
    kolomAspekPsiko_().forEach(function (k) { kolomOtomatis['PSIKOMETRI.' + k] = 1; });
    var sheetHilang = [], kolomHilang = [], ganda = [], penting = false;
    Object.keys(SCHEMA_).forEach(function (name) {
      var sh = ss.getSheetByName(name);
      if (!sh) { if (!otomatis[name]) { sheetHilang.push(name); penting = true; } return; }
      var lc = sh.getLastColumn();
      var cur = lc ? sh.getRange(1, 1, 1, lc).getValues()[0].map(function (x) { return String(x).trim(); }) : [];
      var miss = SCHEMA_[name].filter(function (x) { return cur.indexOf(x) < 0; });
      if (miss.length) {
        kolomHilang.push(name + ': ' + miss.join(', '));
        if (miss.some(function (x) { return !kolomOtomatis[name + '.' + x]; })) penting = true;
      }
      var seen = {};
      cur.forEach(function (x) { if (x && seen[x]) ganda.push(name + '.' + x); if (x) seen[x] = 1; });
    });
    var n = sheetHilang.length + kolomHilang.length + ganda.length;
    if (!n) return { pesan: Object.keys(SCHEMA_).length + ' sheet beserta kolomnya lengkap.' };
    var r = { status: ganda.length || penting ? 'masalah' : 'info', jumlah: n,
      contoh: sheetHilang.map(function (x) { return 'Sheet belum ada: ' + x; }).concat(kolomHilang.map(function (x) { return 'Kolom belum ada di ' + x; }), ganda.map(function (x) { return 'Judul kolom tertulis dua kali: ' + x; })),
      pesan: (sheetHilang.length || kolomHilang.length ? (penting ? 'Struktur database belum lengkap: isian untuk kolom yang belum ada tidak tersimpan dan fitur yang memakainya bisa gagal. ' : 'Ada kolom tambahan versi baru yang belum dibuat (dibuat otomatis saat dibutuhkan). ') : '') +
        (ganda.length ? 'Ada judul kolom yang tertulis dua kali, sehingga isian bisa terbaca dari kolom yang salah.' : ''),
      saran: (sheetHilang.length || kolomHilang.length ? 'Tekan "Lengkapi sheet & kolom" (admin) atau jalankan menu Career Deck › 1. Setup. Data yang sudah ada tidak diubah. ' : '') +
        (ganda.length ? 'Ganti nama atau hapus salah satu kolom berjudul sama di sheet tersebut (pastikan isinya tidak dipakai).' : '') };
    if (sheetHilang.length || kolomHilang.length) r.perbaikan = 'lengkapi_struktur';
    return r;
  });
  cek('jadwal', K[0], 'Jadwal otomatis berjalan', function () {
    var jobs = Object.keys(JOB_INTERVAL_HARI_), tr = null, telat = [];
    try { tr = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }); } catch (e) { tr = null; }
    // jadwal yang belum pernah mencatat waktu jalan (baru dipasang / baru diperbarui ke v1.4.2) dicek dari daftar jadwal;
    // hitung ulang terbaru hanya dipakai sebagai bukti bila daftar jadwal tidak bisa dibaca (tombol Hitung ulang juga mengisinya)
    var hitungBaru = selisihHari_(props.getProperty('LAST_RECALC')) !== null && selisihHari_(props.getProperty('LAST_RECALC')) <= 1;
    jobs.forEach(function (j) {
      var last = props.getProperty('JOB_TERAKHIR:' + j) || '', umur = last ? selisihHari_(last) : null;
      if (last && umur !== null && umur <= JOB_INTERVAL_HARI_[j]) return;
      if (!last && (tr ? tr.indexOf(j) >= 0 : hitungBaru)) return;
      telat.push(NAMA_JOB_[j] + (last ? ': terakhir berjalan ' + last.slice(0, 16) : tr ? ': belum terpasang' : ': belum pernah tercatat berjalan'));
    });
    var dobel = tr ? jobs.filter(function (j) { return tr.filter(function (x) { return x === j; }).length > 1; }) : [];
    if (!telat.length && !dobel.length) return { pesan: 'Hitung ulang malam, pengingat pagi, cadangan harian, dan ringkasan mingguan berjalan.' };
    return { status: 'peringatan', jumlah: telat.length + dobel.length, contoh: telat.concat(dobel.map(function (j) { return NAMA_JOB_[j] + ': terpasang lebih dari sekali'; })),
      pesan: telat.length ? 'Sebagian jadwal otomatis tidak berjalan, jadi prediksi, pengingat tenggat, pemeriksaan harian, atau cadangan tidak diperbarui otomatis.' : 'Ada jadwal yang terpasang dua kali (email dan notifikasi bisa terkirim ganda).',
      saran: 'Tekan "Pasang ulang jadwal otomatis" (admin) atau jalankan menu Career Deck › 4 di spreadsheet dari akun pemilik aplikasi (akun yang membuat deployment), agar jadwal tercatat di sini dan tidak terpasang ganda.', perbaikan: 'pasang_jadwal' };
  });
  cek('hitung_terakhir', K[0], 'Prediksi dihitung ulang secara berkala', function () {
    var lr = props.getProperty('LAST_RECALC') || '', u = selisihHari_(lr);
    if (!lr) return { status: 'peringatan', jumlah: 1, pesan: 'Prediksi belum pernah dihitung ulang dari aplikasi.', saran: 'Tekan "Hitung ulang semua prediksi".', perbaikan: 'hitung_ulang' };
    if (u > 3) return { status: 'peringatan', jumlah: 1, pesan: 'Prediksi terakhir dihitung ' + lr.slice(0, 16) + ' (' + u + ' hari lalu): data baru belum masuk ke ringkasan semua siswa.', saran: 'Tekan "Hitung ulang semua prediksi", lalu pastikan jadwal otomatis berjalan.', perbaikan: 'hitung_ulang' };
    return { pesan: 'Terakhir dihitung ' + lr.slice(0, 16) + '.' };
  });
  cek('cadangan', K[0], 'Cadangan database terbaru', function () {
    var lb = props.getProperty('LAST_BACKUP') || '', u = selisihHari_(lb);
    if (!lb || u > 3) return { status: 'peringatan', jumlah: 1, pesan: lb ? 'Cadangan terakhir dibuat ' + lb.slice(0, 16) + ' (' + u + ' hari lalu).' : 'Belum ada cadangan database yang tercatat.', saran: 'Tekan "Buat cadangan database sekarang" (admin). Cadangan harian dibuat otomatis bila jadwal terpasang.', perbaikan: 'cadangan' };
    return { pesan: 'Cadangan terakhir ' + lb.slice(0, 16) + '.' };
  });
  cek('pembaruan_data', K[0], 'Pembaruan data dari sekolah sudah diterapkan', function () {
    if (typeof dataPembaruan_ !== 'function') return { pesan: 'Tidak ada file pembaruan data yang menunggu.' };
    var pd = dataPembaruan_(), kapan = props.getProperty('PEMBARUAN:' + pd.id) || '';
    if (kapan) return { pesan: 'Pembaruan ' + pd.id + ' sudah diterapkan ' + kapan.slice(0, 16) + '.' };
    return { status: 'peringatan', jumlah: 1, pesan: 'File PembaruanData.gs (' + pd.id + ') sudah ada di proyek tetapi datanya belum diterapkan.', saran: 'Buka spreadsheet database › menu Career Deck › 5. Terapkan pembaruan data.' };
  });
  cek('kunci_password', K[0], 'Kunci pengaman password tersedia', function () {
    var biasa = U.filter(function (u) { return str_(u.password_hash) && !passwordAwal_(u); }).length;
    if (!props.getProperty('PEPPER') && biasa) return { status: 'masalah', jumlah: biasa, pesan: 'Kunci pengaman password (PEPPER di Script Properties) tidak ada, padahal ' + biasa + ' akun memakai password yang dibuat dengan kunci itu: akun-akun tersebut tidak bisa masuk.', saran: 'Kembalikan nilai PEPPER dari salinan Script Properties lama. Bila tidak ada, reset password akun-akun itu (admin lewat menu 2 di spreadsheet).' };
    return { pesan: 'Tersedia.' };
  });

  // ---------------------------------------------------------------- akun & akses masuk
  var grup = grupAkun_();
  cek('akun_id_ganda', K[1], 'Setiap akun punya ID sendiri', function () {
    if (!grup.ganda.length) {
      var rp = null;
      try { rp = JSON.parse(props.getProperty('AKUN_DIRAPIKAN') || 'null'); } catch (e) { rp = null; }
      if (rp && rp.waktu && (selisihHari_(rp.waktu) || 0) <= 14 && (rp.baris || []).length) return { status: 'info', jumlah: rp.baris.length, contoh: sembunyikan ? [] : rp.baris,
        pesan: U.length + ' akun, semua ID unik. ID akun ganda terakhir dirapikan otomatis ' + String(rp.waktu).slice(0, 16) + '; pemilik akun yang ID-nya diganti cukup masuk lagi.',
        saran: 'Tidak perlu tindakan. Bila ada password yang sempat direset ke akun yang salah sebelum perapian, reset ulang akun yang dimaksud dari Admin › Pengguna.' };
      return { pesan: U.length + ' akun, semua ID unik.' };
    }
    return { status: 'masalah', jumlah: grup.ganda.length, contoh: grup.ganda.map(function (id) { return id + ': ' + grup.per[id].map(namaU).join(', '); }),
      pesan: 'Beberapa akun memakai ID yang sama, sehingga login, sesi, dan reset password bisa mengenai akun lain.',
      saran: 'Tekan "Rapikan ID akun ganda". Akun yang tercatat paling awal mempertahankan ID-nya; akun lain diberi ID baru dan pemiliknya cukup masuk lagi.', perbaikan: 'rapikan_akun' };
  });
  cek('akun_username_ganda', K[1], 'NISN/email tidak dipakai dua akun aktif', function () {
    var per = {}, aktifGanda = [], lain = [];
    U.forEach(function (u) { if (u.status === 'verifikasi') return; var k = unameKunci_(u.username); if (k) (per[k] = per[k] || []).push(u); });
    Object.keys(per).forEach(function (k) {
      if (per[k].length < 2) return;
      var teks = (per[k].some(stafRahasia) ? '(akun staf)' : k) + ' — ' + per[k].map(function (u) { return (NAMA_PERAN_[u.role] || u.role) + ' ' + (u.status || 'aktif') + ' (baris ' + u._row + ')'; }).join(', ');
      (per[k].filter(function (u) { return u.status !== 'nonaktif'; }).length > 1 ? aktifGanda : lain).push(teks);
    });
    if (!aktifGanda.length && !lain.length) return { pesan: 'Setiap NISN/email dipakai satu akun.' };
    return { status: aktifGanda.length ? 'peringatan' : 'info', jumlah: aktifGanda.length + lain.length, contoh: aktifGanda.concat(lain),
      pesan: aktifGanda.length ? 'NISN/email berikut dipakai lebih dari satu akun aktif. Masuk tetap bisa (akun yang password-nya cocok), tetapi reset password lewat NISN ditolak sampai tinggal satu akun aktif.' : 'Ada NISN/email dengan baris akun nonaktif tambahan (tidak mengganggu).',
      saran: 'Di Admin › Pengguna, nonaktifkan akun yang tidak dipakai (atau hapus barisnya di sheet USERS).' };
  });
  cek('akun_isian', K[1], 'Peran & status akun dikenali', function () {
    var salah = U.filter(function (u) { return PERAN_DIKENAL_.indexOf(u.role) < 0 || (u.status !== '' && STATUS_AKUN_DIKENAL_.indexOf(u.status) < 0); });
    if (!salah.length) return { pesan: 'Semua peran dan status akun dikenali.' };
    return { status: 'masalah', jumlah: salah.length, contoh: salah.map(function (u) { return 'Baris ' + u._row + ' · ' + namaU(u) + ': peran "' + u.role + '", status "' + u.status + '"'; }),
      pesan: 'Akun dengan peran atau status yang tidak dikenali tidak bisa masuk atau tidak punya menu.', saran: 'Perbaiki isian di sheet USERS. Peran: siswa, ortu, wali, bk, pimsek, admin. Status: aktif atau nonaktif.' };
  });
  cek('akun_password', K[1], 'Akun aktif punya password tersimpan', function () {
    var tanpa = U.filter(function (u) { return akunBisaMasuk_(u) && (!str_(u.password_hash) || !str_(u.salt)); });
    if (!tanpa.length) return { pesan: 'Semua akun aktif bisa masuk dengan password-nya.' };
    return { status: 'masalah', jumlah: tanpa.length, contoh: tanpa.map(labelU),
      pesan: 'Akun ini tidak bisa masuk karena kolom password_hash/salt kosong (biasanya baris yang diketik manual).', saran: 'Reset password akun tersebut di Admin › Pengguna (akun admin: menu 2 di spreadsheet).' };
  });
  cek('admin_aktif', K[1], 'Ada admin dan guru BK aktif', function () {
    var a = U.filter(function (u) { return u.role === 'admin' && akunBisaMasuk_(u); }).length, bk = U.filter(function (u) { return u.role === 'bk' && akunBisaMasuk_(u); }).length;
    if (!a) return { status: 'masalah', jumlah: 1, pesan: 'Tidak ada akun admin aktif: pengguna, pengaturan, dan pendaftaran guru tidak bisa dikelola.', saran: 'Buat akun admin lewat menu Career Deck › 2. Buat / reset akun admin di spreadsheet.' };
    return { status: bk ? 'ok' : 'info', pesan: a + ' admin aktif, ' + bk + ' guru BK aktif.' + (bk ? '' : ' Tanpa guru BK, konseling dan verifikasi dikerjakan wali kelas/admin.') };
  });
  cek('siswa_akun_data', K[1], 'Akun siswa tertaut ke data siswa', function () {
    var putus = U.filter(function (u) { return u.role === 'siswa' && u.status !== 'nonaktif' && u.status !== 'verifikasi' && !sIdx[padNisn_(u.ref_id)]; });
    if (!putus.length) return { pesan: 'Setiap akun siswa menunjuk NISN yang ada di sheet SISWA.' };
    return { status: 'masalah', jumlah: putus.length, contoh: putus.map(function (u) { return namaU(u) + ': ref_id "' + (u.ref_id || 'kosong') + '" tidak ada di SISWA'; }),
      pesan: 'Siswa ini bisa masuk tetapi halamannya kosong atau galat, karena NISN akunnya tidak ada di data siswa.', saran: 'Isi kolom ref_id akun tersebut di sheet USERS dengan NISN 10 digit yang ada di sheet SISWA, atau nonaktifkan akun bila siswanya sudah tidak ada.' };
  });
  cek('siswa_tautan', K[1], 'Data siswa menunjuk akun yang benar (SISWA.user_id)', function () {
    var akunPer = {}, salahTunjuk = [], basi = [], kosong = [];
    U.forEach(function (u) { if (u.role === 'siswa' && u.status !== 'nonaktif' && u.status !== 'verifikasi') { var n = padNisn_(u.ref_id); if (n) (akunPer[n] = akunPer[n] || []).push(u); } });
    SW.forEach(function (s) {
      if (!s.nisn) return;
      var id = str_(s.user_id), akun = akunPer[s.nisn] || [];
      if (!id) { if (akun.length) kosong.push(namaS(s) + ': belum ditautkan ke akunnya (' + akun[0].username + ')'); return; }
      var g = grup.per[id] || [];
      if (!g.length) { basi.push(namaS(s) + ': menunjuk akun ' + id + ' yang tidak ada'); return; }
      var benar = g.length === 1 && g[0].role === 'siswa' && padNisn_(g[0].ref_id) === s.nisn;
      if (!benar) salahTunjuk.push(namaS(s) + ': menunjuk akun ' + g.map(namaU).join(' / ') + ' — ' + (NAMA_PERAN_[g[0].role] || g[0].role));
      else if (g[0].status === 'nonaktif' && akun.length) kosong.push(namaS(s) + ': menunjuk akun nonaktif, padahal ada akun aktif ' + akun[0].username);
    });
    var n = salahTunjuk.length + basi.length + kosong.length;
    if (!n) return { pesan: 'Semua tautan data siswa ke akunnya benar.' };
    return { status: salahTunjuk.length ? 'masalah' : 'peringatan', jumlah: n, contoh: salahTunjuk.concat(basi, kosong),
      pesan: (salahTunjuk.length ? 'Ada data siswa yang tertaut ke akun orang lain: unggahan akun itu bisa dianggap milik siswa ini, dan siswa tidak bisa mengubah unggahannya sendiri. ' : '') +
        (basi.length || kosong.length ? 'Ada tautan akun yang kosong atau basi: status akun di daftar siswa dan kepemilikan unggahan bisa keliru.' : ''),
      saran: 'Tekan "Tautkan ulang akun siswa": setiap data siswa dihubungkan ke akun siswa ber-NISN sama (atau dikosongkan bila belum punya akun).', perbaikan: 'tautkan_akun' };
  });
  var punyaAkun = {};
  U.forEach(function (u) { if (u.role === 'siswa' && u.status !== 'verifikasi') punyaAkun[padNisn_(u.ref_id)] = 1; });
  var belumDaftar = SW.filter(function (s) { return siswaAktif_(s) && s.nisn && !punyaAkun[s.nisn]; });
  cek('siswa_belum_daftar', K[1], 'Siswa aktif yang belum membuat akun', function () {
    var aktif = SW.filter(function (s) { return siswaAktif_(s) && s.nisn; }).length;
    if (!belumDaftar.length) return { pesan: 'Semua ' + aktif + ' siswa aktif sudah punya akun.' };
    return { status: 'info', jumlah: belumDaftar.length, contoh: teksPer_(hitungPer_(belumDaftar, function (s) { return s.rombel; })).map(function (x) { return x + ' siswa'; }),
      pesan: belumDaftar.length + ' dari ' + aktif + ' siswa aktif belum membuat akun. Siswa mendaftar sendiri di halaman Daftar dengan NISN dan tanggal lahir.',
      saran: 'Bagikan alamat aplikasi ke kelas tersebut. Wali kelas bisa memantau di Statistik (kolom Akun per kelas).' };
  });
  cek('siswa_tgl_lahir', K[1], 'Siswa yang belum punya akun bisa mendaftar sendiri', function () {
    var tidakBisa = belumDaftar.filter(function (s) { return !isoDate_(s.tgl_lahir); });
    if (!tidakBisa.length) return { pesan: belumDaftar.length ? 'Tanggal lahir semua siswa yang belum mendaftar sudah valid.' : 'Tidak ada siswa aktif yang belum mendaftar.' };
    return { status: 'peringatan', jumlah: tidakBisa.length, contoh: tidakBisa.map(function (s) { return namaS(s) + ' (NISN ' + s.nisn + '): tanggal lahir "' + (str_(s.tgl_lahir) || 'kosong') + '"'; }),
      pesan: 'Siswa ini tidak bisa mendaftar sendiri karena tanggal lahirnya di data sekolah kosong atau tidak berformat TTTT-BB-HH, sehingga pencocokan NISN + tanggal lahir selalu gagal.',
      saran: 'Isi tanggal lahir (contoh 2008-05-17) lewat Siswa › buka siswa › Profil › Ubah data sekolah, atau langsung di sheet SISWA kolom tgl_lahir, lalu tekan Tarik data.' };
  });
  cek('akun_menunggu', K[1], 'Pendaftaran yang menunggu persetujuan', function () {
    var sw = U.filter(function (u) { return u.role === 'siswa' && u.status === 'menunggu'; }), st = U.filter(function (u) { return ROLES_STAF_.indexOf(u.role) >= 0 && u.status === 'menunggu'; });
    if (!sw.length && !st.length) return { pesan: 'Tidak ada pendaftaran yang menunggu.' };
    return { status: 'info', jumlah: sw.length + st.length, contoh: st.map(function (u) { return 'Guru: ' + namaU(u) + ' sejak ' + String(u.created_at).slice(0, 10); }).concat(sw.map(function (u) { return 'Siswa: ' + namaU(u) + ' sejak ' + String(u.created_at).slice(0, 10); })),
      pesan: [st.length ? st.length + ' pendaftaran guru menunggu persetujuan admin.' : '', sw.length ? sw.length + ' akun siswa menunggu diaktifkan.' : '', 'Mereka belum bisa masuk sampai disetujui.'].filter(Boolean).join(' '),
      saran: 'Guru: menu Verifikasi › Akun guru (admin). Siswa: Admin › Pengguna › Aktifkan (wali kelas untuk kelasnya).' };
  });
  cek('akun_terkunci', K[1], 'Akun terkunci sementara', function () {
    var kini = now_(), t = U.filter(function (u) { return u.status === 'terkunci' && str_(u.terkunci_sampai) > kini; });
    if (!t.length) return { pesan: 'Tidak ada akun yang sedang terkunci.' };
    return { status: 'info', jumlah: t.length, contoh: t.map(function (u) { return namaU(u) + ' sampai ' + String(u.terkunci_sampai).slice(11, 16); }),
      pesan: 'Akun terkunci sementara karena salah password berulang; terbuka otomatis setelah waktunya lewat.', saran: 'Bila pemiliknya lupa password, reset dari Admin › Pengguna (kunci ikut dibuka).' };
  });
  cek('reset_menunggu', K[1], 'Permintaan reset password diproses', function () {
    var m = (barisAman_('PERMINTAAN_RESET') || []).filter(function (r) { return r.status === 'menunggu'; });
    if (!m.length) return { pesan: 'Tidak ada permintaan reset password yang menunggu.' };
    var lama = m.filter(function (r) { return (selisihHari_(r.created_at) || 0) >= 2; });
    return { status: lama.length ? 'peringatan' : 'info', jumlah: m.length, contoh: m.map(function (r) { return namaRapi_(r.nama) + ' (' + r.username + ', ' + (NAMA_PERAN_[r.role] || r.role) + ') sejak ' + String(r.created_at).slice(0, 16); }),
      pesan: m.length + ' permintaan reset password menunggu' + (lama.length ? '; ' + lama.length + ' di antaranya lebih dari 2 hari. Pemiliknya belum bisa masuk.' : '.'),
      saran: 'Proses di menu Verifikasi › Reset password (wali kelas untuk siswa kelasnya; guru BK dan admin untuk semua).' };
  });
  cek('akun_wajib_ganti', K[1], 'Akun yang harus mengganti password', function () {
    var w = U.filter(function (u) { return akunBisaMasuk_(u) && str_(u.wajib_ganti) === 'ya'; });
    if (!w.length) return { pesan: 'Tidak ada.' };
    return { status: 'info', jumlah: w.length, contoh: w.map(labelU),
      pesan: w.length + ' akun memakai password sementara (hasil reset atau password awal). Setelah masuk, pemiliknya langsung diminta membuat password baru sebelum memakai menu lain.', saran: 'Tidak perlu tindakan; pastikan password sementara sudah diberikan ke pemiliknya.' };
  });
  cek('wali_kelas', K[1], 'Wali kelas punya kelas binaan berisi siswa', function () {
    var rombelAktif = {}, dipegang = {}, tanpaKelas = [], kelasKosong = [];
    SW.forEach(function (s) { if (siswaAktif_(s) && s.rombel) rombelAktif[s.rombel] = (rombelAktif[s.rombel] || 0) + 1; });
    U.filter(function (u) { return u.role === 'wali' && akunBisaMasuk_(u); }).forEach(function (u) {
      var kb = kelasBinaan_(u);
      if (!kb.length) { tanpaKelas.push(namaU(u) + ': belum punya kelas binaan'); return; }
      kb.forEach(function (k) { if (rombelAktif[k]) dipegang[k] = 1; else kelasKosong.push(namaU(u) + ': kelas "' + k + '" tidak berisi siswa aktif'); });
    });
    var tanpaWali = Object.keys(rombelAktif).filter(function (k) { return !dipegang[k]; }).sort();
    if (!tanpaKelas.length && !kelasKosong.length && !tanpaWali.length) return { pesan: 'Setiap kelas aktif punya wali kelas di aplikasi.' };
    return { status: tanpaKelas.length ? 'masalah' : kelasKosong.length ? 'peringatan' : 'info', jumlah: tanpaKelas.length + kelasKosong.length + tanpaWali.length,
      contoh: tanpaKelas.concat(kelasKosong, tanpaWali.length ? ['Kelas tanpa wali kelas di aplikasi: ' + tanpaWali.join(', ')] : []),
      pesan: [tanpaKelas.length ? 'Wali kelas tanpa kelas binaan tidak melihat siswa mana pun.' : '', kelasKosong.length ? 'Ada kelas binaan yang tidak berisi siswa aktif (salah ketik atau belum disesuaikan setelah kenaikan kelas).' : '',
        tanpaWali.length ? tanpaWali.length + ' kelas aktif belum punya akun wali kelas di aplikasi; verifikasi TO/prestasi siswanya dikerjakan guru BK/admin.' : ''].filter(Boolean).join(' '),
      saran: 'Atur kelas binaan di Admin › Pengguna › Ubah (admin). Wali kelas yang mendaftar sendiri memilih kelasnya saat mendaftar; admin bisa menyesuaikannya saat menyetujui.' };
  });
  cek('ortu', K[1], 'Akun orang tua tertaut ke anak', function () {
    var PL = (barisAman_('PARENT_LINK') || []).filter(function (r) { return r.status === 'aktif'; }), adaAnak = {};
    PL.forEach(function (r) { adaAnak[r.parent_user_id] = 1; });
    var tanpa = U.filter(function (u) { return u.role === 'ortu' && akunBisaMasuk_(u) && !adaAnak[u.user_id]; });
    var salah = PL.filter(function (r) { return !sIdx[r.nisn] || !(grup.per[r.parent_user_id] || []).length; });
    if (!tanpa.length && !salah.length) return { pesan: PL.length + ' tautan orang tua–anak aktif, semuanya benar.' };
    return { status: salah.length ? 'peringatan' : 'info', jumlah: tanpa.length + salah.length,
      contoh: salah.map(function (r) { return 'Tautan NISN ' + r.nisn + ' → akun ' + r.parent_user_id + ': ' + (!sIdx[r.nisn] ? 'NISN tidak ada di SISWA' : 'akun orang tua tidak ada'); }).concat(tanpa.map(function (u) { return namaU(u) + ': belum tertaut ke anak'; })),
      pesan: (salah.length ? 'Ada tautan orang tua–anak yang menunjuk data yang sudah tidak ada. ' : '') + (tanpa.length ? tanpa.length + ' akun orang tua belum tertaut ke anak (mereka melihat formulir "Tambah anak").' : ''),
      saran: 'Orang tua memasukkan kode undangan baru (dibuat siswa di Profil atau wali kelas/BK di halaman siswa). Tautan yang salah bisa dihapus di sheet PARENT_LINK.' };
  });

  // ---------------------------------------------------------------- data siswa
  cek('nisn_ganda', K[2], 'NISN unik di data siswa', function () {
    var per = {};
    SW.forEach(function (s) { if (s.nisn) (per[s.nisn] = per[s.nisn] || []).push(s); });
    var g = Object.keys(per).filter(function (k) { return per[k].length > 1; });
    if (!g.length) return { pesan: SW.length + ' baris siswa, tidak ada NISN dobel.' };
    return { status: 'masalah', jumlah: g.length, contoh: g.map(function (k) { return 'NISN ' + k + ': ' + per[k].map(function (s) { return namaS(s) + ' (baris ' + s._row + ')'; }).join('; '); }),
      pesan: 'NISN yang tercatat lebih dari sekali membuat siswa terhitung dua kali dan datanya bisa tertukar.', saran: 'Hapus baris dobel di sheet SISWA (sisakan baris yang datanya paling lengkap), lalu tekan Tarik data.' };
  });
  cek('nisn_format', K[2], 'NISN berisi 10 digit', function () {
    var salah = SW.filter(function (s) { return !/^\d{10}$/.test(str_(s.nisn)); });
    if (!salah.length) return { pesan: 'Semua NISN 10 digit.' };
    return { status: 'peringatan', jumlah: salah.length, contoh: salah.map(function (s) { return 'Baris ' + s._row + ' · ' + namaS(s) + ': NISN "' + (str_(s.nisn) || 'kosong') + '"'; }),
      pesan: 'Siswa tanpa NISN 10 digit tidak bisa mendaftar dan datanya tidak tampil dengan benar.', saran: 'Perbaiki NISN di sheet SISWA (10 digit; nol di depan boleh), lalu tekan Tarik data.' };
  });
  cek('siswa_status', K[2], 'Status siswa dikenali', function () {
    var salah = SW.filter(function (s) { return s.status && STATUS_SISWA_.indexOf(s.status) < 0; });
    if (!salah.length) return { pesan: 'Semua status siswa dikenali (aktif, lulus, pindah, keluar).' };
    return { status: 'masalah', jumlah: salah.length, contoh: salah.map(function (s) { return namaS(s) + ': status "' + s.status + '"'; }),
      pesan: 'Siswa dengan status yang tidak dikenali tidak dihitung sebagai siswa aktif maupun alumni, jadi tidak tampil di daftar dan tidak bisa mendaftar.', saran: 'Isi status dengan aktif, lulus, pindah, atau keluar (Ubah data siswa atau sheet SISWA).' };
  });
  cek('siswa_kolom', K[2], 'Nama, kelas, dan angkatan siswa aktif terisi', function () {
    var kurang = [], beda = [];
    SW.forEach(function (s) {
      if (!siswaAktif_(s) || !s.nisn) return;
      var kosong = ['nama', 'rombel', 'angkatan'].filter(function (k) { return !str_(s[k]); });
      if (kosong.length) kurang.push(namaS(s) + ' (NISN ' + s.nisn + '): ' + kosong.join(', ') + ' kosong');
      var m = String(s.rombel || '').match(/^(XII|XI|X)(?=$|[\s\-._\/])/);
      if (m && s.kelas && m[1] !== s.kelas) beda.push(namaS(s) + ': kelas "' + s.kelas + '" tidak cocok dengan rombel "' + s.rombel + '"');
    });
    if (!kurang.length && !beda.length) return { pesan: 'Lengkap.' };
    return { status: 'peringatan', jumlah: kurang.length + beda.length, contoh: kurang.concat(beda),
      pesan: 'Data kelas/angkatan yang kosong atau tidak cocok membuat siswa tidak muncul di kelas yang benar (daftar wali kelas, statistik, menu Hasil seleksi kelas XII).',
      saran: 'Perbaiki lewat Siswa › Profil › Ubah data sekolah (kolom kelas ikut menyesuaikan rombel), atau di sheet SISWA.' };
  });
  cek('ringkasan', K[2], 'Ringkasan prediksi tersedia untuk semua siswa aktif', function () {
    var ada = {};
    (barisAman_('RINGKASAN_SISWA') || []).forEach(function (r) { ada[r.nisn] = 1; });
    var belum = SW.filter(function (s) { return siswaAktif_(s) && s.nisn && !ada[s.nisn]; });
    if (!belum.length) return { pesan: 'Tersedia.' };
    return { status: 'peringatan', jumlah: belum.length, contoh: belum.map(namaS),
      pesan: belum.length + ' siswa aktif belum punya ringkasan prediksi, sehingga baris mereka kosong di daftar siswa dan statistik.', saran: 'Tekan "Hitung ulang semua prediksi".', perbaikan: 'hitung_ulang' };
  });
  cek('hitung_gagal', K[2], 'Prediksi berhasil dihitung untuk semua siswa', function () {
    var hg = null;
    try { hg = JSON.parse(props.getProperty('HITUNG_GAGAL') || 'null'); } catch (e) { hg = null; }
    if (!hg || !hg.jumlah) return { pesan: hg ? 'Hitung ulang terakhir (' + String(hg.waktu).slice(0, 16) + ') berhasil untuk semua siswa.' : 'Belum ada catatan kegagalan.' };
    return { status: 'masalah', jumlah: hg.jumlah, contoh: (hg.daftar || []).map(function (x) { return x.rombel + ' · ' + namaRapi_(x.nama) + ' (NISN ' + x.nisn + '): ' + x.pesan; }),
      pesan: 'Saat hitung ulang ' + String(hg.waktu).slice(0, 16) + ', prediksi ' + hg.jumlah + ' siswa gagal dihitung, sehingga beranda dan daftar siswa memakai angka lama atau kosong.',
      saran: 'Biasanya karena isian tidak wajar di rapor, hasil TO, atau target siswa tersebut (huruf di kolom angka, semester kosong). Perbaiki datanya, lalu tekan "Hitung ulang semua prediksi".', perbaikan: 'hitung_ulang' };
  });
  cek('persetujuan', K[2], 'Persetujuan orang tua', function () {
    if (String(setting_('wajib_persetujuan_ortu', 'tidak')).toLowerCase() !== 'ya') return { pesan: 'Persetujuan orang tua tidak diwajibkan (pengaturan wajib_persetujuan_ortu).' };
    var belum = SW.filter(function (s) { return siswaAktif_(s) && s.nisn && perluPersetujuan_(s); });
    if (!belum.length) return { pesan: 'Semua siswa aktif sudah mendapat persetujuan orang tua.' };
    return { status: 'info', jumlah: belum.length, contoh: teksPer_(hitungPer_(belum, function (s) { return s.rombel; })).map(function (x) { return x + ' siswa'; }),
      pesan: belum.length + ' siswa aktif belum mendapat persetujuan orang tua. Menetapkan target, mencatat TO/prestasi, dan konseling terkunci untuk mereka sampai disetujui (halaman lain tetap terbuka).',
      saran: 'Orang tua menyetujui lewat akun orang tua (kode undangan dibuat di Profil siswa), atau wali kelas mencatat persetujuan di Profil siswa.' };
  });

  // ---------------------------------------------------------------- catatan siswa
  cek('id_catatan', K[3], 'ID catatan unik (TO, prestasi, target, konseling, alumni, kalender)', function () {
    var contoh = [], total = 0;
    [['KALENDER_SELEKSI', 'event_id'], ['PENGUMUMAN', 'pengumuman_id'], ['PRESTASI', 'prestasi_id'], ['ALUMNI', 'alumni_id'], ['KONSELING', 'konseling_id'], ['TARGET', 'target_id'], ['MENTORING', 'mentoring_id']].forEach(function (x) {
      var rs = barisAman_(x[0]), seen = {}, n = 0;
      if (!rs) return;
      rs.forEach(function (r) { var k = str_(r[x[1]]); if (!k || seen[k]) n++; seen[k] = 1; });
      if (n) { total += n; contoh.push(x[0] + ': ' + n + ' baris ber-ID kosong/ganda'); }
    });
    var to = barisAman_('HASIL_TO');
    if (to) {
      var g = {}, n = 0;
      to.forEach(function (r) {
        var id = str_(r.to_id), sub = str_(r.subtes).toUpperCase();
        if (!id) { n++; return; }
        var x = g[id] = g[id] || { nisn: r.nisn, sub: {} };
        if (x.nisn !== r.nisn || x.sub[sub]) n++;
        x.sub[sub] = 1;
      });
      if (n) { total += n; contoh.push('HASIL_TO: ' + n + ' baris ber-ID kosong/ganda'); }
    }
    if (!total) return { pesan: 'Semua ID catatan unik.' };
    return { status: 'peringatan', jumlah: total, contoh: contoh,
      pesan: 'Catatan yang ID-nya kosong atau dipakai dua kali (biasanya baris disalin manual di sheet) tidak bisa diubah atau dihapus dari aplikasi.',
      saran: 'Tekan "Beri ID baru pada catatan ber-ID ganda/kosong" (sama dengan tombol Tarik data). Isi catatan tidak berubah; hanya ID-nya yang diganti.', perbaikan: 'rapikan_id' };
  });
  cek('catatan_yatim', K[3], 'Catatan siswa tertaut ke NISN yang ada', function () {
    var penting = { HASIL_TO: 1, PRESTASI: 1, TARGET: 1, RINGKASAN_RAPOR: 1 }, contoh = [], total = 0, adaPenting = false;
    ['HASIL_TO', 'PRESTASI', 'TARGET', 'RINGKASAN_RAPOR', 'PROFIL_KARIER', 'PSIKOMETRI', 'KESIAPAN_NONAKADEMIK', 'TARGET_TES', 'IELTS_SIM', 'CHECKLIST_SISWA', 'BEASISWA_SISWA', 'MENTORING', 'KONSELING', 'ALUMNI', 'REKOMENDASI_BK', 'NILAI_MAPEL'].forEach(function (n) {
      var rs = barisAman_(n);
      if (!rs) return;
      var yatim = rs.filter(function (r) { return !sIdx[r.nisn]; });
      if (!yatim.length) return;
      var nisn = {};
      yatim.forEach(function (r) { nisn[str_(r.nisn) || 'kosong'] = 1; });
      total += yatim.length;
      if (penting[n]) adaPenting = true;
      contoh.push(n + ': ' + yatim.length + ' baris (NISN ' + Object.keys(nisn).slice(0, 4).join(', ') + (Object.keys(nisn).length > 4 ? ', …' : '') + ')');
    });
    if (!total) return { pesan: 'Semua catatan menunjuk siswa yang ada.' };
    return { status: adaPenting ? 'peringatan' : 'info', jumlah: total, contoh: contoh,
      pesan: 'Baris ini tidak tampil di halaman siswa mana pun karena NISN-nya tidak ada di sheet SISWA.',
      saran: 'Biasanya NISN salah ketik (kurang/lebih digit) atau siswanya sudah dihapus dari sheet SISWA. Perbaiki NISN di baris tersebut, atau hapus baris yang memang tidak dipakai.' };
  });
  var T = barisAman_('TARGET') || [], Taktif = T.filter(function (t) { return t.status === 'aktif' || t.status === 'draf'; });
  cek('target_prodi', K[3], 'Target siswa menunjuk prodi yang ada', function () {
    var m = master_(), hilang = Taktif.filter(function (t) { return !m.prodi[t.prodi_id]; });
    if (!hilang.length) return { pesan: Taktif.length + ' target aktif/draf, semua prodinya ada.' };
    return { status: 'masalah', jumlah: hilang.length, contoh: hilang.map(function (t) { var s = sIdx[t.nisn]; return (s ? namaS(s) : 'NISN ' + t.nisn) + ': target ' + t.prioritas + ' prodi_id "' + t.prodi_id + '"'; }),
      pesan: 'Kartu target ini menampilkan "prodi tidak ditemukan" karena prodinya tidak ada lagi di MASTER_PRODI (terhapus atau ID-nya berubah).',
      saran: 'Kembalikan prodi itu di sheet MASTER_PRODI, atau hapus target tersebut (tombol Hapus di kartu target siswa) lalu pilih prodi lain.' };
  });
  cek('target_slot', K[3], 'Satu target per prioritas', function () {
    var per = {};
    Taktif.forEach(function (t) { var k = t.nisn + '|' + t.prioritas; (per[k] = per[k] || []).push(t); });
    var dobel = Object.keys(per).filter(function (k) { return per[k].length > 1; });
    if (!dobel.length) return { pesan: 'Tidak ada prioritas yang terisi dua target.' };
    return { status: 'peringatan', jumlah: dobel.length, contoh: dobel.map(function (k) { var t = per[k][0], s = sIdx[t.nisn]; return (s ? namaS(s) : 'NISN ' + t.nisn) + ': ' + per[k].length + ' target di prioritas ' + t.prioritas + ' (' + per[k].map(function (x) { return x.target_id; }).join(', ') + ')'; }),
      pesan: 'Beranda hanya menampilkan satu target per prioritas; target lain di prioritas yang sama tersembunyi.',
      saran: 'Hapus salah satunya di menu Target siswa, atau ubah status target yang tidak dipakai menjadi nonaktif di sheet TARGET.' };
  });
  cek('antrean', K[3], 'Verifikasi & konseling yang menunggu', function () {
    var to = {}, toLama = 0, prs = 0, prsLama = 0, al = 0, kons = 0, konsLama = 0;
    (barisAman_('HASIL_TO') || []).forEach(function (r) { if (r.status_verif === 'menunggu' && !to[r.to_id]) { to[r.to_id] = 1; if ((selisihHari_(r.created_at) || 0) > 14) toLama++; } });
    (barisAman_('PRESTASI') || []).forEach(function (r) { if (r.status_verif === 'menunggu') { prs++; if ((selisihHari_(r.created_at) || 0) > 14) prsLama++; } });
    (barisAman_('ALUMNI') || []).forEach(function (r) { if (r.status_verif === 'menunggu') al++; });
    (barisAman_('KONSELING') || []).forEach(function (r) { if (r.status === 'diajukan') { kons++; if ((selisihHari_(r.created_at) || 0) > 7) konsLama++; } });
    var nTo = Object.keys(to).length, n = nTo + prs + al + kons;
    if (!n) return { pesan: 'Tidak ada yang menunggu.' };
    var lama = toLama + prsLama + konsLama;
    return { status: lama ? 'peringatan' : 'info', jumlah: n,
      contoh: [nTo ? nTo + ' hasil TO menunggu verifikasi' + (toLama ? ' (' + toLama + ' lebih dari 14 hari)' : '') : '', prs ? prs + ' prestasi menunggu verifikasi' + (prsLama ? ' (' + prsLama + ' lebih dari 14 hari)' : '') : '',
        al ? al + ' laporan hasil seleksi menunggu verifikasi' : '', kons ? kons + ' pengajuan konseling belum dijawab' + (konsLama ? ' (' + konsLama + ' lebih dari 7 hari)' : '') : ''].filter(Boolean),
      pesan: 'Data siswa yang belum diverifikasi belum dipakai dalam prediksi.' + (lama ? ' Sebagian sudah lama menunggu.' : ''),
      saran: 'Buka menu Verifikasi (wali kelas, guru BK, admin) dan menu Konseling (guru BK).' };
  });
  cek('rapor_draf', K[3], 'Draf impor rapor sudah difinalkan', function () {
    var d = (barisAman_('RINGKASAN_RAPOR') || []).filter(function (r) { return r.status === 'draft'; });
    if (!d.length) return { pesan: 'Tidak ada draf rapor.' };
    return { status: 'info', jumlah: d.length, contoh: teksPer_(hitungPer_(d, function (r) { var s = sIdx[r.nisn]; return (s ? s.rombel : 'NISN tidak dikenal') + ' semester ' + r.semester; })).map(function (x) { return x + ' baris'; }),
      pesan: d.length + ' baris rapor hasil impor masih draf dan belum dipakai dalam prediksi.', saran: 'Finalkan di menu Impor data › Rapor (wali kelas, guru BK, admin).' };
  });

  // ---------------------------------------------------------------- master & pengaturan
  cek('pengaturan_nilai', K[4], 'Bobot, ambang, dan isian pengaturan valid', function () {
    var st = master_().settings, salah = [];
    var n = function (k) { return +String(st[k] === undefined ? '' : st[k]).replace(',', '.'); };
    var jumlah = function (ks) { return ks.reduce(function (a, k) { return a + n(k); }, 0); };
    if (!(Math.abs(jumlah(['bobot_snbp_rapor', 'bobot_snbp_prestasi', 'bobot_snbp_tka']) - 1) <= 0.011)) salah.push('Jumlah bobot_snbp_rapor + bobot_snbp_prestasi + bobot_snbp_tka harus 1');
    if (!(Math.abs(jumlah(['bobot_ik_minat', 'bobot_ik_akademik', 'bobot_ik_kognitif']) - 1) <= 0.011)) salah.push('Jumlah bobot_ik_minat + bobot_ik_akademik + bobot_ik_kognitif harus 1');
    if (!(n('ambang_aman_snbp') > n('ambang_kompetitif_snbp') && n('ambang_kompetitif_snbp') > n('ambang_menantang_snbp'))) salah.push('Urutan ambang SNBP harus Aman > Kompetitif > Menantang');
    if (!(n('rasio_aman') > n('rasio_kompetitif') && n('rasio_kompetitif') > n('rasio_menantang'))) salah.push('Urutan rasio harus Aman > Kompetitif > Menantang');
    ['url_ptln', 'url_ruang_tumbuh'].forEach(function (k) { if (str_(st[k]) && !/^https:\/\//.test(str_(st[k]))) salah.push(k + ' harus diawali https://'); });
    if (str_(st.batas_target) && !isoDate_(st.batas_target)) salah.push('batas_target harus berformat TTTT-BB-HH (contoh 2026-10-31)');
    ['sesi_jam', 'max_login_gagal', 'kunci_menit'].forEach(function (k) { if (str_(st[k]) && !(n(k) > 0)) salah.push(k + ' harus angka lebih dari 0'); });
    if (!salah.length) return { pesan: 'Bobot dan ambang prediksi valid.' };
    return { status: 'masalah', jumlah: salah.length, contoh: salah, pesan: 'Pengaturan yang tidak valid membuat prediksi peluang keliru atau fitur tertentu tidak berjalan.', saran: 'Perbaiki di Admin › Pengaturan (admin), lalu tekan Hitung ulang semua prediksi.' };
  });
  cek('pengaturan_kunci', K[4], 'Pengaturan bawaan lengkap', function () {
    if (typeof SETTINGS_DEFAULT_ === 'undefined' || !SETTINGS_DEFAULT_.length) return { status: 'info', pesan: 'Daftar pengaturan bawaan ada di Setup.gs, yang belum terpasang atau masih versi lama.' };
    var ada = {};
    (barisAman_('SETTINGS') || []).forEach(function (r) { ada[str_(r.key)] = 1; });
    var kurang = SETTINGS_DEFAULT_.filter(function (x) { return !ada[x[0]]; }).map(function (x) { return x[0]; });
    if (!kurang.length) return { pesan: 'Semua ' + SETTINGS_DEFAULT_.length + ' pengaturan bawaan ada.' };
    return { status: 'peringatan', jumlah: kurang.length, contoh: kurang, pesan: 'Pengaturan ini belum ada di sheet SETTINGS, sehingga aplikasi memakai nilai cadangan di program.', saran: 'Tekan "Lengkapi sheet & kolom" (admin) atau jalankan menu 1. Setup: pengaturan yang belum ada ditambahkan dengan nilai bawaan.', perbaikan: 'lengkapi_struktur' };
  });
  cek('master_prodi', K[4], 'Data master kampus & prodi konsisten', function () {
    var PT = barisAman_('MASTER_PT') || [], PRODI = barisAman_('MASTER_PRODI') || [], ptAda = {}, ptDobel = [], prodiAda = {}, prodiDobel = [], tanpaPt = [], tanpaId = 0;
    PT.forEach(function (x) { var k = str_(x.pt_id); if (!k) { tanpaId++; return; } if (ptAda[k]) ptDobel.push(k); ptAda[k] = 1; });
    PRODI.forEach(function (x) { var k = str_(x.prodi_id); if (!k) { tanpaId++; return; } if (prodiAda[k]) prodiDobel.push(k); prodiAda[k] = 1; if (!ptAda[str_(x.pt_id)]) tanpaPt.push(k + ' (' + str_(x.nama_prodi) + '): pt_id "' + str_(x.pt_id) + '"'); });
    var n = ptDobel.length + prodiDobel.length + tanpaPt.length + tanpaId;
    if (!n) return { pesan: PT.length + ' kampus dan ' + PRODI.length + ' prodi, semua ID unik dan saling cocok.' };
    return { status: ptDobel.length || prodiDobel.length ? 'masalah' : 'peringatan', jumlah: n,
      contoh: ptDobel.map(function (k) { return 'pt_id dobel: ' + k; }).concat(prodiDobel.map(function (k) { return 'prodi_id dobel: ' + k; }), tanpaPt.map(function (x) { return 'Prodi tanpa kampus: ' + x; }), tanpaId ? [tanpaId + ' baris tanpa ID'] : []),
      pesan: 'ID kampus/prodi yang dobel atau prodi tanpa kampus membuat katalog dan target menampilkan data yang salah atau tidak bisa dipilih.',
      saran: 'Perbaiki di sheet MASTER_PT / MASTER_PRODI (ID harus unik; pt_id prodi harus ada di MASTER_PT), lalu tekan Tarik data.' };
  });
  cek('kalender', K[4], 'Tanggal kalender seleksi valid', function () {
    var salah = (barisAman_('KALENDER_SELEKSI') || []).filter(function (e) {
      return !isoDate_(e.tgl_mulai) || (str_(e.tgl_selesai) && !isoDate_(e.tgl_selesai)) || (isoDate_(e.tgl_selesai) && e.tgl_selesai < e.tgl_mulai);
    });
    if (!salah.length) return { pesan: 'Semua tanggal kalender valid.' };
    return { status: 'peringatan', jumlah: salah.length, contoh: salah.map(function (e) { return (e.event_id || 'tanpa ID') + ' · ' + str_(e.nama) + ': ' + (str_(e.tgl_mulai) || 'kosong') + ' s.d. ' + (str_(e.tgl_selesai) || 'kosong'); }),
      pesan: 'Jadwal dengan tanggal kosong/salah format tidak muncul di beranda dan pengingat tenggat.', saran: 'Perbaiki di Admin › Kalender seleksi (format tanggal TTTT-BB-HH).' };
  });

  // ---------------------------------------------------------------- galat tercatat
  var ringkasGalat = function (sumber) {
    var L = barisAman_('LOG_GALAT');
    if (!L) return { pesan: 'Belum ada galat yang tercatat.' };
    var batas = addDaysIso_(today_(), -7), kemarin = addDaysIso_(today_(), -1), grupG = {}, n = 0, baru = 0;
    L.forEach(function (r) {
      var tgl = String(r.waktu).slice(0, 10);
      if (r.sumber !== sumber || tgl < batas) return;
      n++;
      if (tgl >= kemarin) baru++;
      var k = r.aksi + '|' + String(r.pesan).slice(0, 120), g = grupG[k] = grupG[k] || { aksi: r.aksi, pesan: String(r.pesan), n: 0, terakhir: '', peran: {} };
      g.n++;
      if (String(r.waktu) > g.terakhir) g.terakhir = String(r.waktu);
      if (r.peran) g.peran[NAMA_PERAN_[r.peran] || r.peran] = 1;
    });
    if (!n) return { pesan: 'Tidak ada galat dalam 7 hari terakhir.' };
    var list = Object.keys(grupG).map(function (k) { return grupG[k]; }).sort(function (a, b) { return b.n - a.n || (a.terakhir < b.terakhir ? 1 : -1); });
    return { status: sumber === 'server' && baru ? 'masalah' : 'peringatan', jumlah: n,
      contoh: list.map(function (g) { return g.n + '× ' + (NAMA_AKSI_UJI_[g.aksi] || g.aksi || 'umum') + ' — ' + g.pesan.slice(0, 160) + ' (terakhir ' + g.terakhir.slice(0, 16) + (Object.keys(g.peran).length ? ', ' + Object.keys(g.peran).join('/') : '') + '). Kemungkinan: ' + analisaGalat_(g.pesan); }),
      pesan: n + ' galat ' + (sumber === 'server' ? 'program di server' : 'di perangkat pengguna') + ' dalam 7 hari terakhir' + (baru ? ', ' + baru + ' di antaranya sejak kemarin' : '') + '. Galat yang sama dicatat sekali per jam.',
      saran: 'Setiap baris menyebut kemungkinan penyebab dan langkahnya. Rincian lengkap (termasuk jejak program) ada di sheet LOG_GALAT.' };
  };
  cek('galat_server', K[5], 'Galat program di server (7 hari)', function () { return ringkasGalat('server'); });
  cek('galat_tampilan', K[5], 'Galat di perangkat pengguna (7 hari)', function () { return ringkasGalat('tampilan'); });

  // ---------------------------------------------------------------- uji akses akun
  var uji = null, galatUji = '';
  try { uji = ujiAksesAkun_({ lengkap: mode === 'lengkap', batasMs: mode === 'lengkap' ? (opsi.batasMs || 270000) : (opsi.batasMs || 40000), t0: t0 }); }
  catch (e) { galatUji = String(e && e.message || e); }
  cek('uji_publik', K[6], 'Halaman publik (gerbang, katalog prodi, daftar guru) terbuka', function () {
    if (!uji) throw new Error(galatUji || 'uji akses tidak berjalan');
    if (!uji.publik.length) return { pesan: 'Halaman gerbang, katalog prodi, dan formulir daftar guru terbuka.' };
    return { status: 'masalah', jumlah: uji.publik.length, contoh: uji.publik, pesan: 'Halaman ini dibuka sebelum masuk; bila gagal, pengguna tidak bisa mendaftar atau memilih prodi.', saran: 'Periksa "Versi file program" dan "Struktur database" di atas.' };
  });
  cek('uji_akses', K[6], mode === 'lengkap' ? 'Setiap akun aktif bisa membuka semua halamannya' : 'Contoh akun tiap peran bisa membuka halamannya', function () {
    if (!uji) throw new Error(galatUji || 'uji akses tidak berjalan');
    var rinci = PERAN_DIKENAL_.filter(function (r) { return uji.per_peran[r]; }).map(function (r) { return uji.per_peran[r] + ' ' + NAMA_PERAN_[r].toLowerCase(); }).join(', ');
    var dasar = uji.akun_sudah && !uji.diuji ? 'Semua akun aktif sudah diuji pada pemeriksaan lengkap sebelumnya (' + String(uji.akun_sudah).slice(0, 16) + '); kali ini dilanjutkan dengan uji data siswa.'
      : uji.diuji + ' dari ' + uji.total + ' akun aktif diuji' + (uji.mulai ? ' (melanjutkan pemeriksaan sebelumnya mulai akun ke-' + (uji.mulai + 1) + ')' : '') + (rinci ? ' (' + rinci + ')' : '') + ', ' + uji.aksi + ' halaman dibuka' +
        (uji.terpotong ? '. Uji dihentikan karena batas waktu Google; tekan Periksa lengkap lagi untuk melanjutkan dari titik ini' : '') + '.';
    var tulis = Object.keys(uji.menulis);
    if (!uji.n_gagal) return { status: uji.terpotong ? 'info' : 'ok', pesan: dasar + ' Semua berhasil dan setiap akun hanya menerima datanya sendiri' + (uji.maks_kb ? '; data terbesar ' + uji.maks_kb + ' KB (' + uji.maks_aksi + ')' : '') + '.' +
      (mode === 'lengkap' ? '' : ' Tekan "Periksa lengkap" untuk menguji semua akun.') + (tulis.length ? ' Catatan: ' + tulis.join(', ') + ' sekaligus merapikan data saat dibuka (dilewati selama uji).' : '') };
    var per = {}, urutan = [];
    uji.gagal.forEach(function (g) { if (!per[g.username]) { per[g.username] = { g: g, list: [] }; urutan.push(g.username); } per[g.username].list.push(g.halaman + (g.nisn && g.role !== 'siswa' ? ' (NISN ' + g.nisn + ')' : '') + ': ' + g.pesan); });
    return { status: 'masalah', jumlah: urutan.length,
      contoh: urutan.map(function (k) { var x = per[k], rahasia = sembunyikan && ['admin', 'pimsek', 'bk'].indexOf(x.g.role) >= 0; return NAMA_PERAN_[x.g.role] + (rahasia ? ' (rincian akun hanya untuk admin)' : ' ' + x.g.nama + ' (' + k + ')') + ' — ' + x.list.slice(0, 3).join(' · ') + (x.list.length > 3 ? ' · dan ' + (x.list.length - 3) + ' halaman lain' : ''); }),
      pesan: dasar + ' ' + urutan.length + ' akun mengalami galat saat membuka halaman (' + uji.n_gagal + ' halaman).',
      saran: 'Penyebab tertulis di tiap baris. Penyebab data (NISN tidak ada, kelas binaan salah, tautan akun) diperbaiki lewat tombol perbaikan di atas atau di sheet; galat program dikirim ke pengembang bersama baris ini.' };
  });
  if (mode === 'lengkap') {
    cek('uji_data_siswa', K[6], 'Data setiap siswa bisa dibuka', function () {
      if (!uji) throw new Error(galatUji || 'uji akses tidak berjalan');
      var d = uji.data_siswa, lewatAkun = Object.keys(uji.nisn_teruji).length;
      var dasar = lewatAkun + ' siswa teruji lewat akunnya sendiri; ' + d.diuji + ' dari ' + d.total + ' siswa lain (belum punya akun atau alumni) teruji dari sisi guru BK' + (d.mulai ? ' (lanjutan mulai siswa ke-' + (d.mulai + 1) + ')' : '') +
        (uji.terpotong ? (d.total ? ' — sisanya terhenti oleh batas waktu; tekan Periksa lengkap lagi untuk melanjutkan' : ' — belum dimulai karena uji akun terhenti oleh batas waktu') : '') + '.';
      if (!d.gagal.length) return { status: uji.terpotong ? 'info' : 'ok', pesan: dasar + (!uji.terpotong ? ' Semua data siswa bisa dibuka.' : d.diuji ? ' Semua data siswa yang sudah diuji bisa dibuka.' : '') };
      return { status: 'masalah', jumlah: d.gagal.length, contoh: d.gagal.map(function (x) { return x.rombel + ' · ' + x.nama + ' (NISN ' + x.nisn + '): ' + x.pesan; }),
        pesan: dasar + ' Data ' + d.gagal.length + ' siswa gagal dibuka, jadi halaman siswa tersebut akan galat bagi guru dan bagi siswanya saat mendaftar.',
        saran: 'Periksa isian siswa tersebut (rapor, TO, target) di sheet; angka yang berisi huruf atau tanggal yang salah format biasanya penyebabnya. Lalu periksa lagi.' };
    });
  }

  var ringkas = { ok: 0, info: 0, peringatan: 0, masalah: 0 };
  hasil.forEach(function (c) { ringkas[c.status] = (ringkas[c.status] || 0) + 1; });
  var out = { waktu: now_(), mode: mode, versi: CD_VERSION, detik: Math.round((Date.now() - t0) / 100) / 10, ringkas: ringkas, kelompok: K, hasil: hasil };
  try {
    var penting = hasil.filter(function (c) { return c.status === 'masalah' || c.status === 'peringatan'; }).slice(0, 25)
      .map(function (c) { return { id: c.id, status: c.status, judul: str_(c.judul, 90), jumlah: c.jumlah }; });
    props.setProperty('PERIKSA_TERAKHIR', JSON.stringify({ waktu: out.waktu, mode: mode, ringkas: ringkas, item: penting }));
  } catch (e) { /* abaikan */ }
  MEMO_ = {};
  return out;
}

// ============================================================ ROUTES TAMBAHAN
// ============================================================ REKOMENDASI JURUSAN DARI GURU BK (v1.5.0)
// Hasil rekap konseling guru BK (jurusan/prodi yang disarankan untuk tiap siswa) diunggah manual: ditempel dari Excel/Google
// Sheets (dicocokkan lewat NISN, NIS, atau nama + kelas) atau diisi per siswa. Satu baris per siswa: unggahan baru menggantikan
// yang lama, dan setiap perubahan tercatat di audit log. Bila jurusan + kampus cocok tepat dengan satu prodi di katalog, prodi
// itu ditautkan sehingga peluangnya ikut dihitung dengan cara yang sama seperti target siswa.
var KOLOM_REK_BK_ = ['rek_id', 'nisn', 'jurusan_1', 'kampus_1', 'prodi_id_1', 'jurusan_2', 'kampus_2', 'prodi_id_2', 'jurusan_3', 'kampus_3', 'prodi_id_3',
  'rumpun', 'alasan', 'sumber', 'tanggal', 'guru_bk', 'input_oleh', 'updated_at', 'narasi'];
var ISIAN_REK_BK_ = ['jurusan_1', 'kampus_1', 'prodi_id_1', 'jurusan_2', 'kampus_2', 'prodi_id_2', 'jurusan_3', 'kampus_3', 'prodi_id_3', 'rumpun', 'alasan', 'sumber', 'tanggal', 'guru_bk', 'narasi'];
var MAKS_REK_BK_ = { jurusan: 120, kampus: 120, rumpun: 60, alasan: 1000, sumber: 150, guru_bk: 100 };
// v1.5.1: rekomendasi guru BK berupa narasi paragraf tentang perkembangan ananda (diisi manual, tercetak di bagian REKOMENDASI SAPP)
var MAKS_NARASI_BK_ = 3000;
/** Narasi apa adanya dengan paragraf dipertahankan: baris baru tetap ada (str_ mengganti baris baru dengan spasi), spasi di ujung
 *  baris dibuang, lebih dari satu baris kosong dirapatkan, karakter kendali lain dibuang. */
function narasiBersih_(t) {
  return String(t === null || t === undefined ? '' : t).replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[\u0000-\u0009\u000b-\u001f]/g, '')
    .replace(/[ \u00a0]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '');
}
function teksNarasi_(v) { return v === null || v === undefined ? '' : String(v); }

function rekBkBaris_(nisn) {
  var rs = barisAman_('REKOMENDASI_BK');
  if (!rs) return null;
  var n = padNisn_(nisn), hit = rs.filter(function (r) { return r.nisn === n; });
  return hit.length ? hit[hit.length - 1] : null;   // baris terakhir = yang berlaku (sama seperti data siswa lain)
}
/** Rekomendasi BK seorang siswa untuk tampilan & laporan, beserta prediksi prodi yang tertaut ke katalog. */
function rekBkPaket_(user, a) {
  var r = rekBkBaris_(a.d.siswa.nisn);
  if (!r) return null;
  var m = master_(), items = [];
  [1, 2, 3].forEach(function (i) {
    var j = str_(r['jurusan_' + i]), k = str_(r['kampus_' + i]), pid = str_(r['prodi_id_' + i]);
    if (!j && !pid) return;
    var pr = m.prodi[pid] || null;
    items.push({ urut: i, jurusan: j || (pr ? pr.nama_prodi : ''), kampus: k || (pr && m.pt[pr.pt_id] ? m.pt[pr.pt_id].singkatan : ''), prodi_id: pr ? pid : '' });
  });
  var pred = {}, ids = items.map(function (x) { return x.prodi_id; }).filter(Boolean);
  if (ids.length && typeof SC.prediksiProdi === 'function') {
    try { SC.prediksiProdi(a.input, a.hasil, ids).forEach(function (x) { if (x) pred[x.prodi_id] = x; }); }
    catch (e) { console.warn('prediksi rekomendasi BK', e); }
  }
  var tgt = (a.hasil.targets || []).filter(function (t) { return !t.error; });
  items.forEach(function (x) {
    x.prediksi = x.prodi_id ? (pred[x.prodi_id] || null) : null;
    var kj = tokenProdi_(x.jurusan);
    // "sejalan": prodi yang sama dengan salah satu target, atau nama jurusannya sama (di kampus mana pun)
    x.sejalan = tgt.some(function (t) { return (x.prodi_id && t.prodi.prodi_id === x.prodi_id) || (kj && tokenProdi_(t.prodi.nama) === kj); });
  });
  var narasi = narasiBersih_(r.narasi);
  if (!items.length && !narasi && !str_(r.alasan)) return null;
  return { rek_id: str_(r.rek_id), items: items, narasi: narasi, rumpun: str_(r.rumpun), alasan: str_(r.alasan), sumber: str_(r.sumber), tanggal: str_(r.tanggal),
    guru_bk: str_(r.guru_bk), updated_at: str_(r.updated_at), ada_sejalan: items.some(function (x) { return x.sejalan; }) };
}

// ---- pencocokan teks kampus/prodi dengan katalog
function kunciTeks_(v) { return String(v === null || v === undefined ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function indeksPt_() {
  if (MEMO_.__indeksPt) return MEMO_.__indeksPt;
  var m = master_(), idx = {};
  var tambah = function (k, id) { k = kunciTeks_(k); if (k.length < 2) return; idx[k] = idx[k] && idx[k] !== id ? '__ganda' : id; };
  Object.keys(m.pt).forEach(function (id) {
    var p = m.pt[id];
    tambah(p.singkatan, id); tambah(p.nama, id); tambah(String(p.nama || '').replace(/\([^)]*\)/g, ' '), id);
  });
  (barisAman_('ALIAS_PT') || []).forEach(function (a) { if (a.pt_id && m.pt[a.pt_id]) tambah(a.alias, a.pt_id); });
  return (MEMO_.__indeksPt = idx);
}
function cariPtTeks_(teks) {
  var t = str_(teks);
  if (!t) return null;
  var idx = indeksPt_(), coba = [t, t.replace(/\([^)]*\)/g, ' ')], dlm = t.match(/\(([^)]+)\)/);
  if (dlm) coba.push(dlm[1]);
  for (var i = 0; i < coba.length; i++) {
    var id = idx[kunciTeks_(coba[i])];
    if (id && id !== '__ganda') return master_().pt[id];
  }
  return null;
}
var STOP_PRODI_ = { dan: 1, ilmu: 1, of: 1, s1: 1, s2: 1, d1: 1, d2: 1, d3: 1, d4: 1, program: 1, studi: 1, jurusan: 1, prodi: 1, fakultas: 1, sarjana: 1, terapan: 1 };
function tokenProdi_(t) {
  if (!t) return '';
  return SC.norm(t).split(' ').filter(function (w) { return w.length > 1 && !STOP_PRODI_[w]; }).sort().join(' ');
}
function jenjangTeks_(t) {
  var m = String(t || '').toUpperCase().match(/\b(D[1-4]|S1|S2|SARJANA TERAPAN)\b/);
  return m ? (m[1] === 'SARJANA TERAPAN' ? 'D4' : m[1]) : '';
}
/** prodi_id katalog untuk jurusan + kampus, hanya bila cocok tepat satu prodi (jenjang S1 diutamakan bila tidak disebut). */
function tautProdi_(jurusan, kampus) {
  var j = str_(jurusan), k = str_(kampus);
  if (!j || !k) return '';
  var pt = cariPtTeks_(k), kunci = tokenProdi_(j);
  if (!pt || !kunci) return '';
  var m = master_(), jj = jenjangTeks_(j);
  var cocok = Object.keys(m.prodi).map(function (id) { return m.prodi[id]; }).filter(function (p) {
    return p.pt_id === pt.pt_id && tokenProdi_(p.nama_prodi) === kunci && (!jj || String(p.jenjang).toUpperCase() === jj);
  });
  if (cocok.length > 1 && !jj) { var s1 = cocok.filter(function (p) { return String(p.jenjang).toUpperCase() === 'S1'; }); if (s1.length === 1) cocok = s1; }
  return cocok.length === 1 ? cocok[0].prodi_id : '';
}
/** "Teknik Sipil (UNRI)" / "Teknik Sipil - UNRI" / "Teknik Sipil di UNRI" → { jurusan, kampus } bila kampusnya dikenali. */
function pecahJurusanKampus_(teks) {
  var t = str_(teks).replace(/\s+/g, ' ');
  var m = t.match(/^(.*\S)\s*\(([^)]+)\)\s*$/);
  if (m && cariPtTeks_(m[2])) return { jurusan: m[1], kampus: m[2] };
  var bagian = t.split(/\s+[–—-]\s+|\s+di\s+/i);
  if (bagian.length === 2 && cariPtTeks_(bagian[1])) return { jurusan: bagian[0], kampus: bagian[1] };
  return { jurusan: t, kampus: '' };
}
/** Isian rekomendasi yang sudah dibersihkan (dipakai simpan per siswa dan impor). */
function isianRekBk_(d) {
  var m = master_(), o = {}, items = [];
  [1, 2, 3].forEach(function (i) {
    var j = str_(d['jurusan_' + i], MAKS_REK_BK_.jurusan), k = str_(d['kampus_' + i], MAKS_REK_BK_.kampus), pid = str_(d['prodi_id_' + i]);
    if (pid && !m.prodi[pid]) pid = '';
    if (j && !k) { var pk = pecahJurusanKampus_(j); j = str_(pk.jurusan, MAKS_REK_BK_.jurusan); k = str_(pk.kampus, MAKS_REK_BK_.kampus); }
    if (pid && !j) j = str_(m.prodi[pid].nama_prodi, MAKS_REK_BK_.jurusan);
    if (pid && !k && m.pt[m.prodi[pid].pt_id]) k = str_(m.pt[m.prodi[pid].pt_id].singkatan || m.pt[m.prodi[pid].pt_id].nama, MAKS_REK_BK_.kampus);
    if (!pid && j && k) pid = tautProdi_(j, k);
    if (j || pid) items.push({ jurusan: j, kampus: k, prodi_id: pid });
  });
  // urutan dirapatkan: rekomendasi 1 selalu terisi lebih dulu
  [0, 1, 2].forEach(function (x) { var it = items[x] || {}; o['jurusan_' + (x + 1)] = it.jurusan || ''; o['kampus_' + (x + 1)] = it.kampus || ''; o['prodi_id_' + (x + 1)] = it.prodi_id || ''; });
  o.rumpun = str_(d.rumpun, MAKS_REK_BK_.rumpun);
  o.alasan = str_(String(d.alasan === null || d.alasan === undefined ? '' : d.alasan).replace(/\r/g, ''), MAKS_REK_BK_.alasan);
  o.sumber = str_(d.sumber, MAKS_REK_BK_.sumber);
  o.tanggal = isoDate_(d.tanggal) || '';
  o.guru_bk = str_(d.guru_bk, MAKS_REK_BK_.guru_bk);
  o.narasi = narasiBersih_(d.narasi);
  o._narasiPanjang = o.narasi.length;
  if (o.narasi.length > MAKS_NARASI_BK_) o.narasi = o.narasi.slice(0, MAKS_NARASI_BK_);
  o._jumlah = items.length;
  return o;
}
function samaIsianRek_(a, b, kunci) { return (kunci || ISIAN_REK_BK_).every(function (k) { return k === 'narasi' ? narasiBersih_(a[k]) === narasiBersih_(b[k]) : str_(a[k]) === str_(b[k]); }); }

function A_rekomendasiBk(p, user) {
  var s = akses_(user, p.nisn || (user.role === 'siswa' ? user.ref_id : ''), 'lihat');
  return { nisn: s.nisn, rekomendasi_bk: rekBkPaket_(user, analisis_(s.nisn, false)), boleh_ubah: user.role === 'bk' || user.role === 'admin' };
}
function A_simpanRekomendasiBk(p, user) {
  var s = akses_(user, p.nisn, 'ubah');
  var d = isianRekBk_(p.data || {});
  if (d._narasiPanjang > MAKS_NARASI_BK_) fail_('VALIDASI', 'Narasi rekomendasi maksimal ' + MAKS_NARASI_BK_ + ' karakter (sekarang ' + d._narasiPanjang + ')');
  if (!d._jumlah && !d.narasi) fail_('VALIDASI', 'Isi narasi rekomendasi atau minimal satu jurusan/prodi yang direkomendasikan');
  if (!d.tanggal) d.tanggal = today_();
  if (!d.guru_bk) d.guru_bk = str_(user.nama, MAKS_REK_BK_.guru_bk);
  delete d._jumlah; delete d._narasiPanjang;
  var rec = {};
  ISIAN_REK_BK_.forEach(function (k) { rec[k] = d[k]; });
  rec.input_oleh = user.user_id; rec.updated_at = now_();
  withLock_(function () {
    pastikanSheet_('REKOMENDASI_BK', KOLOM_REK_BK_);
    pastikanKolom_('REKOMENDASI_BK', KOLOM_REK_BK_);
    invalidate_('REKOMENDASI_BK');
    var ada = ambil_('REKOMENDASI_BK', s.nisn);
    if (ada.length) update_('REKOMENDASI_BK', ada[ada.length - 1], rec);
    else { rec.rek_id = nextId_('REKOMENDASI_BK', 'rek_id', 'REK-', 5); rec.nisn = s.nisn; append_('REKOMENDASI_BK', [rec]); }
  });
  audit_(user, 'simpan_rekomendasi_bk', 'REKOMENDASI_BK', s.nisn, { jurusan: [rec.jurusan_1, rec.jurusan_2, rec.jurusan_3].filter(Boolean), narasi: rec.narasi.length });
  kabari_(s.nisn, 'rekomendasi_bk', 'Rekomendasi dari guru BK', 'Guru BK memperbarui rekomendasi untukmu. Lihat di halaman Target dan laporan SAPP.', 'target', false);
  return A_rekomendasiBk({ nisn: s.nisn }, user);
}
function A_hapusRekomendasiBk(p, user) {
  var s = akses_(user, p.nisn, 'ubah'), n = 0;
  withLock_(function () {
    invalidate_('REKOMENDASI_BK');
    var rs = (barisAman_('REKOMENDASI_BK') || []).filter(function (r) { return r.nisn === s.nisn; }).sort(function (a, b) { return b._row - a._row; });
    if (!rs.length) fail_('VALIDASI', 'Siswa ini belum punya rekomendasi BK');
    var t = table_('REKOMENDASI_BK'), iN = t.header.indexOf('nisn') + 1;
    rs.forEach(function (r) {
      // baris di posisi itu harus masih milik siswa ini sebelum dihapus (dari bawah ke atas)
      if (padNisn_(t.sheet.getRange(r._row, iN).getValue()) !== s.nisn) gagalBasi_('REKOMENDASI_BK');
      tandaiTulis_('REKOMENDASI_BK');
      t.sheet.deleteRow(r._row);
      n++;
    });
    invalidate_('REKOMENDASI_BK');
  });
  audit_(user, 'hapus_rekomendasi_bk', 'REKOMENDASI_BK', s.nisn, { baris: n });
  return { nisn: s.nisn, rekomendasi_bk: null, boleh_ubah: true };
}

// ---- impor dari rekap (tempel tabel)
/** Kolom tempelan → isian. Judul kolom bebas: "Rekomendasi Jurusan", "Prodi 2", "Kampus 1", "Alasan", dst. */
function petaKolomRek_(keys) {
  var peta = {}, jur = [], kam = [];
  var nomor = function (k) {
    var m = k.match(/(?:^|_)([123])(?:_|$)/) || k.match(/([123])$/);
    if (m) return +m[1];
    if (/pertama|(^|_)i$/.test(k)) return 1;
    if (/kedua|(^|_)ii$/.test(k)) return 2;
    if (/ketiga|(^|_)iii$/.test(k)) return 3;
    return 0;
  };
  keys.forEach(function (k) {
    if (k === 'nisn') peta[k] = 'nisn';
    else if (k === 'nis' || /^no_?induk/.test(k)) peta[k] = 'nis';
    else if (/narasi|perkembangan|deskripsi|uraian|^rekomendasi_(guru_)?bk$|^rekomendasi_guru$|^catatan_bk$/.test(k)) peta[k] = 'narasi';
    else if (/guru|konselor|pembimbing|^bk$|^nama_bk$/.test(k)) peta[k] = 'guru_bk';
    else if (/^nama|^peserta|^siswa$/.test(k)) peta[k] = 'nama';
    else if (/^rombel$|^kelas$|^kls$|^kelas_/.test(k)) peta[k] = 'rombel';
    else if (/kampus|universitas|perguruan|^pt(_|$)|instansi|politeknik|sekolah_tinggi|^ptn|^pts/.test(k)) kam.push({ k: k, n: nomor(k) });
    else if (/jurusan|prodi|program_studi|rekomendasi|pilihan|saran_studi|minat_studi/.test(k)) jur.push({ k: k, n: nomor(k) });
    else if (/rumpun|kelompok|bidang/.test(k)) peta[k] = 'rumpun';
    else if (/alasan|catatan|keterangan|^ket$|pertimbangan|^saran$/.test(k)) peta[k] = 'alasan';
    else if (/sumber/.test(k)) peta[k] = 'sumber';
    else if (/^tanggal|^tgl/.test(k)) peta[k] = 'tanggal';
  });
  var urutkan = function (arr, awalan) {
    var dipakai = {};
    arr.filter(function (x) { return x.n; }).forEach(function (x) { if (!dipakai[x.n]) { dipakai[x.n] = 1; peta[x.k] = awalan + x.n; } });
    var bebas = [1, 2, 3].filter(function (n) { return !dipakai[n]; });
    arr.filter(function (x) { return !x.n || peta[x.k] === undefined; }).forEach(function (x) { if (peta[x.k] === undefined && bebas.length) peta[x.k] = awalan + bebas.shift(); });
  };
  urutkan(jur, 'jurusan_');
  urutkan(kam, 'kampus_');
  return { peta: peta, satuKolomJurusan: jur.length === 1 && !jur[0].n };
}
var SINONIM_NAMA_ = { M: 'MUHAMMAD', MUH: 'MUHAMMAD', MUHD: 'MUHAMMAD', MHD: 'MUHAMMAD', MOH: 'MUHAMMAD', MOHD: 'MUHAMMAD', MOHAMMAD: 'MUHAMMAD',
  MOHAMAD: 'MUHAMMAD', MUHAMAD: 'MUHAMMAD', MUCHAMMAD: 'MUHAMMAD', MUHAMMED: 'MUHAMMAD', ACHMAD: 'AHMAD', AHMED: 'AHMAD' };
function kunciNamaOrang_(s) {
  return String(s || '').toUpperCase().replace(/[^A-Z\s]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
    .map(function (w) { return SINONIM_NAMA_[w] || w; }).join(' ');
}
function jarakEdit_(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  var prev = [], cur, i, j;
  for (j = 0; j <= b.length; j++) prev[j] = j;
  for (i = 1; i <= a.length; i++) {
    cur = [i];
    for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
/** Kemiripan dua nama (0–1): kata sama, salah ketik satu huruf, atau inisial ("M." = Muhammad sudah dibakukan). */
function miripNama_(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  var A = a.split(' '), B = b.split(' '), pakai = {}, cocok = 0;
  A.forEach(function (x) {
    for (var i = 0; i < B.length; i++) {
      if (pakai[i]) continue;
      var y = B[i];
      if (x === y || (x.length >= 4 && y.length >= 4 && jarakEdit_(x, y) <= 1) || (x.length === 1 && y.charAt(0) === x) || (y.length === 1 && x.charAt(0) === y)) { pakai[i] = 1; cocok++; return; }
    }
  });
  return 2 * cocok / (A.length + B.length);
}
function kunciRombelBebas_(v) {
  var t = String(v || '').toUpperCase().replace(/[._\-\/]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(KELAS|KLS)\s+/, '');
  t = t.replace(/^12\b/, 'XII').replace(/^11\b/, 'XI').replace(/^10\b/, 'X').replace(/^(XII|XI|X)(\d)/, '$1 $2');
  return t;
}
function cocokkanSiswaRek_(o, pool, semua, S) {
  var ringkas = function (s, cara, skor) { return { nisn: s.nisn, nama: s.nama, rombel: s.rombel, cara: cara, skor: skor === undefined ? undefined : Math.round(skor * 100) }; };
  if (o.nisn) {
    var sn = S[o.nisn];
    if (sn && semua.byNisn[sn.nisn]) return { cocok: ringkas(sn, 'NISN'), calon: [] };
    // NISN ada tetapi di luar cakupan (mis. wali kelas menempel leger seangkatan, atau siswa sudah lulus/pindah): jangan sebut nama siswanya
    return { galat: sn ? 'NISN ' + o.nisn + ' bukan siswa aktif dalam cakupan Anda — baris dilewati' : 'NISN ' + o.nisn + ' tidak ditemukan', calon: [] };
  }
  if (o.nis) {
    var ns = semua.byNis[o.nis] || [];
    if (ns.length === 1) return { cocok: ringkas(ns[0], 'NIS'), calon: [] };
  }
  var kn = kunciNamaOrang_(o.nama);
  if (!kn) return { galat: 'Isi NISN, NIS, atau nama siswa', calon: [] };
  var kr = kunciRombelBebas_(o.rombel), dalam = kr && semua.byRombel[kr] ? semua.byRombel[kr] : null;
  var cari = function (list) {
    var pas = list.filter(function (s) { return s._kn === kn; });
    if (pas.length === 1) return { cocok: ringkas(pas[0], 'nama'), calon: [] };
    if (pas.length > 1) return { calon: pas.map(function (s) { return ringkas(s, 'nama', 1); }), ragu: 'Nama sama dimiliki ' + pas.length + ' siswa — pilih salah satu' };
    var skor = list.map(function (s) { return { s: s, v: miripNama_(kn, s._kn) }; }).filter(function (x) { return x.v >= 0.5; })
      .sort(function (a, b) { return b.v - a.v; });
    if (skor.length && skor[0].v >= 0.85 && (!skor[1] || skor[1].v < skor[0].v - 0.1)) return { cocok: ringkas(skor[0].s, 'nama mirip', skor[0].v), calon: skor.slice(1, 4).map(function (x) { return ringkas(x.s, 'mirip', x.v); }) };
    return { calon: skor.slice(0, 5).map(function (x) { return ringkas(x.s, 'mirip', x.v); }) };
  };
  var h = dalam ? cari(dalam) : null;
  if (h && h.cocok) return h;
  var h2 = cari(pool);
  if (h2.cocok && h2.cocok.cara === 'nama') { if (kr && dalam) h2.cocok.cara = 'nama (kelas berbeda)'; return h2; }
  if (h && h.calon && h.calon.length) return h;
  return h2;
}
function A_imporRekomendasiBk(p, user) {
  var mode = modeImpor_(p), rows = baris_(p, 1500);
  var keys = {};
  rows.forEach(function (r) { Object.keys(r).forEach(function (k) { keys[String(k)] = 1; }); });
  var pk = petaKolomRek_(Object.keys(keys)), peta = pk.peta;
  var isi = function (r, f) { var v = ''; Object.keys(peta).forEach(function (k) { if (peta[k] === f && str_(r[k])) v = f === 'narasi' ? teksNarasi_(r[k]) : str_(r[k]); }); return v; };
  var adaIsian = {};
  Object.keys(peta).forEach(function (k) { adaIsian[/^(jurusan|kampus)_/.test(peta[k]) ? 'jurusan' : peta[k]] = 1; });
  if (!adaIsian.jurusan && !adaIsian.narasi) fail_('VALIDASI', 'Kolom jurusan/prodi rekomendasi atau kolom narasi tidak ditemukan. Beri judul kolom misalnya "Rekomendasi Jurusan", "Jurusan 1", atau "Narasi".');
  // isian yang ditimpa saat siswa sudah punya rekomendasi: hanya kolom yang ikut ditempel (menempel kolom Narasi saja tidak menghapus jurusan)
  var kunciTimpa = ISIAN_REK_BK_.filter(function (k) {
    if (/^(jurusan|kampus|prodi_id)_/.test(k)) return !!adaIsian.jurusan;
    if (k === 'sumber' || k === 'tanggal' || k === 'guru_bk') return true;   // tanggal/sumber/guru BK unggahan ini
    return !!adaIsian[k];
  });
  if (!Object.keys(peta).some(function (k) { return ['nisn', 'nis', 'nama'].indexOf(peta[k]) >= 0; })) fail_('VALIDASI', 'Kolom NISN, NIS, atau Nama siswa tidak ditemukan.');
  // siswa yang boleh diberi rekomendasi: semua siswa aktif (cakupan guru BK/admin)
  var S = idx_('SISWA', 'nisn'), aktif = lingkupSiswa_(user), semua = { byNisn: {}, byNis: {}, byRombel: {} };
  aktif.forEach(function (s) {
    s._kn = kunciNamaOrang_(s.nama);
    semua.byNisn[s.nisn] = s;
    if (s.nis) (semua.byNis[String(s.nis)] = semua.byNis[String(s.nis)] || []).push(s);
    var kr = kunciRombelBebas_(s.rombel);
    (semua.byRombel[kr] = semua.byRombel[kr] || []).push(s);
  });
  var pilih = p.pilih && typeof p.pilih === 'object' ? p.pilih : {};
  var lama = {};
  (barisAman_('REKOMENDASI_BK') || []).forEach(function (r) { lama[r.nisn] = r; });
  var umum = { sumber: str_(p.sumber, MAKS_REK_BK_.sumber), tanggal: isoDate_(p.tanggal), guru_bk: str_(p.guru_bk, MAKS_REK_BK_.guru_bk) };
  var out = [], terakhir = {};
  rows.forEach(function (r, i) {
    var o = { baris: i + 1, nisn: nisnImpor_(isi(r, 'nisn')), nis: isi(r, 'nis'), nama: isi(r, 'nama'), rombel: isi(r, 'rombel') };
    var d = { rumpun: isi(r, 'rumpun'), alasan: isi(r, 'alasan'), sumber: isi(r, 'sumber') || umum.sumber, tanggal: isi(r, 'tanggal') || umum.tanggal, guru_bk: isi(r, 'guru_bk') || umum.guru_bk, narasi: isi(r, 'narasi') };
    if (pk.satuKolomJurusan) {
      // satu kolom berisi beberapa jurusan: "Teknik Sipil; Arsitektur, Teknik Lingkungan"
      var semuaJ = isi(r, 'jurusan_1').split(/[;\n|]|,(?![^(]*\))|\s\/\s/).map(function (x) { return str_(x); }).filter(Boolean);
      for (var x = 0; x < 3; x++) { d['jurusan_' + (x + 1)] = semuaJ[x] || ''; d['kampus_' + (x + 1)] = isi(r, 'kampus_' + (x + 1)); }
    } else {
      for (var y = 1; y <= 3; y++) { d['jurusan_' + y] = isi(r, 'jurusan_' + y); d['kampus_' + y] = isi(r, 'kampus_' + y); }
    }
    var bersih = isianRekBk_(d);
    o.data = {};
    ISIAN_REK_BK_.forEach(function (k) { o.data[k] = bersih[k]; });
    if (!o.data.tanggal) o.data.tanggal = today_();
    if (!o.data.guru_bk) o.data.guru_bk = str_(user.nama, MAKS_REK_BK_.guru_bk);
    var hasil = cocokkanSiswaRek_(o, aktif, semua, S);
    o.calon = hasil.calon || [];
    o.cocok = hasil.cocok || null;
    var err = [];
    var pil = pilih[String(i)];
    if (pil === '' || pil === '-') { o.cocok = null; o.dilewati = true; }
    else if (pil) {
      var ps = semua.byNisn[padNisn_(pil)];
      if (!ps) err.push('Siswa pilihan tidak ditemukan');
      else o.cocok = { nisn: ps.nisn, nama: ps.nama, rombel: ps.rombel, cara: 'dipilih' };
    }
    if (bersih._narasiPanjang > MAKS_NARASI_BK_) err.push('Narasi lebih dari ' + MAKS_NARASI_BK_ + ' karakter (' + bersih._narasiPanjang + ')');
    if (!bersih._jumlah && !bersih.narasi) err.push(adaIsian.jurusan ? 'Kolom jurusan kosong' : 'Narasi kosong');
    // sel narasi yang kosong tidak menghapus narasi yang sudah ada (menghapus narasi lewat halaman siswa atau Psikotes & narasi)
    o._kunci = bersih.narasi ? kunciTimpa : kunciTimpa.filter(function (k) { return k !== 'narasi'; });
    if (!o.cocok && !o.dilewati) err.push(hasil.galat || hasil.ragu || 'Siswa tidak ditemukan — pilih dari daftar');
    o.galat = err.join('; ');
    if (o.cocok && !o.galat) {
      var lm = lama[o.cocok.nisn];
      o.status = !lm ? 'baru' : samaIsianRek_(lm, o.data, o._kunci.filter(function (k) { return k !== 'tanggal' && k !== 'sumber' && k !== 'guru_bk'; })) ? 'sama' : 'ubah';
      if (terakhir[o.cocok.nisn] !== undefined) {
        var sebelum = out[terakhir[o.cocok.nisn]];
        sebelum.galat = 'Digantikan baris ' + o.baris + ' (siswa yang sama)';
      }
      terakhir[o.cocok.nisn] = out.length;
    }
    o.tautan = [1, 2, 3].map(function (n) { var id = o.data['prodi_id_' + n]; return id ? { urut: n, prodi_id: id, label: (master_().prodi[id] || {}).nama_prodi + ' · ' + ((master_().pt[(master_().prodi[id] || {}).pt_id] || {}).singkatan || '') } : null; }).filter(Boolean);
    out.push(o);
  });
  var kolomTerbaca = Object.keys(peta).map(function (k) { return { kolom: k, isian: peta[k] }; });
  var ring = ringkasImpor_(out);
  ring.kolom = kolomTerbaca;
  ring.satu_kolom_jurusan = pk.satuKolomJurusan;
  ring.baru = out.filter(function (o) { return !o.galat && o.status === 'baru'; }).length;
  ring.ubah = out.filter(function (o) { return !o.galat && o.status === 'ubah'; }).length;
  ring.sama = out.filter(function (o) { return !o.galat && o.status === 'sama'; }).length;
  ring.dilewati = out.filter(function (o) { return o.dilewati; }).length;
  if (mode === 'pratinjau') return ring;
  var simpan = out.filter(function (o) { return !o.galat && o.cocok && o.status !== 'sama'; });
  if (!simpan.length) fail_('VALIDASI', ring.ok ? 'Semua rekomendasi sudah sama dengan yang tersimpan' : 'Tidak ada baris yang valid');
  var now = now_();
  withLock_(function () {
    pastikanSheet_('REKOMENDASI_BK', KOLOM_REK_BK_);
    pastikanKolom_('REKOMENDASI_BK', KOLOM_REK_BK_);
    invalidate_('REKOMENDASI_BK');
    var t = table_('REKOMENDASI_BK'), H = t.header, sh = t.sheet, last = sh.getLastRow(), iN = H.indexOf('nisn');
    var vals = last > 1 ? sh.getRange(2, 1, last - 1, H.length).getValues() : [];
    var posisi = {};
    vals.forEach(function (row, i) { var n = padNisn_(row[iN]); if (n) posisi[n] = i; });
    var baru = simpan.filter(function (o) { return posisi[o.cocok.nisn] === undefined; });
    var idAwal = baru.length ? +nextId_('REKOMENDASI_BK', 'rek_id', 'REK-', 5, baru.length).replace('REK-', '') : 0;
    var tambahan = [];
    simpan.forEach(function (o) {
      var rec = {}, sudahAda = posisi[o.cocok.nisn] !== undefined;
      (sudahAda ? o._kunci : ISIAN_REK_BK_).forEach(function (k) { rec[k] = o.data[k]; });
      rec.nisn = o.cocok.nisn; rec.input_oleh = user.user_id; rec.updated_at = now;
      if (sudahAda) {
        var row = vals[posisi[o.cocok.nisn]];
        H.forEach(function (h, j) { if (rec[h] !== undefined) row[j] = cellVal_(h, rec[h]); });
      } else {
        var n = String(idAwal++);
        while (n.length < 5) n = '0' + n;
        rec.rek_id = 'REK-' + n;
        tambahan.push(H.map(function (h) { return cellVal_(h, rec[h]); }));
      }
    });
    tandaiTulis_('REKOMENDASI_BK');
    if (vals.length) {
      // baris lama ditulis ulang sekaligus (satu kali tulis); teks tanggal/NISN tetap teks
      vals = vals.map(function (line) { return line.map(function (v, i) { v = v instanceof Date ? nv_(H[i], v) : v; return typeof v === 'string' && v.charAt(0) !== "'" ? cellVal_(H[i], v) : v; }); });
      sh.getRange(2, 1, vals.length, H.length).setValues(vals);
    }
    if (tambahan.length) {
      cukupkanBaris_(sh, Math.max(last, 1) + tambahan.length);
      sh.getRange(Math.max(last, 1) + 1, 1, tambahan.length, H.length).setValues(tambahan);
    }
    invalidate_('REKOMENDASI_BK');
  });
  audit_(user, 'impor_rekomendasi_bk', 'REKOMENDASI_BK', '', { disimpan: simpan.length, baru: ring.baru, ubah: ring.ubah, sumber: umum.sumber });
  return { disimpan: simpan.length, baru: ring.baru, ubah: ring.ubah, sama: ring.sama, galat: ring.galat };
}

// ============================================================ LAPORAN SAPP PER SISWA (v1.5.0)
// Satu laporan lengkap per siswa (dicetak per lembar): identitas, tabel perkembangan rapor per semester, perkembangan try out
// per subtes, psikometri, prediksi lengkap setiap target dan jalur, rekomendasi guru BK beserta prediksinya, rekomendasi sistem,
// rencana tindak lanjut, dan tanda tangan. IQ angka dan catatan privat BK tidak pernah ikut.
var ROMAWI_ = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
function semesterLaporan_(s) {
  var bln = +today_().slice(5, 7), genap = bln >= 1 && bln <= 6;
  var dasar = { X: 1, XI: 3, XII: 5 }[String(s.kelas || '').toUpperCase()] || 0;
  if (!dasar) return genap ? 'Genap' : 'Ganjil';
  return ROMAWI_[dasar + (genap ? 1 : 0)] + ' / ' + (genap ? 'Genap' : 'Ganjil');
}
function ambilKolom_(o, kolom) { var r = {}; kolom.forEach(function (k) { r[k] = o && o[k] !== undefined ? o[k] : ''; }); return r; }
function ringkasTargetSapp_(o) {
  if (o.error) return { target_id: o.target_id, prioritas: o.prioritas, status: o.status, error: o.error };
  var dims = {};
  if (o.kebutuhan) Object.keys(o.kebutuhan.dimensi).forEach(function (k) { var x = o.kebutuhan.dimensi[k]; dims[k] = { status: x.status, skor: x.skor, pesan: x.pesan }; });
  return {
    target_id: o.target_id, prioritas: o.prioritas, status: o.status, jalur_rencana: o.jalur_rencana, prodi: o.prodi, pt: o.pt, model: o.model,
    ik: o.ik ? { ik: o.ik.ik, kategori: o.ik.kategori, sementara: !!o.ik.sementara } : null, terbaik: o.terbaik, rencana: o.rencana,
    estimasi: o.estimasi ? { nilai: o.estimasi.nilai, sumber: o.estimasi.sumber } : null, kuadran: o.kuadran, peluang: o.peluang,
    peringatan: o.peringatan || [],
    jalur: (o.jalur || []).map(function (j) {
      return { kode: j.kode, nama: j.nama, label: j.label, label_hitung: j.label_hitung || '', ip: j.ip, nilai_siswa: j.nilai_siswa, pembanding: j.pembanding,
        batas: j.batas || null, proyeksi: j.proyeksi, label_proyeksi: j.label_proyeksi || '', butuh_per_minggu: j.butuh_per_minggu, catatan: j.catatan || '',
        syarat: j.syarat ? { gagal: j.syarat.gagal || [], kurang: j.syarat.kurang || [] } : null };
    }),
    kebutuhan: o.kebutuhan ? { skor_kesiapan: o.kebutuhan.skor_kesiapan, dimensi: dims } : null
  };
}
function laporanSapp_(user, s) {
  var a = analisis_(s.nisn, false), d = a.d, h = a.hasil, m = master_();
  var pk = paketSiswa_(user, a, true);
  var psiko = ambilKolom_(d.psiko, ['tanggal', 'kategori_iq', 'rekom_teks', 'peminatan', 'mapel_peminatan', 'mbti', 'kode_riasec', 'r', 'i', 'a', 's', 'e', 'c', 'verbal', 'numerik', 'logika', 'spasial'].concat(kolomAspekPsiko_()));
  var struktur = {};
  ['UTBK', 'SKD', 'TKA'].forEach(function (j) {
    if ((h.tes[j] || {}).n) struktur[j] = (m.struktur[j] || []).map(function (x) { return { kode: x.kode, subtes: x.subtes, skor_min: x.skor_min, skor_max: x.skor_max }; });
  });
  var cl = h.checklist || [];
  var nm = null;
  try { nm = nilaiMapelSiswa_(s.nisn, d.psiko); } catch (e) { nm = null; console.warn('nilai per mapel', e); }
  return {
    siswa: ambilKolom_(d.siswa, ['nisn', 'nis', 'nama', 'jk', 'kelas', 'rombel', 'angkatan', 'wali_kelas']),
    profil: ambilKolom_(d.profil, ['kategori_tujuan', 'minat', 'cita_cita', 'pilihan_utama_teks', 'cadangan_1_teks', 'cadangan_2_teks', 'kampus_impian_teks', 'mapel_tka_1', 'mapel_tka_2']),
    psiko: psiko,
    rapor: d.rapor.map(function (r) { return ambilKolom_(r, ['semester', 'jumlah_nilai', 'rata_kelas', 'rank_kelas', 'n_kelas', 'rata_angkatan', 'rank_angkatan', 'n_angkatan', 'batas_eligible']); })
      .sort(function (x, y) { return (+x.semester || 0) - (+y.semester || 0); }),
    akademik: h.akademik, tes: h.tes, struktur: struktur,
    ielts: (d.ielts || []).map(function (r) { return ambilKolom_(r, ['simulasi_ke', 'listening', 'reading', 'writing', 'speaking', 'overall', 'tanggal']); })
      .sort(function (x, y) { return (+x.simulasi_ke || 0) - (+y.simulasi_ke || 0); }),
    targets: (h.targets || []).map(ringkasTargetSapp_),
    gabungan: h.gabungan, strategi: (h.strategi || []).filter(function (w) { return w.tingkat !== 'info'; }), todo: (h.todo || []).slice(0, 10),
    checklist: { total: cl.length, selesai: cl.filter(function (c) { return c.status === 'selesai'; }).length, proses: cl.filter(function (c) { return c.status === 'proses'; }).length,
      wajib_belum: cl.filter(function (c) { return c.wajib && c.status !== 'selesai'; }).slice(0, 8).map(function (c) { return { judul: c.judul, jalur: c.jalur, tenggat: c.tenggat, status: c.status }; }) },
    prestasi: (pk.prestasi || []).filter(function (x) { return x.status_verif === 'terverifikasi'; }).map(function (x) { return ambilKolom_(x, ['nama_kegiatan', 'kategori', 'tingkat', 'peringkat', 'tahun', 'poin']); }),
    poin_prestasi: h.poin_prestasi,
    beasiswa: ((h.beasiswa || {}).sekarang || []).slice(0, 4).map(function (b) { return { nama: b.nama }; }),
    kesiapan: ambilKolom_(d.kesiapan, ['tinggi', 'berat', 'buta_warna', 'lari_12_menit', 'pushup', 'situp', 'tanggal']),
    mentoring: (pk.mentoring || []).filter(function (x) { return String(x.privat) !== 'ya'; }).slice(0, 4).map(function (x) { return ambilKolom_(x, ['tanggal', 'topik', 'ringkasan', 'staf_nama']); }),
    hasil_seleksi: (pk.hasil_seleksi || []).filter(function (x) { return x.status_verif !== 'ditolak'; }).map(function (x) { return ambilKolom_(x, ['nama_kampus', 'nama_prodi', 'jalur', 'hasil', 'tahun']); }),
    rekomendasi_bk: pk.rekomendasi_bk || null,
    nilai_mapel: nm,
    profil_pilihan: (h.targets || []).filter(function (t) { return !t.error; }).map(function (t) { return { prioritas: t.prioritas, prodi: t.prodi.nama, jenjang: t.prodi.jenjang, pt: t.pt.nama, pt_singkat: t.pt.singkatan || '' }; }),
    dibuat_oleh: str_(s.wali_kelas),
    ringkasan: h.ringkasan, semester: semesterLaporan_(s)
  };
}
function infoKopSapp_() {
  return { sekolah: setting_('sekolah', 'SMA IT Al-Ittihad Pekanbaru'), alamat: setting_('alamat_sekolah', ''), kepala_sekolah: setting_('kepala_sekolah', ''),
    yayasan: setting_('nama_yayasan', 'YAYASAN KESATUAN PENDIDIKAN ISLAM'), sekolah_kop: setting_('nama_sekolah_kop', 'SMA IT AL-ITTIHAD'), versi: CD_VERSION,
    kota: setting_('kota_laporan', 'Pekanbaru'), tahun_ajaran: setting_('tahun_ajaran', ''), kuota_eligible: +setting_('kuota_eligible_persen', 40) || 40,
    tanggal: today_(), dicetak: now_() };
}
/** Laporan satu siswa (siswa & orang tua untuk dirinya/anaknya, staf sesuai cakupannya). */
function A_laporanSiswa(p, user) {
  var s = akses_(user, p.nisn || (user.role === 'siswa' ? user.ref_id : ''), 'lihat');
  var out = infoKopSapp_();
  out.siswa = [laporanSapp_(user, s)];
  return out;
}
/** Laporan SAPP satu kelas. { rombel, daftar: true } → daftar siswa saja (cepat); { rombel, nisn: [...] } → laporan siswa-siswa itu
 *  (dipanggil bertahap oleh aplikasi, beberapa siswa sekali panggil, agar tidak terhenti batas waktu Apps Script). */
function A_laporanKelas(p, user) {
  if (['wali', 'bk', 'admin', 'pimsek'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var rombel = normRombelKode_(p.rombel);
  var list = lingkupSiswa_(user).filter(function (s) { return normRombelKode_(s.rombel) === rombel; })
    .sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
  if (!list.length) fail_('VALIDASI', 'Kelas tidak ditemukan dalam cakupan Anda');
  var out = infoKopSapp_();
  out.rombel = rombel;
  if (p.daftar) {
    out.daftar = list.map(function (s) { return { nisn: s.nisn, nama: s.nama }; });
    audit_(user, 'laporan_kelas', 'SISWA', rombel, { n: list.length });
    return out;
  }
  var pilih = null;
  if (Array.isArray(p.nisn)) {
    pilih = {};
    p.nisn.slice(0, 15).forEach(function (n) { pilih[padNisn_(n)] = 1; });
  }
  var sasaran = pilih ? list.filter(function (s) { return pilih[s.nisn]; }) : list.slice(0, 45);
  prefetchTO_(sasaran.map(function (s) { return s.nisn; }));
  out.siswa = sasaran.map(function (s) {
    try { return laporanSapp_(user, s); }
    catch (e) { return { siswa: ambilKolom_(s, ['nisn', 'nis', 'nama', 'kelas', 'rombel', 'angkatan', 'wali_kelas']), galat: String(e && e.message || e) }; }
  });
  if (!pilih) audit_(user, 'laporan_kelas', 'SISWA', rombel, { n: out.siswa.length });
  return out;
}

// ============================================================ NILAI PER MATA PELAJARAN & PSIKOGRAM (v1.5.0)
// Leger nilai rapor per semester (satu baris per siswa per semester, satu kolom per mapel) ditempel dari Excel/Google Sheets dan
// disimpan di sheet NILAI_MAPEL. Dipakai grafik "Nilai rata-rata mata pelajaran inti" di laporan SAPP, tabel nilai per mapel di
// halaman Akademik, dan (bila diminta guru BK/admin) untuk menghitung ringkasan rapor sesuai aturan SAPP sekolah:
//   1. data kelas dari semua mapel; 2. peringkat kelas menurut jumlah nilai, bila sama diurutkan PAI lalu Al-Qur'an;
//   3. data angkatan tanpa mapel yang ikut_rank_angkatan = tidak (Budaya Melayu, Al-Qur'an);
//   4. rata-rata angkatan = rata-rata kumulatif semester 1 s.d. semester itu (rata-rata dari rata-rata tiap semester); peringkat
//      angkatan menurutnya, bila sama diurutkan Matematika, Bahasa Indonesia, Bahasa Inggris;
//   5. batas eligible = kuota_eligible_persen × jumlah siswa angkatan.
// Semester sebelumnya yang belum punya leger memakai rata-rata angkatan (kumulatif) dari ringkasan rapor final semester itu.
var META_NILAI_AWAL_ = ['nisn', 'semester', 'rombel'];
var META_NILAI_AKHIR_ = ['jumlah', 'n_mapel', 'rata', 'rata_angkatan', 'sumber', 'input_oleh', 'updated_at'];
var ALIAS_MAPEL_ = {
  PAI: ['PAI', 'PAIBP', 'AGAMA', 'AGAMAISLAM', 'PENDIDIKANAGAMA', 'PENDIDIKANAGAMAISLAM', 'PENDIDIKANAGAMAISLAMDANBUDIPEKERTI'],
  QURAN: ['QURAN', 'ALQURAN', 'TAHFIDZ', 'TAHFIZ', 'TAHSIN', 'TAHFIDZALQURAN', 'TAHFIZHALQURAN'],
  PKN: ['PKN', 'PPKN', 'PANCASILA', 'PENDIDIKANPANCASILA', 'PENDIDIKANPANCASILADANKEWARGANEGARAAN', 'PENDIDIKANKEWARGANEGARAAN'],
  BIN: ['BIN', 'BI', 'BINDO', 'BINDONESIA', 'BHSINDO', 'BHSINDONESIA', 'BAHASAINDONESIA'],
  MTK: ['MTK', 'MAT', 'MATEMATIKA', 'MATEMATIKAUMUM', 'MATEMATIKAWAJIB', 'MTKUMUM', 'MTKWAJIB'],
  BING: ['BING', 'BIG', 'BINGG', 'BINGGRIS', 'BHSINGGRIS', 'BAHASAINGGRIS', 'INGGRIS', 'BAHASAINGGRISUMUM'],
  SEJ: ['SEJ', 'SEJARAH', 'SEJARAHINDONESIA', 'SEJINDO'],
  PJOK: ['PJOK', 'PENJAS', 'PENJASKES', 'PENDIDIKANJASMANI', 'PENDIDIKANJASMANIOLAHRAGADANKESEHATAN', 'OLAHRAGA'],
  SBD: ['SBD', 'SB', 'SENI', 'SENIBUDAYA', 'SENIRUPA', 'SENIMUSIK', 'SENITARI'],
  BM: ['BM', 'BMR', 'BUDAYAMELAYU', 'BUDAYAMELAYURIAU', 'MULOK', 'MUATANLOKAL'],
  BARAB: ['BARAB', 'ARAB', 'BHSARAB', 'BAHASAARAB'],
  INF: ['INF', 'TIK', 'INFORMATIKA'],
  MTL: ['MTL', 'MTKTL', 'MTKLANJUT', 'MATEMATIKATL', 'MATEMATIKALANJUT', 'MATEMATIKATINGKATLANJUT', 'MTKP', 'MTKPEMINATAN', 'MATEMATIKAPEMINATAN'],
  FIS: ['FIS', 'FISIKA'], KIM: ['KIM', 'KIMIA'], BIO: ['BIO', 'BIOLOGI'], EKO: ['EKO', 'EKONOMI'], SOS: ['SOS', 'SOSIOLOGI'], GEO: ['GEO', 'GEOGRAFI'],
  BINGL: ['BINGL', 'BINGTL', 'BINGGRISTL', 'BINGLANJUT', 'BINGGRISLANJUT', 'BAHASAINGGRISLANJUT', 'BAHASAINGGRISTINGKATLANJUT', 'BINGGRISTINGKATLANJUT', 'BINGP', 'BAHASAINGGRISPEMINATAN'],
  KWU: ['KWU', 'PKWU', 'PRAKARYA', 'KEWIRAUSAHAAN', 'PRAKARYADANKEWIRAUSAHAAN']
};
var SINGKAT_MAPEL_ = { PAI: 'PAI', QURAN: "Al-Qur'an", PKN: 'PPKn', BIN: 'Bahasa Indonesia', MTK: 'Matematika', BING: 'Bahasa Inggris', SEJ: 'Sejarah',
  PJOK: 'PJOK', SBD: 'Seni Budaya', BM: 'Budaya Melayu', BARAB: 'B. Arab', INF: 'Informatika', MTL: 'MTK TL', FIS: 'Fisika', KIM: 'Kimia',
  BIO: 'Biologi', EKO: 'Ekonomi', SOS: 'Sosiologi', GEO: 'Geografi', BINGL: 'B. Ing TL', KWU: 'Kewirausahaan' };
function kunciMapel_(v) { return String(v === null || v === undefined ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
/** MASTER_MAPEL → { ID: { id, nama, kolom, angkatan: ikut rank angkatan?, pilihan: mapel peminatan? } } menurut urutan sheet. */
function infoMapel_() {
  if (MEMO_.__infoMapel) return MEMO_.__infoMapel;
  var o = {}, urut = [];
  (master_().mapel || []).forEach(function (m) {
    var id = str_(m.mapel_id).toUpperCase();
    if (!id || o[id]) return;
    o[id] = { id: id, nama: str_(m.nama_mapel) || id, kolom: id.toLowerCase(), angkatan: String(m.ikut_rank_angkatan || 'ya').toLowerCase().trim() !== 'tidak',
      pilihan: String(m.kelompok || '').toLowerCase().indexOf('pilihan') >= 0 };
    urut.push(id);
  });
  o.__urut = urut;
  return (MEMO_.__infoMapel = o);
}
function kolomNilai_() {
  var info = infoMapel_();
  return META_NILAI_AWAL_.concat(info.__urut.map(function (id) { return info[id].kolom; })).concat(META_NILAI_AKHIR_);
}
/** Kolom tempelan → mapel_id (MASTER_MAPEL + alias yang biasa dipakai di leger). Kolom yang tidak dikenali dilaporkan. */
function petaKolomNilai_(keys) {
  var info = infoMapel_(), idx = {};
  var tambah = function (k, id) { k = kunciMapel_(k); if (k && !idx[k]) idx[k] = id; };
  info.__urut.forEach(function (id) { tambah(id, id); tambah(info[id].nama, id); (ALIAS_MAPEL_[id] || []).forEach(function (a) { tambah(a, id); }); });
  var peta = {}, abaikan = [], dipakai = {};
  keys.forEach(function (k) {
    var u = kunciMapel_(k);
    if (/^(NO|NOMOR|NOURUT|NISN|NIS|NAMA|NAMASISWA|NAMALENGKAP|NAMAPESERTADIDIK|KELAS|ROMBEL|SEMESTER|SMT|JK|LP|JENISKELAMIN|ANGKATAN)$/.test(u)) return;
    var id = idx[u];
    if (id && !dipakai[id]) { peta[k] = id; dipakai[id] = 1; } else abaikan.push(k);
  });
  return { peta: peta, abaikan: abaikan };
}
function r2n_(v) { return v === null || v === undefined || !isFinite(v) ? null : Math.round(v * 100) / 100; }
function rataArr_(a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; }
/** { ID: nilai } → jumlah, banyak mapel, rata-rata semua mapel (data kelas) dan rata-rata mapel angkatan. */
function ringkasNilai_(nilai, info) {
  var ids = Object.keys(nilai).filter(function (id) { return typeof nilai[id] === 'number' && isFinite(nilai[id]); });
  var jumlah = ids.reduce(function (s, id) { return s + nilai[id]; }, 0);
  var ang = ids.filter(function (id) { return !info[id] || info[id].angkatan; });
  var ja = ang.reduce(function (s, id) { return s + nilai[id]; }, 0);
  return { jumlah: r2n_(jumlah), n: ids.length, rata: ids.length ? r2n_(jumlah / ids.length) : null, rata_angkatan: ang.length ? r2n_(ja / ang.length) : null };
}
function nilaiDariBaris_(r, info) {
  var o = {};
  info.__urut.forEach(function (id) { var v = r[info[id].kolom]; if (typeof v === 'number' && isFinite(v)) o[id] = v; else if (typeof v === 'string' && v !== '' && numOrNull_(v) !== null) o[id] = numOrNull_(v); });
  return o;
}
function semuaSiswaIndeks_(pool) {
  var semua = { byNisn: {}, byNis: {}, byRombel: {} };
  pool.forEach(function (s) {
    s._kn = kunciNamaOrang_(s.nama);
    semua.byNisn[s.nisn] = s;
    if (s.nis) (semua.byNis[String(s.nis)] = semua.byNis[String(s.nis)] || []).push(s);
    var kr = kunciRombelBebas_(s.rombel);
    (semua.byRombel[kr] = semua.byRombel[kr] || []).push(s);
  });
  return semua;
}
/** Satu baris tempelan → siswa yang cocok (NISN / NIS / nama + kelas), atau pilihan manual dari pratinjau. */
function cocokBarisImpor_(o, pool, semua, S, pil) {
  var hasil = cocokkanSiswaRek_(o, pool, semua, S);
  var r = { cocok: hasil.cocok || null, calon: hasil.calon || [], galat: '' };
  if (pil === '' || pil === '-') { r.cocok = null; r.dilewati = true; return r; }
  if (pil) {
    var ps = semua.byNisn[padNisn_(pil)];
    if (!ps) r.galat = 'Siswa pilihan tidak ditemukan';
    else r.cocok = { nisn: ps.nisn, nama: ps.nama, rombel: ps.rombel, cara: 'dipilih' };
  }
  if (!r.cocok && !r.galat) r.galat = hasil.galat || hasil.ragu || 'Siswa tidak ditemukan — pilih dari daftar';
  return r;
}
/** Tulis ulang baris lama sekaligus (satu kali tulis) dan tambahkan baris baru di bawahnya. Teks tanggal/NISN tetap teks. */
function tulisBarisMassal_(name, H, sh, vals, tambahan, last) {
  tandaiTulis_(name);
  if (vals.length) {
    vals = vals.map(function (line) { return line.map(function (v, i) { v = v instanceof Date ? nv_(H[i], v) : v; return typeof v === 'string' && v.charAt(0) !== "'" ? cellVal_(H[i], v) : v; }); });
    sh.getRange(2, 1, vals.length, H.length).setValues(vals);
  }
  if (tambahan.length) {
    cukupkanBaris_(sh, Math.max(last, 1) + tambahan.length);
    sh.getRange(Math.max(last, 1) + 1, 1, tambahan.length, H.length).setValues(tambahan);
  }
}

function A_imporNilai(p, user) {
  if (['wali', 'bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var mode = modeImpor_(p), rows = baris_(p, 2000), semUmum = numOrNull_(p.semester);
  var keys = {};
  rows.forEach(function (r) { Object.keys(r).forEach(function (k) { keys[String(k)] = 1; }); });
  var pk = petaKolomNilai_(Object.keys(keys)), peta = pk.peta, info = infoMapel_();
  if (!Object.keys(peta).length) fail_('VALIDASI', 'Kolom mata pelajaran tidak ditemukan. Baris judul harus berisi nama mapel, misalnya "PAI", "Bahasa Indonesia", "Matematika".');
  if (!keys.nisn && !keys.nis && !keys.nama) fail_('VALIDASI', 'Kolom NISN, NIS, atau Nama siswa tidak ditemukan.');
  if (!keys.semester && !(semUmum >= 1 && semUmum <= 6)) fail_('VALIDASI', 'Pilih semester (1–6) atau sertakan kolom Semester.');
  var S = idx_('SISWA', 'nisn'), pool = lingkupSiswa_(user), semua = semuaSiswaIndeks_(pool);
  var pilih = p.pilih && typeof p.pilih === 'object' ? p.pilih : {};
  var lama = {};
  (barisAman_('NILAI_MAPEL') || []).forEach(function (r) { lama[r.nisn + '|' + (+r.semester)] = r; });
  var out = [], terakhir = {}, sumber = str_(p.sumber, 120) || ('leger nilai ' + today_());
  rows.forEach(function (r, i) {
    var o = { baris: i + 1, nisn: nisnImpor_(r.nisn), nis: str_(r.nis), nama: str_(r.nama || r.nama_siswa), rombel: str_(r.rombel || r.kelas),
      semester: r.semester !== undefined && str_(r.semester) !== '' ? numOrNull_(String(r.semester).replace(/[^\d.,]/g, '')) : semUmum };
    var err = [], nilai = {};
    Object.keys(peta).forEach(function (k) {
      var teks = str_(r[k]);
      if (teks === '' || teks === '-') return;
      var v = numOrNull_(teks);
      if (v === null || v < 0 || v > 100) err.push((info[peta[k]] || {}).nama + ' "' + teks + '" bukan nilai 0–100');
      else nilai[peta[k]] = v;
    });
    if (!(o.semester >= 1 && o.semester <= 6 && Math.round(o.semester) === o.semester)) err.push('Semester harus 1–6');
    if (!Object.keys(nilai).length) err.push('Tidak ada nilai mapel');
    var m = cocokBarisImpor_(o, pool, semua, S, pilih[String(i)]);
    o.cocok = m.cocok; o.calon = m.calon; o.dilewati = !!m.dilewati;
    if (m.galat && !o.dilewati) err.push(m.galat);
    o.nilai = nilai;
    var rk = ringkasNilai_(nilai, info);
    o.n_mapel = rk.n; o.jumlah = rk.jumlah; o.rata = rk.rata; o.rata_angkatan = rk.rata_angkatan;
    o.galat = err.join('; ');
    if (o.cocok && !o.galat) {
      var key = o.cocok.nisn + '|' + o.semester;
      o.status = lama[key] ? 'ubah' : 'baru';
      if (terakhir[key] !== undefined) out[terakhir[key]].galat = 'Digantikan baris ' + o.baris + ' (siswa & semester sama)';
      terakhir[key] = out.length;
    }
    out.push(o);
  });
  var ring = ringkasImpor_(out);
  ring.kolom = Object.keys(peta).map(function (k) { return { kolom: k, mapel: peta[k], nama: (info[peta[k]] || {}).nama }; });
  ring.abaikan = pk.abaikan;
  ring.baru = out.filter(function (o) { return !o.galat && o.status === 'baru'; }).length;
  ring.ubah = out.filter(function (o) { return !o.galat && o.status === 'ubah'; }).length;
  if (mode === 'pratinjau') return ring;
  var simpan = out.filter(function (o) { return !o.galat && o.cocok; });
  if (!simpan.length) fail_('VALIDASI', 'Tidak ada baris yang valid');
  var now = now_(), kolom = kolomNilai_();
  withLock_(function () {
    pastikanSheet_('NILAI_MAPEL', kolom);
    pastikanKolom_('NILAI_MAPEL', kolom);
    invalidate_('NILAI_MAPEL');
    var t = table_('NILAI_MAPEL'), H = t.header, sh = t.sheet, last = sh.getLastRow();
    var vals = last > 1 ? sh.getRange(2, 1, last - 1, H.length).getValues() : [];
    var iN = H.indexOf('nisn'), iS = H.indexOf('semester'), pos = {};
    vals.forEach(function (row, i) { var n = padNisn_(row[iN]); if (n) pos[n + '|' + (+row[iS])] = i; });
    var tambahan = [], posBaru = {};
    simpan.forEach(function (o) {
      var key = o.cocok.nisn + '|' + o.semester, ada = pos[key] !== undefined ? vals[pos[key]] : (posBaru[key] !== undefined ? tambahan[posBaru[key]] : null);
      var obj = {};
      if (ada) H.forEach(function (h, j) { if (h) obj[h] = nv_(h, ada[j]); });
      // nilai yang ditempel menimpa nilai mapel yang sama; mapel lain di baris lama tetap (leger bisa ditempel per bagian)
      Object.keys(o.nilai).forEach(function (id) { obj[info[id].kolom] = o.nilai[id]; });
      var gab = nilaiDariBaris_(obj, info), rk = ringkasNilai_(gab, info);
      var kr = o.rombel ? kunciRombelBebas_(o.rombel) : '';
      obj.nisn = o.cocok.nisn; obj.semester = o.semester; obj.rombel = (kr && /^(X|XI|XII) \d+$/.test(kr) ? kr : '') || obj.rombel || o.cocok.rombel;
      obj.jumlah = rk.jumlah; obj.n_mapel = rk.n; obj.rata = rk.rata === null ? '' : rk.rata; obj.rata_angkatan = rk.rata_angkatan === null ? '' : rk.rata_angkatan;
      obj.sumber = sumber; obj.input_oleh = user.user_id; obj.updated_at = now;
      var baris = H.map(function (h) { return obj[h] === undefined || obj[h] === null ? '' : (typeof obj[h] === 'number' ? obj[h] : cellVal_(h, obj[h])); });
      if (pos[key] !== undefined) vals[pos[key]] = baris;
      else if (posBaru[key] !== undefined) tambahan[posBaru[key]] = baris;
      else { posBaru[key] = tambahan.length; tambahan.push(baris); }
    });
    tulisBarisMassal_('NILAI_MAPEL', H, sh, vals, tambahan, last);
    invalidate_('NILAI_MAPEL');
  });
  audit_(user, 'impor_nilai_mapel', 'NILAI_MAPEL', '', { disimpan: simpan.length, baru: ring.baru, ubah: ring.ubah });
  return { disimpan: simpan.length, baru: ring.baru, ubah: ring.ubah, galat: ring.galat };
}

/** Ringkasan rapor semester `sem` dihitung dari NILAI_MAPEL untuk satu/semua angkatan (lihat aturan di atas). */
function hitungRingkasanNilai_(sem, angFilter) {
  var info = infoMapel_(), kuota = +setting_('kuota_eligible_persen', 40) || 40;
  var S = idx_('SISWA', 'nisn'), per = {};
  (barisAman_('NILAI_MAPEL') || []).forEach(function (r) {
    if (!r.nisn || !S[r.nisn]) return;
    (per[r.nisn] = per[r.nisn] || {})[+r.semester] = r;
  });
  var lamaFinal = {}, kumLama = {};
  rows_('RINGKASAN_RAPOR').forEach(function (r) {
    if (!raporAktif_(r)) return;
    lamaFinal[r.nisn + '|' + (+r.semester)] = r;
    if (numOrNull_(r.rata_angkatan) !== null) kumLama[r.nisn + '|' + (+r.semester)] = numOrNull_(r.rata_angkatan);
  });
  var data = Object.keys(per).filter(function (n) { return per[n][sem] && (!angFilter || S[n].angkatan === angFilter); }).map(function (n) {
    var s = S[n], row = per[n][sem], nil = nilaiDariBaris_(row, info), rk = ringkasNilai_(nil, info);
    // ra = rata-rata angkatan tiap semester; bila semester k belum punya leger, rata-rata kumulatif dari rapor final semester k
    // mewakili semester 1..k (diisi k kali), sehingga rata-rata ra tetap rata-rata kumulatif
    var ra = [], kum = { MTK: [], BIN: [], BING: [] }, dariRapor = 0;
    for (var k = 1; k <= sem; k++) {
      var rr = per[n][k];
      if (rr) {
        var nk = nilaiDariBaris_(rr, info), rkk = ringkasNilai_(nk, info);
        if (rkk.rata_angkatan !== null) ra.push(rkk.rata_angkatan);
        ['MTK', 'BIN', 'BING'].forEach(function (id) { if (nk[id] !== undefined) kum[id].push(nk[id]); });
      } else if (kumLama[n + '|' + k] !== undefined) {
        ra = [];
        for (var q = 0; q < k; q++) ra.push(kumLama[n + '|' + k]);
        dariRapor++;
      }
    }
    var kr = kunciRombelBebas_(str_(row.rombel) || s.rombel);
    var kumulatif = r2n_(rataArr_(ra));
    return { nisn: n, nama: s.nama, rombel: kr, angkatan: s.angkatan || '', jumlah_nilai: rk.jumlah, n_mapel: rk.n, rata_kelas: rk.rata,
      rata_angkatan: kumulatif, rata_angkatan_semester: rk.rata_angkatan, kumulatif: kumulatif, semester_kumulatif: ra.length, dari_rapor: dariRapor,
      _pai: nil.PAI === undefined ? -1 : nil.PAI, _quran: nil.QURAN === undefined ? -1 : nil.QURAN,
      _mtk: rataArr_(kum.MTK), _bin: rataArr_(kum.BIN), _bing: rataArr_(kum.BING) };
  });
  // peringkat kompetisi: nilai yang sama persis pada semua kunci urutan mendapat peringkat yang sama
  var beriPeringkat = function (list, kunciFn, field, nField) {
    list.sort(function (a, b) {
      var ka = kunciFn(a), kb = kunciFn(b);
      for (var i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
      return a.nama < b.nama ? -1 : 1;
    });
    list.forEach(function (x, i) {
      var sebelum = list[i - 1];
      x[field] = sebelum && kunciFn(sebelum).join('|') === kunciFn(x).join('|') ? sebelum[field] : i + 1;
      x[nField] = list.length;
    });
  };
  var perKelas = {}, perAng = {};
  data.forEach(function (x) { (perKelas[x.rombel] = perKelas[x.rombel] || []).push(x); (perAng[x.angkatan] = perAng[x.angkatan] || []).push(x); });
  Object.keys(perKelas).forEach(function (k) { beriPeringkat(perKelas[k], function (x) { return [x.jumlah_nilai || 0, x._pai, x._quran]; }, 'rank_kelas', 'n_kelas'); });
  Object.keys(perAng).forEach(function (k) {
    beriPeringkat(perAng[k], function (x) { return [x.kumulatif === null ? -1 : x.kumulatif, x._mtk === null ? -1 : x._mtk, x._bin === null ? -1 : x._bin, x._bing === null ? -1 : x._bing]; }, 'rank_angkatan', 'n_angkatan');
    perAng[k].forEach(function (x) { x.batas_eligible = Math.round(kuota / 100 * x.n_angkatan); });
  });
  // cakupan per angkatan: berapa siswa aktif yang sudah punya nilai semester ini (peringkat angkatan hanya sahih bila lengkap)
  var aktifPerAng = {};
  rows_('SISWA').forEach(function (s) { if ((s.status === 'aktif' || !s.status) && s.angkatan) aktifPerAng[s.angkatan] = (aktifPerAng[s.angkatan] || 0) + 1; });
  var cakupan = Object.keys(perAng).sort().map(function (k) { return { angkatan: k, dengan_nilai: perAng[k].length, aktif: aktifPerAng[k] || 0, kelas: Object.keys(perKelas).filter(function (kk) { return perKelas[kk].some(function (x) { return x.angkatan === k; }); }).sort() }; });
  var KOL = ['jumlah_nilai', 'rata_kelas', 'rank_kelas', 'n_kelas', 'rata_angkatan', 'rank_angkatan', 'n_angkatan', 'batas_eligible'];
  data.sort(function (a, b) { return a.rombel === b.rombel ? (a.rank_kelas || 0) - (b.rank_kelas || 0) : (a.rombel < b.rombel ? -1 : 1); });
  data.forEach(function (x) {
    var lm = lamaFinal[x.nisn + '|' + sem];
    x.beda = lm ? KOL.filter(function (k) { var a = numOrNull_(lm[k]), b = numOrNull_(x[k]); return a !== null && b !== null && Math.abs(a - b) > (/rata/.test(k) ? 0.011 : 0); }) : [];
    x.ada_final = !!lm;
    delete x._pai; delete x._quran; delete x._mtk; delete x._bin; delete x._bing;
  });
  return { semester: sem, baris: data, cakupan: cakupan, kuota: kuota };
}
function A_hitungRingkasanNilai(p, user) {
  if (['bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var mode = modeImpor_(p), sem = numOrNull_(p.semester), ang = str_(p.angkatan, 20);
  if (!(sem >= 1 && sem <= 6 && Math.round(sem) === sem)) fail_('VALIDASI', 'Pilih semester 1–6');
  var h = hitungRingkasanNilai_(sem, ang);
  if (mode === 'pratinjau') return h;
  if (!h.baris.length) fail_('VALIDASI', 'Belum ada nilai per mapel untuk semester ' + sem + (ang ? ' angkatan ' + ang : ''));
  var KOL = ['jumlah_nilai', 'rata_kelas', 'rank_kelas', 'n_kelas', 'rata_angkatan', 'rank_angkatan', 'n_angkatan', 'batas_eligible'];
  var sumber = 'hitung dari nilai per mapel ' + today_() + ' (' + user.nama + ')';
  withLock_(function () {
    invalidate_('RINGKASAN_RAPOR');
    var draf = {};
    rows_('RINGKASAN_RAPOR').forEach(function (r) { if (r.status === 'draft') draf[r.nisn + '|' + (+r.semester)] = r; });
    var baru = [];
    h.baris.forEach(function (x) {
      var rec = { nisn: x.nisn, semester: sem, sumber: str_(sumber, 150), status: 'draft' };
      KOL.forEach(function (k) { rec[k] = x[k] === null || x[k] === undefined ? '' : x[k]; });
      var d = draf[x.nisn + '|' + sem];
      if (d) update_('RINGKASAN_RAPOR', d, rec); else baru.push(rec);
    });
    append_('RINGKASAN_RAPOR', baru);
  });
  audit_(user, 'hitung_ringkasan_nilai', 'RINGKASAN_RAPOR', 'smt ' + sem + (ang ? ' ' + ang : ''), { siswa: h.baris.length });
  return { disimpan: h.baris.length, draf: drafRapor_(user), cakupan: h.cakupan };
}
/** Nilai per mapel seorang siswa: per semester, rata-rata per mapel, dan mapel inti (Matematika, B. Indonesia, B. Inggris +
 *  mapel peminatan) untuk grafik laporan SAPP. */
function nilaiMapelSiswa_(nisn, psiko) {
  var rows = barisAman_('NILAI_MAPEL');
  if (!rows) return null;
  rows = rows.filter(function (r) { return r.nisn === nisn; }).sort(function (a, b) { return (+a.semester || 0) - (+b.semester || 0); });
  if (!rows.length) return null;
  var info = infoMapel_(), kumpul = {};
  var semester = rows.map(function (r) {
    var nil = nilaiDariBaris_(r, info), rk = ringkasNilai_(nil, info);
    Object.keys(nil).forEach(function (id) { (kumpul[id] = kumpul[id] || []).push(nil[id]); });
    return { semester: +r.semester, rombel: str_(r.rombel), nilai: nil, jumlah: rk.jumlah, n_mapel: rk.n, rata: rk.rata, rata_angkatan: rk.rata_angkatan };
  });
  var rata = {};
  Object.keys(kumpul).forEach(function (id) { rata[id] = r2n_(rataArr_(kumpul[id])); });
  // mapel peminatan: dari psikometri (mapel_peminatan), selain itu mapel kelompok "pilihan" yang punya nilai
  var idxNama = {};
  info.__urut.forEach(function (id) { idxNama[kunciMapel_(info[id].nama)] = id; idxNama[kunciMapel_(id)] = id; (ALIAS_MAPEL_[id] || []).forEach(function (a) { if (!idxNama[a]) idxNama[a] = id; }); });
  var pem = [];
  String((psiko && psiko.mapel_peminatan) || '').split(/[,;|\n]+/).forEach(function (x) { var id = idxNama[kunciMapel_(x)]; if (id && pem.indexOf(id) < 0 && ['MTK', 'BIN', 'BING'].indexOf(id) < 0) pem.push(id); });
  if (!pem.length) pem = info.__urut.filter(function (id) { return info[id].pilihan && rata[id] !== undefined; });
  var inti = ['MTK', 'BIN', 'BING'].concat(pem).filter(function (id) { return rata[id] !== undefined && rata[id] !== null; })
    .map(function (id) { return { id: id, nama: info[id].nama, singkat: SINGKAT_MAPEL_[id] || info[id].nama, rata: rata[id] }; });
  var mapel = info.__urut.filter(function (id) { return kumpul[id]; }).map(function (id) { return { id: id, nama: info[id].nama, singkat: SINGKAT_MAPEL_[id] || info[id].nama, angkatan: info[id].angkatan }; });
  return { semester: semester, rata: rata, inti: inti, mapel: mapel };
}

// ---- psikogram (aspek kemampuan berpikir, kepribadian, sikap kerja; skala 1–6) — data psikotes sekolah
var ASPEK_PSIKO_ = {
  berpikir: [['bp_taraf_kecerdasan', 'Taraf Kecerdasan', ['TARAFKECERDASAN', 'KECERDASAN', 'TK']], ['bp_daya_tangkap', 'Daya Tangkap', ['DAYATANGKAP']], ['bp_konsep', 'Konsep', ['KONSEP', 'BERPIKIRKONSEPTUAL']],
    ['bp_kritis', 'Kritis', ['KRITIS', 'BERPIKIRKRITIS']], ['bp_analisa', 'Analisa', ['ANALISA', 'ANALISIS', 'BERPIKIRANALITIS']], ['bp_solusi', 'Solusi', ['SOLUSI', 'PEMECAHANMASALAH']],
    ['bp_logika', 'Logika', ['LOGIKA', 'LOGIKABERPIKIR']], ['bp_ruang', 'Ruang', ['RUANG', 'DAYARUANG', 'SPASIALRUANG']], ['bp_ingat', 'Ingat', ['INGAT', 'DAYAINGAT', 'MEMORI']],
    ['bp_fleksibel', 'Fleksibel', ['FLEKSIBEL', 'FLEKSIBILITAS', 'FLEKSIBILITASBERPIKIR']]],
  kepribadian: [['kp_sosial', 'Sosial', ['SOSIAL', 'HUBUNGANSOSIAL']], ['kp_adaptasi', 'Adaptasi', ['ADAPTASI', 'PENYESUAIANDIRI']], ['kp_pd', 'PD', ['PD', 'PERCAYADIRI', 'KEPERCAYAANDIRI']],
    ['kp_emosi', 'Emosi', ['EMOSI', 'STABILITASEMOSI', 'KESTABILANEMOSI']], ['kp_mandiri', 'Mandiri', ['MANDIRI', 'KEMANDIRIAN']]],
  sikap_kerja: [['sk_prestasi', 'Prestasi', ['PRESTASI', 'DORONGANBERPRESTASI', 'MOTIVASIBERPRESTASI']], ['sk_tekun', 'Tekun', ['TEKUN', 'KETEKUNAN']], ['sk_manajemen', 'Manajemen', ['MANAJEMEN', 'MANAJEMENDIRI', 'MANAJEMENWAKTU']],
    ['sk_tanggung_jawab', 'TanggungJawab', ['TANGGUNGJAWAB']], ['sk_produktif', 'Produktif', ['PRODUKTIF', 'PRODUKTIVITAS']], ['sk_cara_kerja', 'CaraKerja', ['CARAKERJA', 'SISTEMATIKAKERJA']]]
};
function kolomAspekPsiko_() { var o = []; Object.keys(ASPEK_PSIKO_).forEach(function (g) { ASPEK_PSIKO_[g].forEach(function (a) { o.push(a[0]); }); }); return o; }
var KOLOM_PSIKO_LAIN_ = { kategori_iq: ['KATEGORIIQ', 'KATEGORI', 'KATEGORISKORIQ', 'KLASIFIKASIIQ'], peminatan: ['PEMINATAN', 'KELASPEMINATAN', 'REKOMENDASIPEMINATAN', 'PAKET'],
  rekom_teks: ['REKOMTEKS', 'REKOMENDASI', 'REKOMENDASIJURUSAN', 'REKOMENDASIPRODI', 'PROGRAMSTUDI', 'PROGRAMSTUDIUNIVERSITAS', 'REKOMENDASIPSIKOMETRI', 'JURUSAN'],
  mbti: ['MBTI', 'TIPEKEPRIBADIAN'], kode_riasec: ['KODERIASEC', 'RIASEC', 'KODEMINAT'], iq_1: ['IQ', 'SKORIQ', 'IQ1'] };
function petaKolomPsiko_(keys) {
  var idx = {};
  Object.keys(ASPEK_PSIKO_).forEach(function (g) { ASPEK_PSIKO_[g].forEach(function (a) { idx[kunciMapel_(a[0])] = a[0]; idx[kunciMapel_(a[1])] = a[0]; a[2].forEach(function (x) { if (!idx[x]) idx[x] = a[0]; }); }); });
  Object.keys(KOLOM_PSIKO_LAIN_).forEach(function (k) { idx[kunciMapel_(k)] = k; KOLOM_PSIKO_LAIN_[k].forEach(function (x) { if (!idx[x]) idx[x] = k; }); });
  var peta = {}, abaikan = [], dipakai = {};
  keys.forEach(function (k) {
    var u = kunciMapel_(k);
    if (/^(NO|NOMOR|NISN|NIS|NAMA|NAMASISWA|NAMALENGKAP|KELAS|ROMBEL|TANGGAL|TGL|JK)$/.test(u)) return;
    var f = idx[u];
    if (f && !dipakai[f]) { peta[k] = f; dipakai[f] = 1; } else abaikan.push(k);
  });
  return { peta: peta, abaikan: abaikan };
}
function A_imporPsikometri(p, user) {
  if (['bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var mode = modeImpor_(p), rows = baris_(p, 1500);
  var keys = {};
  rows.forEach(function (r) { Object.keys(r).forEach(function (k) { keys[String(k)] = 1; }); });
  var pk = petaKolomPsiko_(Object.keys(keys)), peta = pk.peta, aspek = kolomAspekPsiko_();
  if (!Object.keys(peta).length) fail_('VALIDASI', 'Kolom psikometri tidak ditemukan. Beri judul kolom sesuai aspek, misalnya "Taraf Kecerdasan", "Daya Tangkap", "Sosial", "Tekun".');
  if (!keys.nisn && !keys.nis && !keys.nama) fail_('VALIDASI', 'Kolom NISN, NIS, atau Nama siswa tidak ditemukan.');
  var S = idx_('SISWA', 'nisn'), pool = lingkupSiswa_(user), semua = semuaSiswaIndeks_(pool);
  var pilih = p.pilih && typeof p.pilih === 'object' ? p.pilih : {};
  var out = [], terakhir = {}, tgl = isoDate_(p.tanggal) || today_();
  rows.forEach(function (r, i) {
    var o = { baris: i + 1, nisn: nisnImpor_(r.nisn), nis: str_(r.nis), nama: str_(r.nama || r.nama_siswa), rombel: str_(r.rombel || r.kelas) }, err = [], data = {};
    Object.keys(peta).forEach(function (k) {
      var f = peta[k], teks = str_(r[k]);
      if (teks === '' || teks === '-' || /^#N\/?A$/i.test(teks)) return;
      if (aspek.indexOf(f) >= 0) {
        var v = numOrNull_(teks);
        if (v === null || v < 0 || v > 6) err.push(k + ' "' + teks + '" harus 0–6'); else data[f] = v;
      } else if (f === 'iq_1') {
        var q = numOrNull_(teks);
        if (q === null || q < 40 || q > 200) err.push('IQ "' + teks + '" harus 40–200'); else data[f] = q;
      } else if (f === 'mbti') {
        var mb = teks.toUpperCase();
        if (!/^[EI][SN][TF][JP]$/.test(mb)) err.push('MBTI "' + teks + '" tidak dikenali'); else data[f] = mb;
      } else if (f === 'kode_riasec') {
        var kr = teks.toUpperCase().replace(/[^RIASEC]/g, '').slice(0, 3);
        if (kr.length !== 3) err.push('Kode RIASEC "' + teks + '" harus 3 huruf'); else data[f] = kr;
      } else data[f] = str_(teks, 200);
    });
    if (!Object.keys(data).length) err.push('Tidak ada isian psikometri');
    var m = cocokBarisImpor_(o, pool, semua, S, pilih[String(i)]);
    o.cocok = m.cocok; o.calon = m.calon; o.dilewati = !!m.dilewati;
    if (m.galat && !o.dilewati) err.push(m.galat);
    o.data = data; o.n_aspek = Object.keys(data).filter(function (k) { return aspek.indexOf(k) >= 0; }).length;
    o.galat = err.join('; ');
    if (o.cocok && !o.galat) {
      if (terakhir[o.cocok.nisn] !== undefined) out[terakhir[o.cocok.nisn]].galat = 'Digantikan baris ' + o.baris + ' (siswa yang sama)';
      terakhir[o.cocok.nisn] = out.length;
    }
    out.push(o);
  });
  var ring = ringkasImpor_(out);
  ring.kolom = Object.keys(peta).map(function (k) { return { kolom: k, isian: peta[k] }; });
  ring.abaikan = pk.abaikan;
  if (mode === 'pratinjau') return ring;
  var simpan = out.filter(function (o) { return !o.galat && o.cocok; });
  if (!simpan.length) fail_('VALIDASI', 'Tidak ada baris yang valid');
  var kolomPerlu = ['nisn', 'tanggal'].concat(aspek).concat(['kategori_iq', 'peminatan', 'rekom_teks', 'mbti', 'kode_riasec', 'iq_1', 'sumber']);
  withLock_(function () {
    pastikanKolom_('PSIKOMETRI', kolomPerlu);
    invalidate_('PSIKOMETRI');
    var t = table_('PSIKOMETRI'), H = t.header, sh = t.sheet, last = sh.getLastRow();
    var vals = last > 1 ? sh.getRange(2, 1, last - 1, H.length).getValues() : [];
    var iN = H.indexOf('nisn'), pos = {};
    vals.forEach(function (row, i) { var n = padNisn_(row[iN]); if (n) pos[n] = i; });   // baris terakhir per siswa = yang berlaku
    var tambahan = [];
    simpan.forEach(function (o) {
      var rec = {};
      Object.keys(o.data).forEach(function (k) { rec[k] = o.data[k]; });
      rec.tanggal = tgl; rec.sumber = 'impor psikotes (' + user.nama + ')';
      if (pos[o.cocok.nisn] !== undefined) {
        var row = vals[pos[o.cocok.nisn]];
        H.forEach(function (h, j) { if (rec[h] !== undefined) row[j] = typeof rec[h] === 'number' ? rec[h] : cellVal_(h, rec[h]); });
      } else {
        rec.nisn = o.cocok.nisn;
        tambahan.push(H.map(function (h) { return rec[h] === undefined ? '' : (typeof rec[h] === 'number' ? rec[h] : cellVal_(h, rec[h])); }));
      }
    });
    tulisBarisMassal_('PSIKOMETRI', H, sh, vals, tambahan, last);
    invalidate_('PSIKOMETRI');
  });
  audit_(user, 'impor_psikometri', 'PSIKOMETRI', '', { disimpan: simpan.length });
  var h = hitungUlangSebagian_(simpan.map(function (o) { return o.cocok.nisn; }));
  return { disimpan: simpan.length, galat: ring.galat, hitung: h };
}

// ============================================================ ISIAN GURU BK: TABEL PSIKOTES & NARASI REKOMENDASI (v1.5.1)
// Guru BK mengisi hasil psikotes menyeluruh seluruh siswa satu kelas dalam satu tabel (seperti spreadsheet: ketik, pindah sel,
// tempel blok dari Excel), dan menulis rekomendasi berupa narasi paragraf tentang perkembangan ananda. Keduanya tercetak di
// laporan SAPP: psikotes di bagian PSIKOMETRI (grafik + tabel rincian), narasi di bagian REKOMENDASI.
var ANGKA_PSIKOTES_ = { iq_1: [40, 200, 'Skor IQ'], r: [0, 100, 'Realistic (R)'], i: [0, 100, 'Investigative (I)'], a: [0, 100, 'Artistic (A)'],
  s: [0, 100, 'Social (S)'], e: [0, 100, 'Enterprising (E)'], c: [0, 100, 'Conventional (C)'], verbal: [0, 100, 'Verbal'], numerik: [0, 100, 'Numerik'],
  logika: [0, 100, 'Logika'], spasial: [0, 100, 'Spasial'] };
var TEKS_PSIKOTES_ = { kategori_iq: 60, peminatan: 60, rekom_teks: 200 };
function labelAspekPsiko_(k) {
  var l = k;
  Object.keys(ASPEK_PSIKO_).forEach(function (g) { ASPEK_PSIKO_[g].forEach(function (a) { if (a[0] === k) l = a[1]; }); });
  return l;
}
/** Kolom tabel psikotes (urutan tampilan): kecerdasan, 21 aspek psikogram, minat RIASEC, bakat, MBTI, rekomendasi psikotes. */
function kolomPsikotes_() {
  return ['iq_1', 'kategori_iq'].concat(kolomAspekPsiko_()).concat(['r', 'i', 'a', 's', 'e', 'c', 'kode_riasec', 'verbal', 'numerik', 'logika', 'spasial', 'mbti', 'peminatan', 'rekom_teks']);
}
/** Isian satu siswa dari tabel psikotes → { patch, galat }. Sel yang dikosongkan menghapus nilai lama; kunci lain diabaikan. */
function bersihPsikotes_(d) {
  var patch = {}, galat = [], aspek = kolomAspekPsiko_();
  Object.keys(d || {}).forEach(function (k) {
    var teks = str_(d[k]);
    if (aspek.indexOf(k) >= 0 || ANGKA_PSIKOTES_[k]) {
      if (teks === '' || teks === '-') { patch[k] = ''; return; }
      var v = numOrNull_(teks), b = aspek.indexOf(k) >= 0 ? [0, 6, labelAspekPsiko_(k)] : ANGKA_PSIKOTES_[k];
      if (v === null || v < b[0] || v > b[1]) galat.push(b[2] + ' "' + teks + '" harus ' + b[0] + '–' + b[1]); else patch[k] = v;
    } else if (TEKS_PSIKOTES_[k]) patch[k] = str_(teks, TEKS_PSIKOTES_[k]);
    else if (k === 'mbti') {
      var mb = teks.toUpperCase();
      if (mb && !/^[EI][SN][TF][JP]$/.test(mb)) galat.push('MBTI "' + teks + '" harus 4 huruf, misalnya INTJ'); else patch.mbti = mb;
    } else if (k === 'kode_riasec') {
      var kr = teks.toUpperCase().replace(/[^A-Z]/g, '');
      if (kr && !/^[RIASEC]{3}$/.test(kr)) galat.push('Kode RIASEC "' + teks + '" harus 3 huruf dari R, I, A, S, E, C'); else patch.kode_riasec = kr;
    }
  });
  return { patch: patch, galat: galat };
}
/** Kelas dalam cakupan pengguna (untuk pilihan kelas) dan kelas terpilih. */
function kelasIsianBk_(user, rombel) {
  var pool = lingkupSiswa_(user), n = {};
  pool.forEach(function (s) { n[s.rombel] = (n[s.rombel] || 0) + 1; });
  var daftar = Object.keys(n).sort(), r = normRombelKode_(rombel);
  if (!n[r]) r = daftar[0] || '';
  return { rombel: r, rombel_list: daftar.map(function (k) { return { rombel: k, n: n[k] }; }),
    siswa: pool.filter(function (s) { return s.rombel === r; }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; }) };
}
function dataPsikotes_(r) {
  var o = {};
  kolomPsikotes_().forEach(function (k) { var v = r ? r[k] : ''; o[k] = v === undefined || v === null ? '' : v; });
  return o;
}
function A_psikotesKelas(p, user) {
  if (['bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var k = kelasIsianBk_(user, p.rombel), PS = {};
  (barisAman_('PSIKOMETRI') || []).forEach(function (r) { PS[r.nisn] = r; });   // baris terakhir per siswa = yang berlaku
  return { rombel: k.rombel, rombel_list: k.rombel_list, kolom: kolomPsikotes_(),
    siswa: k.siswa.map(function (s) { var r = PS[s.nisn]; return { nisn: s.nisn, nis: s.nis, nama: s.nama, data: dataPsikotes_(r), tanggal: r ? str_(r.tanggal) : '', sumber: r ? str_(r.sumber) : '' }; }) };
}
/** rows: [{ nisn, data: { kolom: nilai } }] — hanya sel yang berubah. Baris yang valid disimpan sekaligus; yang galat dikembalikan. */
function A_simpanPsikotes(p, user) {
  if (['bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var rows = Array.isArray(p.rows) ? p.rows : [];
  if (!rows.length) fail_('VALIDASI', 'Belum ada perubahan untuk disimpan');
  if (rows.length > 400) fail_('VALIDASI', 'Maksimal 400 siswa sekali simpan');
  var tgl = isoDate_(p.tanggal) || today_();
  if (tgl > today_()) fail_('VALIDASI', 'Tanggal psikotes tidak boleh di masa depan');
  var boleh = {};
  lingkupSiswa_(user).forEach(function (s) { boleh[s.nisn] = s; });
  var siap = [], galat = [], dobel = {};
  rows.forEach(function (r) {
    var n = padNisn_(r && r.nisn);
    if (!boleh[n]) { galat.push({ nisn: n, pesan: 'Siswa tidak ditemukan atau bukan siswa aktif dalam cakupan Anda' }); return; }
    if (dobel[n]) { galat.push({ nisn: n, nama: boleh[n].nama, pesan: 'Siswa ini dikirim dua kali' }); return; }
    dobel[n] = 1;
    var b = bersihPsikotes_(r.data);
    if (b.galat.length) { galat.push({ nisn: n, nama: boleh[n].nama, pesan: b.galat.join('; ') }); return; }
    if (Object.keys(b.patch).length) siap.push({ nisn: n, patch: b.patch });
  });
  if (!siap.length) return { disimpan: 0, galat: galat, siswa: [] };
  var enam = ['r', 'i', 'a', 's', 'e', 'c'], kolom = kolomPsikotes_();
  withLock_(function () {
    pastikanKolom_('PSIKOMETRI', ['nisn', 'tanggal', 'sumber'].concat(kolom));
    invalidate_('PSIKOMETRI');
    var t = table_('PSIKOMETRI'), H = t.header, sh = t.sheet, last = sh.getLastRow();
    var vals = last > 1 ? sh.getRange(2, 1, last - 1, H.length).getValues() : [];
    var col = {}, pos = {};
    H.forEach(function (h, j) { col[h] = j; });
    vals.forEach(function (row, i) { var n = padNisn_(row[col.nisn]); if (n) pos[n] = i; });   // baris terakhir per siswa
    var tambahan = [];
    siap.forEach(function (o) {
      var lama = pos[o.nisn] !== undefined ? vals[pos[o.nisn]] : null, rec = {};
      Object.keys(o.patch).forEach(function (k) { rec[k] = o.patch[k]; });
      // kode RIASEC otomatis dari enam skor minat (3 tertinggi) bila skor minat diubah dan kodenya tidak diisi sendiri
      if (o.patch.kode_riasec === undefined && enam.some(function (k) { return o.patch[k] !== undefined; })) {
        var nilai = function (k) { var v = o.patch[k] !== undefined ? o.patch[k] : (lama ? lama[col[k]] : ''); return v === '' || v === null || v === undefined ? null : +v; };
        var lengkap = enam.every(function (k) { var v = nilai(k); return v !== null && isFinite(v); });
        if (lengkap) rec.kode_riasec = enam.slice().sort(function (x, y) { return nilai(y) - nilai(x); }).slice(0, 3).join('').toUpperCase();
      }
      rec.tanggal = tgl; rec.sumber = 'tabel psikotes (' + str_(user.nama, 60) + ')';
      var sel = function (h) { return typeof rec[h] === 'number' ? rec[h] : cellVal_(h, rec[h]); };
      if (lama) H.forEach(function (h, j) { if (rec[h] !== undefined) lama[j] = sel(h); });
      else { rec.nisn = o.nisn; tambahan.push(H.map(function (h) { return rec[h] === undefined ? '' : sel(h); })); }
    });
    tulisBarisMassal_('PSIKOMETRI', H, sh, vals, tambahan, last);
    invalidate_('PSIKOMETRI');
  });
  audit_(user, 'simpan_tabel_psikotes', 'PSIKOMETRI', '', { disimpan: siap.length, tanggal: tgl });
  var h = hitungUlangSebagian_(siap.map(function (o) { return o.nisn; }));
  var PS = {};
  rows_('PSIKOMETRI').forEach(function (r) { PS[r.nisn] = r; });
  return { disimpan: siap.length, galat: galat, hitung: h,
    siswa: siap.map(function (o) { var r = PS[o.nisn]; return { nisn: o.nisn, data: dataPsikotes_(r), tanggal: r ? str_(r.tanggal) : '', sumber: r ? str_(r.sumber) : '' }; }) };
}
/** Narasi rekomendasi guru BK satu kelas, beserta ringkasan data siswa sebagai bahan menulis. */
function A_narasiKelas(p, user) {
  if (['bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var k = kelasIsianBk_(user, p.rombel), REK = {}, RG = {};
  (barisAman_('REKOMENDASI_BK') || []).forEach(function (r) { REK[r.nisn] = r; });
  daftarRingkas_(user, { kelas: k.rombel }).forEach(function (r) { RG[r.nisn] = r; });
  return { rombel: k.rombel, rombel_list: k.rombel_list, maks: MAKS_NARASI_BK_,
    siswa: k.siswa.map(function (s) {
      var r = REK[s.nisn] || {}, g = RG[s.nisn] || {};
      var jur = [1, 2, 3].map(function (i) { var j = str_(r['jurusan_' + i]), kp = str_(r['kampus_' + i]); return j ? j + (kp ? ' (' + kp + ')' : '') : ''; }).filter(Boolean);
      return { nisn: s.nisn, nis: s.nis, nama: s.nama, narasi: narasiBersih_(r.narasi), guru_bk: str_(r.guru_bk), tanggal: str_(r.tanggal), updated_at: str_(r.updated_at), jurusan: jur,
        ringkas: { rata: g.rata, rank: g.rank, n: g.n, eligible: g.eligible, n_to: g.n_to, to: g.to_tertimbang, target: g.target_utama, label: g.label, peminatan: g.peminatan } };
    }) };
}
/** Simpan narasi rekomendasi guru BK seorang siswa (isian rekomendasi lain tetap). Narasi kosong menghapus narasinya saja. */
function A_simpanNarasiBk(p, user) {
  if (['bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var s = akses_(user, p.nisn, 'ubah'), narasi = narasiBersih_(p.narasi);
  if (narasi.length > MAKS_NARASI_BK_) fail_('VALIDASI', 'Narasi maksimal ' + MAKS_NARASI_BK_ + ' karakter (sekarang ' + narasi.length + ')');
  var kini = now_(), pertama = false, kosong = false;
  withLock_(function () {
    pastikanSheet_('REKOMENDASI_BK', KOLOM_REK_BK_);
    pastikanKolom_('REKOMENDASI_BK', KOLOM_REK_BK_);
    invalidate_('REKOMENDASI_BK');
    var ada = ambil_('REKOMENDASI_BK', s.nisn), row = ada.length ? ada[ada.length - 1] : null;
    var rec = { narasi: narasi, input_oleh: user.user_id, updated_at: kini };
    if (narasi) rec.tanggal = today_();
    if (row) {
      pertama = !narasiBersih_(row.narasi) && !!narasi;
      if (narasi && !str_(row.guru_bk)) rec.guru_bk = str_(user.nama, MAKS_REK_BK_.guru_bk);
      update_('REKOMENDASI_BK', row, rec);
    } else if (narasi) {
      pertama = true;
      rec.rek_id = nextId_('REKOMENDASI_BK', 'rek_id', 'REK-', 5); rec.nisn = s.nisn; rec.guru_bk = str_(user.nama, MAKS_REK_BK_.guru_bk); rec.sumber = 'Narasi guru BK';
      append_('REKOMENDASI_BK', [rec]);
    } else kosong = true;
  });
  if (!kosong) audit_(user, 'simpan_narasi_bk', 'REKOMENDASI_BK', s.nisn, { panjang: narasi.length });
  if (pertama) kabari_(s.nisn, 'rekomendasi_bk', 'Rekomendasi dari guru BK', 'Guru BK menulis rekomendasi tentang perkembanganmu. Lihat di halaman Target dan laporan SAPP.', 'target', false);
  var r = rekBkBaris_(s.nisn) || {};
  return { nisn: s.nisn, narasi: narasiBersih_(r.narasi), guru_bk: str_(r.guru_bk), tanggal: str_(r.tanggal), updated_at: str_(r.updated_at) };
}

var ROUTES_TAMBAHAN_ = {
  mintaReset: { fn: A_mintaReset, publik: true },
  notifikasi: { fn: A_notifikasi },
  bacaNotifikasi: { fn: A_bacaNotifikasi },
  imporRapor: { fn: A_imporRapor, roles: ['wali', 'bk', 'admin'] },
  drafRapor: { fn: A_drafRapor, roles: ['wali', 'bk', 'admin'] },
  finalkanRapor: { fn: A_finalkanRapor, roles: ['wali', 'bk', 'admin'] },
  imporTO: { fn: A_imporTO, roles: ['wali', 'bk', 'admin'] },
  imporSiswa: { fn: A_imporSiswa, roles: ['admin'] },
  tahunAjaranBaru: { fn: A_tahunAjaranBaru, roles: ['admin'] },
  laporHasil: { fn: A_laporHasil, roles: ['siswa', 'wali', 'bk', 'admin'] },
  hapusLaporHasil: { fn: A_hapusLaporHasil, roles: ['siswa', 'wali', 'bk', 'admin'] },
  verifikasiHasil: { fn: A_verifikasiHasil, roles: ['wali', 'bk', 'admin'] },
  dataAlumni: { fn: A_dataAlumni, roles: ['wali', 'bk', 'admin', 'pimsek'] },
  konseling: { fn: A_konseling },
  ajukanKonseling: { fn: A_ajukanKonseling, roles: ['siswa', 'ortu'] },
  jawabKonseling: { fn: A_jawabKonseling, roles: ['bk', 'admin'] },
  batalKonseling: { fn: A_batalKonseling, roles: ['siswa', 'ortu'] },
  responKonseling: { fn: A_responKonseling, roles: ['siswa', 'ortu'] },
  prosesReset: { fn: A_prosesReset, roles: ['wali', 'bk', 'admin'] },
  simpanPsikometri: { fn: A_simpanPsikometri, roles: ['bk', 'admin'] },
  laporanKelas: { fn: A_laporanKelas, roles: ['wali', 'bk', 'admin', 'pimsek'] },
  laporanSiswa: { fn: A_laporanSiswa },
  rekomendasiBk: { fn: A_rekomendasiBk },
  imporNilai: { fn: A_imporNilai, roles: ['wali', 'bk', 'admin'] },
  hitungRingkasanNilai: { fn: A_hitungRingkasanNilai, roles: ['bk', 'admin'] },
  imporPsikometri: { fn: A_imporPsikometri, roles: ['bk', 'admin'] },
  psikotesKelas: { fn: A_psikotesKelas, roles: ['bk', 'admin'] },
  simpanPsikotes: { fn: A_simpanPsikotes, roles: ['bk', 'admin'] },
  narasiKelas: { fn: A_narasiKelas, roles: ['bk', 'admin'] },
  simpanNarasiBk: { fn: A_simpanNarasiBk, roles: ['bk', 'admin'] },
  simpanRekomendasiBk: { fn: A_simpanRekomendasiBk, roles: ['bk', 'admin'] },
  hapusRekomendasiBk: { fn: A_hapusRekomendasiBk, roles: ['bk', 'admin'] },
  imporRekomendasiBk: { fn: A_imporRekomendasiBk, roles: ['bk', 'admin'] },
  infoGerbang: { fn: A_infoGerbang, roles: ['bk', 'admin'] },
  simpanInfoGerbang: { fn: A_simpanInfoGerbang, roles: ['bk', 'admin'] },
  simpanPengumuman: { fn: A_simpanPengumuman, roles: ['bk', 'admin'] },
  hapusPengumuman: { fn: A_hapusPengumuman, roles: ['bk', 'admin'] },
  simpanKalender: { fn: A_simpanKalender, roles: ['bk', 'admin'] },
  hapusKalender: { fn: A_hapusKalender, roles: ['bk', 'admin'] },
  infoDaftarStaf: { fn: A_infoDaftarStaf, publik: true },
  daftarStaf: { fn: A_daftarStaf, publik: true },
  kirimUlangKodeStaf: { fn: A_kirimUlangKodeStaf, publik: true },
  verifikasiStaf: { fn: A_verifikasiStaf, publik: true },
  setujuiStaf: { fn: A_setujuiStaf, roles: ['admin'] },
  tolakStaf: { fn: A_tolakStaf, roles: ['admin'] },
  ubahTO: { fn: A_ubahTO, roles: ['siswa', 'wali', 'bk', 'admin'] },
  ubahPrestasi: { fn: A_ubahPrestasi, roles: ['siswa', 'wali', 'bk', 'admin'] },
  hapusPrestasi: { fn: A_hapusPrestasi, roles: ['siswa', 'wali', 'bk', 'admin'] },
  ubahLaporHasil: { fn: A_ubahLaporHasil, roles: ['siswa', 'wali', 'bk', 'admin'] },
  ubahDataSiswa: { fn: A_ubahDataSiswa, roles: ['wali', 'bk', 'admin'] },
  tarikData: { fn: A_tarikData, roles: ['wali', 'bk', 'admin', 'pimsek'] },
  auditLog: { fn: A_auditLog, roles: ['admin'] },
  backupSekarang: { fn: A_backupSekarang, roles: ['admin'] },
  pemeriksaan: { fn: A_pemeriksaan, roles: ['admin', 'bk'] },
  perbaikiOtomatis: { fn: A_perbaikiOtomatis, roles: ['admin', 'bk'] },
  laporGalat: { fn: A_laporGalat, publik: true }
};
