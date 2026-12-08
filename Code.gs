/**
 * Career Deck — Code.gs
 * Web app persiapan PTN · Politeknik · PTS · Kedinasan — SMA IT Al-Ittihad Pekanbaru
 * Backend Google Apps Script. Database: spreadsheet tempat script ini terpasang (Extensions > Apps Script).
 *
 * Satu pintu API:
 *   - doPost(e)        : dipanggil index.html yang dihosting di GitHub Pages (fetch POST, body JSON text/plain)
 *   - apiCall(json)    : dipanggil index.html yang dibuka langsung dari URL web app (google.script.run)
 * Setiap permintaan: { action, token, payload } → { ok, data | error, v }
 */
var CD_VERSION = '1.8.0';
/** Tautan PTLN Deck dipasang tetap (permanen): tidak bergantung pada sheet SETTINGS dan tidak bisa terhapus dari halaman admin. */
var URL_PTLN_ = 'https://iqbalramadoni02.github.io/PTLN-DECK-V5/';
var MEMO_ = {};
var TZ_DEFAULT_ = 'Asia/Jakarta';
var TEXT_FIELDS_ = {
  nisn: 1, nis: 1, tgl_lahir: 1, tanggal: 1, tgl_mulai: 1, tgl_selesai: 1, created_at: 1, updated_at: 1, tgl_update: 1,
  value: 1, kode: 1, kode_riasec: 1, tahun: 1, tahun_data: 1, expired_at: 1, last_login: 1, terkunci_sampai: 1,
  dihitung_at: 1, tenggat: 1, kode_kedaluwarsa: 1, waktu: 1, no_hp: 1, rombel: 1, token: 1, salt: 1, password_hash: 1,
  tanggal_acuan_usia: 1, batas_ukt: 1, jadwal: 1, tenggat_terdekat: 1, preferensi_waktu: 1, username: 1, mulai: 1, sampai: 1
};
var ROLES_STAF_ = ['wali', 'bk', 'pimsek', 'admin'];
/** Aksi yang tetap boleh selama password hasil reset belum diganti. */
var BOLEH_SAAT_WAJIB_GANTI_ = { me: 1, gantiPassword: 1, logout: 1, notifikasi: 1, bacaNotifikasi: 1 };

// ============================================================ ENTRY POINTS
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action) {
    return jsonOut_(handle_({ action: p.action, token: '', payload: p }, true));
  }
  var html = halamanIndex_();
  if (!html) return halamanTanpaIndex_();
  return html
    .setTitle('Career Deck · SMA IT Al-Ittihad')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** File tampilan (HTML) di proyek Apps Script. Nama yang benar: index. Salah ketik yang umum juga diterima:
 *  "Index", atau "index.html" (terjadi bila nama diketik index.html sehingga editor membuat index.html.html). */
var NAMA_FILE_INDEX_ = ['index', 'Index', 'INDEX', 'index.html', 'Index.html'];
function halamanIndex_() {
  for (var i = 0; i < NAMA_FILE_INDEX_.length; i++) {
    try { return HtmlService.createHtmlOutputFromFile(NAMA_FILE_INDEX_[i]); } catch (e) { /* coba nama berikutnya */ }
  }
  return null;
}
/** Ditampilkan bila file HTML index belum ada, alih-alih pesan galat Apps Script yang membingungkan. */
function halamanTanpaIndex_() {
  var html = '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Career Deck belum lengkap</title></head>' +
    '<body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:640px;margin:40px auto;padding:0 18px;color:#132420;line-height:1.55">' +
    '<h1 style="font-size:22px;color:#0d5e57">Career Deck belum lengkap: file tampilan belum ada</h1>' +
    '<p>Server Career Deck sudah berjalan, tetapi file HTML bernama <b>index</b> tidak ditemukan di proyek Apps Script.</p>' +
    '<ol>' +
    '<li>Buka spreadsheet database → <b>Ekstensi › Apps Script</b>.</li>' +
    '<li>Lihat daftar file di kiri. Harus ada <b>index.html</b> dengan ikon &lt;&gt; (file HTML).<ul>' +
    '<li>Belum ada: klik <b>+ › HTML</b>, ketik <b>index</b> saja (huruf kecil, tanpa .html), tekan Enter, hapus isi bawaan, lalu tempel seluruh isi file <b>index.html</b> dari paket Career Deck.</li>' +
    '<li>Namanya lain (misalnya <i>Halaman.html</i> atau <i>Tampilan.html</i>): klik ⋮ di samping nama file › <b>Ganti nama</b> › ketik <b>index</b>.</li>' +
    '<li>Isi HTML ditempel ke file berikon { } (.gs): pindahkan isinya ke file HTML <b>index</b>, lalu hapus file .gs itu.</li></ul></li>' +
    '<li>Klik <b>Simpan</b>, lalu <b>Terapkan › Kelola deployment › ✏️ Edit › Versi: Versi baru › Terapkan</b>. Alamat /exec tetap sama.</li>' +
    '</ol>' +
    '<p style="color:#66776f;font-size:14px">Pesan ini hanya muncul selama file index belum ada. Panduan lengkap: PANDUAN_SETUP.md, bagian Pemecahan masalah.</p>' +
    '</body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Career Deck belum lengkap')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return jsonOut_({ ok: false, error: 'PERMINTAAN_TIDAK_VALID' }); }
  return jsonOut_(handle_(req, false));
}

/** Dipanggil dari google.script.run saat index.html dibuka dari URL Apps Script. */
function apiCall(reqJson) {
  var req;
  try { req = JSON.parse(reqJson); } catch (x) { return JSON.stringify({ ok: false, error: 'PERMINTAAN_TIDAK_VALID' }); }
  return JSON.stringify(handle_(req, false));
}

function handle_(req, viaGet) {
  MEMO_ = {};
  UJI_KERING_ = false;
  KOTOR_ = {};
  ANTRE_BUMP_ = {};
  try { return jalankan_(req, viaGet); }
  finally { try { selesaiTulis_(); } catch (e) { /* abaikan */ } }
}
function jalankan_(req, viaGet) {
  var t0 = Date.now(), user = null;
  try {
    req = req || {};
    // ROUTES_TAMBAHAN_ ada di Fitur.gs; dibaca saat permintaan masuk sehingga urutan file tidak berpengaruh
    var r = ROUTES_.hasOwnProperty(req.action) ? ROUTES_[req.action]
      : (typeof ROUTES_TAMBAHAN_ !== 'undefined' && ROUTES_TAMBAHAN_.hasOwnProperty(req.action) ? ROUTES_TAMBAHAN_[req.action] : null);
    if (!r) throw new Error('AKSI_TIDAK_DIKENAL');
    if (viaGet && !r.get) throw new Error('GUNAKAN_POST');
    if (!r.publik) {
      user = requireUser_(req.token);
      if (r.roles && r.roles.indexOf(user.role) < 0) throw new Error('AKSES_DITOLAK');
      if (str_(user.wajib_ganti) === 'ya' && !BOLEH_SAAT_WAJIB_GANTI_[req.action]) throw new Error('WAJIB_GANTI_PASSWORD: Password Anda baru direset. Ganti password dulu di menu Akun saya, lalu lanjutkan.');
    }
    var data = r.fn(req.payload || {}, user);
    return { ok: true, data: data, v: CD_VERSION };
  } catch (err) {
    var msg = String((err && err.message) || err);
    if (!/^[A-Z_]{4,}/.test(msg)) {
      console.error(req && req.action, err && err.stack ? err.stack : err);
      msg = 'KESALAHAN_SERVER: ' + msg;
    }
    // galat yang menandakan ada yang tidak berfungsi dicatat otomatis (dibaca di Admin › Pemeriksaan sistem)
    if (/^(KESALAHAN_SERVER|SHEET_TIDAK_ADA|DB_TIDAK_DITEMUKAN|SIBUK_COBA_LAGI)/.test(msg)) {
      catatGalat_('server', req && req.action, msg, err && err.stack ? String(err.stack) : '', user ? user.role : '');
    }
    return { ok: false, error: msg, v: CD_VERSION };
  }
}

/** Catat galat ke sheet LOG_GALAT. Galat yang sama persis cukup dicatat sekali per jam; paling banyak 300 catatan sehari.
 *  Tidak pernah melempar galat (pencatatan tidak boleh mengganggu permintaan pengguna). */
var KOLOM_LOG_GALAT_ = ['waktu', 'sumber', 'aksi', 'peran', 'pesan', 'detail', 'versi'];
var BATAS_GALAT_HARIAN_ = { server: 300, tampilan: 100 };
function catatGalat_(sumber, aksi, pesan, detail, peran) {
  if (UJI_KERING_) return false;
  try {
    sumber = str_(sumber) === 'server' ? 'server' : 'tampilan';
    var c = cache_(), dasar = sumber + '|' + str_(aksi) + '|' + str_(pesan).slice(0, 160);
    var kunci = 'GAL:' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, dasar, Utilities.Charset.UTF_8)).slice(0, 32);
    if (c.get(kunci)) return false;
    // kuota per sumber: laporan dari perangkat pengguna (tanpa login) tidak bisa menghabiskan jatah galat server
    var kunciHari = 'GALHARI:' + sumber + ':' + today_(), n = +(c.get(kunciHari) || 0);
    if (n >= BATAS_GALAT_HARIAN_[sumber]) return false;
    var baris = [{ waktu: now_(), sumber: sumber, aksi: str_(aksi, 60), peran: str_(peran, 20), pesan: str_(pesan, 300), detail: str_(detail, 1500), versi: CD_VERSION }];
    var tulis = function () { pastikanSheet_('LOG_GALAT', KOLOM_LOG_GALAT_); append_('LOG_GALAT', baris); };
    if (DALAM_KUNCI_) tulis();
    else {
      // menunggu kunci sebentar saja: galat "server sibuk" tidak boleh membuat pengguna menunggu 15 detik lagi
      var lock = LockService.getScriptLock();
      if (!lock.tryLock(2000)) return false;
      DALAM_KUNCI_ = true;
      try { tulis(); } finally { DALAM_KUNCI_ = false; try { SpreadsheetApp.flush(); } catch (e3) { /* abaikan */ } lock.releaseLock(); }
    }
    c.put(kunci, '1', 3600);
    c.put(kunciHari, String(n + 1), 86400);
    return true;
  } catch (e) { try { console.warn('catat galat gagal', e); } catch (e2) { /* abaikan */ } return false; }
}
/** Buat sheet beserta baris judulnya bila belum ada (database yang belum menjalankan menu Setup versi terbaru). */
function pastikanSheet_(name, header) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (sh) return sh;
  sh = ss.insertSheet(name);
  tandaiTulis_(name);
  sh.getRange(1, 1, 1, header.length).setValues([header]);
  invalidate_(name);
  return sh;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ============================================================ UTIL
function fail_(code, msg) { throw new Error(code + (msg ? ': ' + msg : '')); }
function tz_() {
  if (MEMO_.__tz) return MEMO_.__tz;
  // zona waktu spreadsheet disimpan di cache: permintaan yang datanya sudah di-cache tidak perlu membuka spreadsheet
  var t = null;
  try { t = cache_().get('TZ_DB'); } catch (e) { t = null; }
  if (!t) {
    t = TZ_DEFAULT_;
    try { t = ss_().getSpreadsheetTimeZone() || TZ_DEFAULT_; cache_().put('TZ_DB', t, 21600); } catch (e) { /* abaikan */ }
  }
  return (MEMO_.__tz = t);
}
function now_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm:ss'); }
/** Waktu dengan milidetik untuk urutan sesi vs. pencabutan sesi (reset password di detik yang sama tetap terurut). */
function nowMs_() { var d = new Date(); return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd HH:mm:ss') + '.' + ('00' + d.getMilliseconds()).slice(-3); }
function today_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }
function addMinutes_(m) { return Utilities.formatDate(new Date(Date.now() + m * 60000), tz_(), 'yyyy-MM-dd HH:mm:ss'); }
function addDaysIso_(iso, n) {
  var d = new Date(iso + 'T00:00:00Z');
  return Utilities.formatDate(new Date(d.getTime() + n * 86400000), 'UTC', 'yyyy-MM-dd');
}
function padNisn_(v) {
  var s = String(v === null || v === undefined ? '' : v).replace(/\D/g, '');
  if (!s) return '';
  return s.length < 10 ? ('0000000000' + s).slice(-10) : s;
}
function str_(v, max) {
  var s = String(v === null || v === undefined ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim();
  return max ? s.slice(0, max) : s;
}
function isoDate_(v) { var s = str_(v); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
function numOrNull_(v) {
  if (v === '' || v === null || v === undefined) return null;
  var n = Number(String(v).replace(',', '.'));
  return isFinite(n) ? n : null;
}
function randomCode_(n) {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = '';
  var u = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  for (var i = 0; i < n; i++) out += chars[parseInt(u.substr(i * 2, 2), 16) % chars.length];
  return out;
}
function tempPassword_() { return randomCode_(4).toLowerCase() + Math.floor(1000 + Math.random() * 9000); }
function hex_(bytes) {
  return bytes.map(function (b) { var v = (b < 0 ? b + 256 : b).toString(16); return v.length === 1 ? '0' + v : v; }).join('');
}
function strip_(o) { var r = {}; for (var k in o) if (k !== '_row') r[k] = o[k]; return r; }

// ============================================================ DATABASE LAYER
function ss_() {
  if (MEMO_.__ss) return MEMO_.__ss;
  var id = PropertiesService.getScriptProperties().getProperty('DB_ID');
  var s = null;
  if (id) { try { s = SpreadsheetApp.openById(id); } catch (e) { s = null; } }
  if (!s) s = SpreadsheetApp.getActiveSpreadsheet();
  if (!s) fail_('DB_TIDAK_DITEMUKAN', 'buka spreadsheet database lalu jalankan menu Career Deck > Setup');
  return (MEMO_.__ss = s);
}

function nv_(h, v) {
  if (v instanceof Date) {
    var tz = tz_();
    var t = Utilities.formatDate(v, tz, 'HH:mm:ss');
    return t === '00:00:00' ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : Utilities.formatDate(v, tz, 'yyyy-MM-dd HH:mm:ss');
  }
  if (typeof v === 'string') v = v.trim();
  if (h === 'nisn' && v !== '' && v !== null) return padNisn_(v);
  if (h === 'nis' && typeof v === 'number') return String(Math.round(v));
  return v;
}

function table_(name) {
  var key = 'T:' + name, m = MEMO_[key];
  // di dalam kunci (sebelum menulis) data selalu dibaca langsung dari sheet, bukan salinan cache
  if (m && !(m.dariCache && DALAM_KUNCI_)) return m;
  if (m) invalidate_(name);
  var pakaiCache = !DALAM_KUNCI_ && bolehCacheTabel_(name) && !KOTOR_[name];
  if (pakaiCache) {
    var c = bacaTabelCache_(name);
    if (c) return (MEMO_[key] = c);
  }
  var sh = ss_().getSheetByName(name);
  if (!sh) fail_('SHEET_TIDAK_ADA', name + ' — jalankan menu Career Deck > Setup');
  var vals = sh.getDataRange().getValues();
  var header = (vals[0] || []).map(function (h) { return String(h).trim(); });
  var rows = [];
  for (var i = 1; i < vals.length; i++) {
    var r = vals[i], empty = true;
    for (var j = 0; j < r.length; j++) if (r[j] !== '' && r[j] !== null) { empty = false; break; }
    if (empty) continue;
    var o = { _row: i + 1 };
    for (j = 0; j < header.length; j++) if (header[j]) o[header[j]] = nv_(header[j], r[j]);
    bakuBaris_(name, o);
    rows.push(o);
  }
  var t = { sheet: sh, header: header, rows: rows };
  if (pakaiCache) simpanTabelCache_(name, t);
  return (MEMO_[key] = t);
}

// ============================================================ CACHE TABEL LINTAS PERMINTAAN (v1.5.0)
// Isi sheet yang sering dibaca disimpan di CacheService dengan nomor versi per sheet, sehingga halaman tidak perlu membaca
// belasan sheet setiap kali dibuka. Setiap tulis lewat aplikasi menandai sheet "kotor" (tandaiTulis_); setelah datanya benar-benar
// tertulis (flush), versi sheet itu diganti sehingga permintaan berikutnya membaca ulang dari sheet. Suntingan manual di Google
// Sheet ditangkap onEdit (Setup.gs). Perubahan lain di luar aplikasi (hapus baris manual, impor file) terbaca paling lambat
// CACHE_TABEL_DETIK_ kemudian, atau langsung lewat tombol "Tarik data" / menu "Segarkan cache".
var CACHE_TABEL_AKTIF_ = true;
var CACHE_TABEL_DETIK_ = 600;
var CACHE_LAMA_ = { USERS: 1, SISWA: 1, SETTINGS: 1, SESSIONS: 1, PARENT_LINK: 1 };   // dipakai setiap login: disimpan 30 menit
var CACHE_TABEL_MAKS_ = 900000;        // karakter; sheet yang lebih besar tidak disimpan di cache
var CACHE_POTONG_ = 90000;             // per kunci (batas CacheService 100 KB; JSON dibuat ASCII sehingga 1 karakter = 1 byte)
// sheet log/sesi yang terus bertambah (cache cepat basi) dan HASIL_TO (besar; sudah di-cache per siswa lewat toSiswa_)
var TABEL_TANPA_CACHE_ = { HASIL_TO: 1, AUDIT_LOG: 1, LOG_MASUK: 1, LOG_GALAT: 1, LOG_GERBANG: 1, IMPOR_LOG: 1, NOTIFIKASI: 1 };
// sheet tanpa cache tabel yang tetap punya cache turunan (versinya ikut diganti saat ditulis)
var TABEL_TURUNAN_ = { HASIL_TO: 1 };
var POLA_MASTER_ = /^(SETTINGS|MASTER_|KALENDER_SELEKSI|PENGUMUMAN|DOKUMEN_JALUR|STRUKTUR_TES|POIN_PRESTASI|SYARAT_KEDINASAN|AMBANG_SKD|ALIAS_PT|MAPEL_PENDUKUNG)/;
var KOTOR_ = {};          // sheet yang sudah ditulis di eksekusi ini: tidak lagi dibaca dari cache
var ANTRE_BUMP_ = {};     // sheet yang versinya harus diganti setelah flush
function bolehCacheTabel_(name) { return CACHE_TABEL_AKTIF_ && !TABEL_TANPA_CACHE_[name]; }
function jsonAscii_(o) {
  return JSON.stringify(o).replace(/[\u007f-\uffff]/g, function (ch) { return '\\u' + ('000' + ch.charCodeAt(0).toString(16)).slice(-4); });
}
/** Tabel dari cache, atau null (belum ada / versi berganti / cache tidak bisa dipakai). */
function bacaTabelCache_(name) {
  try {
    var c = cache_(), kv = 'VER:' + name, k0 = 'TB:' + name + ':0';
    // sudah diambil sekaligus oleh prefetchTabel_ di permintaan ini? (sekali pakai)
    var pre = MEMO_.__pref, got = pre && pre[kv] && pre[k0] ? pre : (c.getAll([kv, k0]) || {}), ver = got[kv];
    var vs = MEMO_.__ver = MEMO_.__ver || {};
    if (!ver) {
      ver = String(Date.now()) + '.' + Math.floor(Math.random() * 1e6);
      c.put(kv, ver, 21600);
      vs[name] = ver;
      return null;
    }
    vs[name] = ver;
    var v0 = got[k0];
    if (got === pre) { delete pre[kv]; delete pre[k0]; }
    if (!v0) return null;
    var i1 = v0.indexOf('\n'), i2 = v0.indexOf('\n', i1 + 1);
    if (i1 < 0 || i2 < 0 || v0.slice(0, i1) !== ver) return null;
    var n = +v0.slice(i1 + 1, i2), s = v0.slice(i2 + 1);
    if (!(n >= 1)) return null;
    if (n > 1) {
      var keys = [];
      for (var i = 1; i < n; i++) keys.push('TB:' + name + ':' + i);
      var rest = c.getAll(keys) || {};
      for (i = 1; i < n; i++) {
        var part = rest['TB:' + name + ':' + i];
        if (!part) return null;
        var j = part.indexOf('\n');
        if (j < 0 || part.slice(0, j) !== ver) return null;
        s += part.slice(j + 1);
      }
    }
    var o = JSON.parse(s), header = o.h;
    if (!header || !o.r) return null;
    var rows = o.r.map(function (a) {
      var x = { _row: a[0] };
      for (var k = 0; k < header.length; k++) if (header[k]) x[header[k]] = a[k + 1] === null ? '' : a[k + 1];
      return x;
    });
    var t = { header: header, rows: rows, dariCache: true };
    // objek Sheet baru diambil bila benar-benar dipakai (menulis), jadi permintaan baca tidak perlu membuka spreadsheet
    Object.defineProperty(t, 'sheet', {
      configurable: true, enumerable: false,
      get: function () {
        var sh = ss_().getSheetByName(name);
        if (!sh) fail_('SHEET_TIDAK_ADA', name + ' — jalankan menu Career Deck > Setup');
        Object.defineProperty(t, 'sheet', { value: sh, configurable: true, enumerable: false, writable: true });
        return sh;
      }
    });
    return t;
  } catch (e) { return null; }
}
/** Ambil cache beberapa tabel dalam SATU panggilan (halaman siswa memakai ±14 tabel): jauh lebih cepat daripada satu per satu. */
function prefetchTabel_(names) {
  if (DALAM_KUNCI_) return;
  try {
    var ks = [];
    names.forEach(function (n) { if (bolehCacheTabel_(n) && !KOTOR_[n] && !MEMO_['T:' + n]) ks.push('VER:' + n, 'TB:' + n + ':0'); });
    if (ks.length) MEMO_.__pref = cache_().getAll(ks) || {};
  } catch (e) { /* tabel dibaca satu per satu seperti biasa */ }
}
function simpanTabelCache_(name, t) {
  try {
    var ver = (MEMO_.__ver || {})[name];
    if (!ver) return;
    var H = t.header;
    var s = jsonAscii_({ h: H, r: t.rows.map(function (x) {
      var a = [x._row];
      for (var j = 0; j < H.length; j++) a.push(H[j] && x[H[j]] !== undefined ? x[H[j]] : null);
      return a;
    }) });
    if (s.length > CACHE_TABEL_MAKS_) return;
    var parts = [];
    for (var i = 0; i < s.length; i += CACHE_POTONG_) parts.push(s.slice(i, i + CACHE_POTONG_));
    var put = {};
    parts.forEach(function (p, k) { put['TB:' + name + ':' + k] = ver + '\n' + (k === 0 ? parts.length + '\n' : '') + p; });
    cache_().putAll(put, CACHE_LAMA_[name] ? 1800 : CACHE_TABEL_DETIK_);
  } catch (e) { /* cache penuh atau tidak tersedia: aplikasi tetap membaca dari sheet */ }
}
/** Dipanggil setiap kali isi sheet ditulis. Versinya diganti setelah flush (withLock_ / akhir permintaan). */
function tandaiTulis_(name, daftar) {
  tandaiHs_(name, daftar);
  KOTOR_[name] = 1;
  ANTRE_BUMP_[name] = 1;
  if (MEMO_.__ver) delete MEMO_.__ver[name];
  if (name === 'HASIL_TO') MEMO_.__toMenunggu = null;
}
/** Baris di sheet tidak lagi di posisi yang dicatat (mis. baris disisipkan/dihapus manual, yang tidak memicu onEdit):
 *  cache sheet itu dibuang di akhir permintaan, sehingga percobaan berikutnya membaca ulang sheet dan berhasil. */
function gagalBasi_(name, pesan) {
  tandaiTulis_(name);
  fail_('SIBUK_COBA_LAGI', pesan || 'Data baru saja berubah. Muat ulang lalu coba lagi.');
}
function kirimBumpTabel_() {
  kirimHs_();
  var names = Object.keys(ANTRE_BUMP_);
  if (!names.length) return;
  ANTRE_BUMP_ = {};
  var put = {}, v = String(Date.now()) + '.' + Math.floor(Math.random() * 1e6);
  names.forEach(function (n) {
    if (bolehCacheTabel_(n) || TABEL_TURUNAN_[n]) put['VER:' + n] = v;
    if (POLA_MASTER_.test(n)) { put['VER:MASTER'] = v; MEMO_.__master = null; }
    if (n === 'HASIL_TO') put['VER:TO'] = v;
  });
  if (!Object.keys(put).length) return;
  gantiVersiCache_(put);
}
/** Tulis versi baru; bila CacheService menolak, coba sekali lagi lalu hapus kunci versinya (versi baru dibuat saat dibaca),
 *  supaya cache lama tidak terus dipakai. */
function gantiVersiCache_(put) {
  var c = cache_();
  try { c.putAll(put, 21600); return; } catch (e) { /* coba lagi */ }
  try { Utilities.sleep(150); c.putAll(put, 21600); return; } catch (e2) { console.warn('ganti versi cache gagal', e2); }
  Object.keys(put).forEach(function (k) { c.remove(k); });
}
/** Semua cache tabel & turunan tidak berlaku lagi (Tarik data, menu Segarkan cache, Setup, pembaruan data massal). */
function bumpSemuaTabel_() {
  try { SpreadsheetApp.flush(); } catch (e) { /* abaikan */ }
  var names = typeof SCHEMA_ !== 'undefined' ? Object.keys(SCHEMA_) : [];
  try { ss_().getSheets().forEach(function (sh) { var n = sh.getName(); if (names.indexOf(n) < 0) names.push(n); }); } catch (e) { /* abaikan */ }
  names.forEach(function (n) { ANTRE_BUMP_[n] = 1; });
  ANTRE_BUMP_.SETTINGS = 1;
  ANTRE_BUMP_.HASIL_TO = 1;
  HS_SEMUA_ = true;
  kirimBumpTabel_();
  MEMO_.__ver = {};
  MEMO_.__master = null;
}
/** Selesaikan tulisan yang dibuat di luar kunci: flush lalu ganti versi cache sheet yang ditulis. */
function selesaiTulis_() {
  if (!Object.keys(ANTRE_BUMP_).length) return;
  try { SpreadsheetApp.flush(); } catch (e) { /* abaikan */ }
  kirimBumpTabel_();
}
/** Nilai yang sering diketik manual di sheet dibakukan saat dibaca: status akun & siswa dan peran akun berhuruf kecil
 *  ("Nonaktif" tetap dikenali sebagai nonaktif — dulu lolos pemeriksaan sehingga akun yang dinonaktifkan masih bisa masuk),
 *  dan ref_id akun siswa berupa NISN 10 digit (angka tanpa nol di depan tetap cocok dengan data SISWA). */
var STATUS_KECIL_ = { USERS: ['status', 'role'], SISWA: ['status'], HASIL_TO: ['status_verif'], PRESTASI: ['status_verif'], ALUMNI: ['status_verif'],
  RINGKASAN_RAPOR: ['status'], TARGET: ['status'], PARENT_LINK: ['status'], KONSELING: ['status'], PERMINTAAN_RESET: ['status'] };
function bakuBaris_(name, o) {
  var kolom = STATUS_KECIL_[name];
  if (!kolom) return o;
  kolom.forEach(function (k) { if (typeof o[k] === 'string') o[k] = o[k].trim().toLowerCase(); });
  if (name === 'USERS' && o.role === 'siswa' && o.ref_id !== '' && o.ref_id !== null && o.ref_id !== undefined && /^\d+$/.test(String(o.ref_id).trim())) o.ref_id = padNisn_(o.ref_id);
  if (name === 'SISWA') {
    // nama rombel yang ditempel dari Excel/web sering berisi spasi ganda atau spasi tak terputus ("XII\u00a01")
    if (typeof o.rombel === 'string') o.rombel = normRombelKode_(o.rombel);
    if (typeof o.kelas === 'string') o.kelas = o.kelas.trim().toUpperCase();
    // tanggal lahir yang diketik "17/5/2008" atau "17 Mei 2008" tetap cocok saat siswa mendaftar / minta reset password
    if (o.tgl_lahir && !isoDate_(o.tgl_lahir)) o.tgl_lahir = tanggalBaku_(o.tgl_lahir) || o.tgl_lahir;
  }
  return o;
}
function normRombelKode_(x) { return String(x === null || x === undefined ? '' : x).replace(/\s+/g, ' ').trim().toUpperCase(); }
function rows_(name) { return table_(name).rows; }
function idx_(name, field) {
  var key = 'I:' + name + ':' + field;
  if (MEMO_[key]) return MEMO_[key];
  var m = {};
  rows_(name).forEach(function (r) { var k = r[field]; if (k !== '' && k !== undefined && m[k] === undefined) m[k] = r; });
  return (MEMO_[key] = m);
}
function invalidate_(name) {
  Object.keys(MEMO_).forEach(function (k) { if (k === 'T:' + name || k === 'H:' + name || k.indexOf('I:' + name + ':') === 0) delete MEMO_[k]; });
}
function cellVal_(h, v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'ya' : 'tidak';
  if (typeof v === 'object') v = JSON.stringify(v);
  if (typeof v === 'number') return isFinite(v) ? v : '';
  var s = String(v);
  if (s === '') return '';
  // cegah formula injection & paksa teks untuk kolom kode/tanggal (NISN berawalan 0, tanggal, nomor HP)
  // (teks yang hanya berisi angka/tanda tanggal juga dipaksa teks agar Sheets tidak mengubahnya menjadi tanggal/angka)
  if (/^[=+\-@]/.test(s) || TEXT_FIELDS_[h] || /^0\d+$/.test(s) || (/^[\s\d.,:%\/-]+$/.test(s) && /\d/.test(s))) return "'" + s;
  return s;
}
function append_(name, objs) {
  if (!objs.length) return;
  // selalu di dalam kunci: dua eksekusi yang menambah baris bersamaan tidak boleh menulis ke baris kosong yang sama
  withLock_(function () {
    var t = kepala_(name), header = t.header;
    var data = objs.map(function (o) { return header.map(function (h) { return cellVal_(h, o[h]); }); });
    var start = Math.max(t.sheet.getLastRow(), 1) + 1;
    cukupkanBaris_(t.sheet, start + data.length - 1);
    tandaiTulis_(name, objs);
    t.sheet.getRange(start, 1, data.length, header.length).setValues(data);
    var hk = 'H:' + name, kp = MEMO_[hk];
    invalidate_(name);
    if (kp) MEMO_[hk] = kp;   // judul kolom tidak berubah karena baris baru
  });
}
/** Judul kolom (baris 1) dan sheet-nya, tanpa membaca seluruh isi sheet. Dipakai saat menambah baris, sehingga sheet yang terus
 *  bertambah (AUDIT_LOG, SESSIONS, NOTIFIKASI, LOG_GERBANG, LOG_GALAT, HASIL_TO) tidak dibaca penuh setiap kali ada baris baru. */
function kepala_(name) {
  var m = MEMO_['T:' + name];
  if (m && m.sheet && !m.dariCache) return { sheet: m.sheet, header: m.header };
  var hk = 'H:' + name;
  if (MEMO_[hk]) return MEMO_[hk];
  var sh = ss_().getSheetByName(name);
  if (!sh) fail_('SHEET_TIDAK_ADA', name + ' — jalankan menu Career Deck > Setup');
  var lc = Math.max(sh.getLastColumn(), 1);
  var header = sh.getRange(1, 1, 1, lc).getValues()[0].map(function (h) { return String(h).trim(); });
  return (MEMO_[hk] = { sheet: sh, header: header });
}
/** Tambahkan kolom yang belum ada di baris judul (database yang belum menjalankan menu Setup versi terbaru). */
function pastikanKolom_(name, cols) {
  var t = kepala_(name), kurang = cols.filter(function (c) { return t.header.indexOf(c) < 0; });   // cukup baris judul
  if (!kurang.length) return [];
  var terisi = 0;
  t.header.forEach(function (h, i) { if (h) terisi = i + 1; });
  cukupkanKolom_(t.sheet, terisi + kurang.length);
  tandaiTulis_(name);
  t.sheet.getRange(1, terisi + 1, 1, kurang.length).setValues([kurang]);
  invalidate_(name);
  return kurang;
}
function cukupkanKolom_(sh, kolomTerakhir) {
  var maks = sh.getMaxColumns ? sh.getMaxColumns() : kolomTerakhir;
  if (kolomTerakhir > maks) sh.insertColumnsAfter(maks, kolomTerakhir - maks);
}
/** Grid sheet bisa habis (baris dihapus dengan deleteRow atau sheet dipangkas manual): tambah baris dulu bila perlu. */
function cukupkanBaris_(sh, barisTerakhir) {
  var maks = sh.getMaxRows();
  if (barisTerakhir > maks) sh.insertRowsAfter(maks, barisTerakhir - maks);
}
function update_(name, row, patch) {
  if (UJI_KERING_) fail_('UJI_KERING', 'aksi baca mencoba menulis data');
  var t = table_(name), header = t.header;
  // baca ulang baris ini dari sheet: salinan di memori bisa basi bila eksekusi lain mengubahnya sebelum kunci didapat
  if (!row || !row._row) gagalBasi_(name, 'Data tidak ditemukan atau baru saja berubah. Muat ulang lalu coba lagi.');
  var segar = t.sheet.getRange(row._row, 1, 1, header.length).getValues()[0], merged = {};
  header.forEach(function (h, i) { if (h) merged[h] = nv_(h, segar[i]); });
  bakuBaris_(name, merged);
  // pastikan baris di posisi ini masih catatan yang sama (kolom pertama + nisn/semester/kode/username bila ada).
  // username ikut diperiksa: dua akun bisa saja ber-ID sama di sheet yang diedit manual.
  [header[0], 'nisn', 'semester', 'kode', 'username'].forEach(function (f) {
    if (f && header.indexOf(f) >= 0 && row[f] !== undefined && String(merged[f]) !== String(row[f])) gagalBasi_(name);
  });
  for (var k in patch) merged[k] = patch[k];
  var vals = header.map(function (h) { return cellVal_(h, merged[h]); });
  tandaiTulis_(name, [merged]);
  t.sheet.getRange(row._row, 1, 1, header.length).setValues([vals]);
  for (k in merged) row[k] = merged[k];
  // baris yang sama di salinan memori terbaru (bisa objek lain bila tabel dibaca ulang di dalam kunci) ikut diperbarui
  t.rows.forEach(function (x) { if (x !== row && x._row === row._row) for (var kk in merged) x[kk] = merged[kk]; });
  Object.keys(MEMO_).forEach(function (kk) { if (kk.indexOf('I:' + name + ':') === 0) delete MEMO_[kk]; });
  if (!DALAM_KUNCI_) selesaiTulis_();
}
/** Tulis ulang isi sheet (hanya untuk sheet turunan: ringkasan, sesi, notifikasi). Data baru ditulis lebih dulu, baru sisa baris
 *  lama di bawahnya dibersihkan: bila terhenti di tengah, sheet tidak pernah tertinggal kosong. */
function rewrite_(name, objs) {
  withLock_(function () {
    var t = table_(name), sh = t.sheet, header = t.header, last = sh.getLastRow();
    var data = objs.map(function (o) { return header.map(function (h) { return cellVal_(h, o[h]); }); });
    tandaiTulis_(name);
    if (data.length) {
      cukupkanBaris_(sh, data.length + 1);
      sh.getRange(2, 1, data.length, header.length).setValues(data);
    }
    if (last > data.length + 1) sh.getRange(data.length + 2, 1, last - data.length - 1, header.length).clearContent();
    invalidate_(name);
  });
}
/** ID baru yang dijamin belum dipakai. jumlah > 1 memesan blok ID berurutan (impor massal): kembaliannya ID pertama blok.
 *  Kolom ID dibaca langsung dari sheet di dalam kunci, jadi baris yang baru ditambahkan eksekusi lain atau diketik manual
 *  ikut terhitung; nomor tertinggi yang pernah dibuat juga disimpan sehingga ID baris yang sudah dihapus tidak dipakai lagi. */
function nextId_(name, field, prefix, width, jumlah) {
  jumlah = Math.max(1, Math.floor(+jumlah || 1));
  return withLock_(function () {
    var t = table_(name), col = t.header.indexOf(field), max = 0, ada = {};
    var catat = function (v) {
      v = str_(v);
      if (!v) return;
      ada[v] = 1;
      var m = v.match(/(\d+)$/);
      if (m && v.indexOf(prefix) === 0) max = Math.max(max, parseInt(m[1], 10));
    };
    var last = t.sheet.getLastRow();
    if (col >= 0 && last > 1) t.sheet.getRange(2, col + 1, last - 1, 1).getValues().forEach(function (r) { catat(r[0]); });
    t.rows.forEach(function (r) { catat(r[field]); });
    var props = PropertiesService.getScriptProperties(), kunci = 'IDMAX:' + name + ':' + prefix;
    max = Math.max(max, +(props.getProperty(kunci) || 0));
    var buat = function (n) { n = String(n); while (n.length < width) n = '0' + n; return prefix + n; };
    var mulai = max + 1;
    for (var aman = 0; aman < 100000; aman++) {
      var bebas = true;
      for (var i = 0; i < jumlah; i++) if (ada[buat(mulai + i)]) { bebas = false; break; }
      if (bebas) break;
      mulai++;
    }
    props.setProperty(kunci, String(mulai + jumlah - 1));
    return buat(mulai);
  });
}
var DALAM_KUNCI_ = false;
/** true selama uji akses (Admin › Pemeriksaan): fungsi halaman dijalankan seperti biasa, tetapi tidak boleh menulis apa pun. */
var UJI_KERING_ = false;
/** tungguMs: lama menunggu giliran. Pekerjaan yang boleh dilewati (ringkasan turunan) memakai waktu tunggu pendek. */
function withLock_(fn, tungguMs) {
  if (UJI_KERING_) fail_('UJI_KERING', 'aksi baca mencoba menulis data');
  // pemanggilan bersarang dijalankan di dalam kunci yang sudah ada, agar kunci luar tidak terlepas lebih awal
  if (DALAM_KUNCI_) return fn();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(tungguMs || 20000)) fail_('SIBUK_COBA_LAGI');
  DALAM_KUNCI_ = true;
  // versi cache sheet yang ditulis diganti SETELAH flush: pembaca lain tidak mungkin menyimpan data lama dengan versi baru
  try { return fn(); } finally { DALAM_KUNCI_ = false; SpreadsheetApp.flush(); kirimBumpTabel_(); lock.releaseLock(); }
}
function audit_(user, aksi, sheet, ref, detail) {
  if (UJI_KERING_) return;
  try {
    append_('AUDIT_LOG', [{ waktu: now_(), user_id: user ? user.user_id : 'publik', aksi: aksi, sheet: sheet, ref: ref || '',
      detail: typeof detail === 'string' ? detail : JSON.stringify(detail || {}).slice(0, 2000) }]);
  } catch (e) { console.warn('audit gagal', e); }
}

// ============================================================ CACHE
/** CacheService dengan pengaman: bila layanan cache sedang bermasalah (kuota, galat internal), permintaan tidak gagal —
 *  data dibaca langsung dari sheet seperti tanpa cache. */
function cache_() {
  if (MEMO_.__cache) return MEMO_.__cache;
  var c = null;
  try { c = CacheService.getScriptCache(); } catch (e) { c = null; }
  return (MEMO_.__cache = {
    get: function (k) { try { return c ? c.get(k) : null; } catch (e) { return null; } },
    getAll: function (ks) { try { return c ? (c.getAll(ks) || {}) : {}; } catch (e) { return {}; } },
    put: function (k, v, s) { try { if (c) c.put(k, v, s); } catch (e) { console.warn('cache put gagal', k, e); } },
    putAll: function (o, s) { if (!c) return; try { c.putAll(o, s); } catch (e) { console.warn('cache putAll gagal', e); throw e; } },
    remove: function (k) { try { if (c) c.remove(k); } catch (e) { /* abaikan */ } }
  });
}
function cacheVer_(name) {
  var k = 'VER:' + name, v = cache_().get(k);
  if (!v) { v = String(Date.now()); cache_().put(k, v, 21600); }
  return v;
}
/** Ganti versi cache. 'MASTER' (data master berubah) ikut mengganti versi cache tabel semua sheet master; 'TO' ikut mengganti
 *  cache turunan HASIL_TO. */
function bumpVer_(name) {
  var v = String(Date.now()) + Math.floor(Math.random() * 1000), put = {};
  put['VER:' + name] = v;
  if (name === 'MASTER') put['VER:HS'] = v;
  if (name === 'MASTER') daftarTabelMaster_().forEach(function (n) { put['VER:' + n] = v; if (MEMO_.__ver) delete MEMO_.__ver[n]; });
  if (name === 'TO') { put['VER:HASIL_TO'] = v; MEMO_.__toMenunggu = null; }
  gantiVersiCache_(put);
}
function daftarTabelMaster_() {
  var names = typeof SCHEMA_ !== 'undefined' ? Object.keys(SCHEMA_) : [];
  if (!names.length) names = ['SETTINGS', 'MASTER_PT', 'MASTER_PRODI', 'MASTER_KETATAN', 'MASTER_JALUR', 'MASTER_BEASISWA', 'MASTER_MAPEL',
    'KALENDER_SELEKSI', 'PENGUMUMAN', 'DOKUMEN_JALUR', 'STRUKTUR_TES', 'POIN_PRESTASI', 'SYARAT_KEDINASAN', 'AMBANG_SKD', 'ALIAS_PT', 'MAPEL_PENDUKUNG'];
  return names.filter(function (n) { return POLA_MASTER_.test(n); });
}
function cacheGetBig_(key) {
  var c = cache_(), n = c.get(key + ':n');
  if (!n) return null;
  var keys = [];
  for (var i = 0; i < +n; i++) keys.push(key + ':' + i);
  var got = c.getAll(keys), s = '';
  for (i = 0; i < keys.length; i++) { if (got[keys[i]] === undefined || got[keys[i]] === null) return null; s += got[keys[i]]; }
  try { return JSON.parse(s); } catch (e) { return null; }
}
function cachePutBig_(key, obj, detik) {
  try {
    // JSON ASCII: 1 karakter = 1 byte, jadi potongan 90 ribu karakter pasti di bawah batas 100 KB per kunci
    var s = jsonAscii_(obj), size = CACHE_POTONG_, parts = {}, n = 0;
    for (var i = 0; i < s.length; i += size) { parts[key + ':' + n] = s.slice(i, i + size); n++; }
    parts[key + ':n'] = String(n);
    cache_().putAll(parts, detik || 21600);
  } catch (e) { console.warn('cachePutBig gagal', e); }
}
/** TO yang menunggu verifikasi (sedikit), di-cache per versi HASIL_TO: beranda & antrean staf tidak perlu membaca ribuan baris TO. */
function toMenunggu_() {
  if (MEMO_.__toMenunggu) return MEMO_.__toMenunggu;
  var kunci = null, hasil = null;
  if (!KOTOR_.HASIL_TO) {
    try { kunci = 'TOM:' + cacheVer_('HASIL_TO'); hasil = cacheGetBig_(kunci); } catch (e) { hasil = null; }
  }
  if (!hasil) {
    hasil = rows_('HASIL_TO').filter(function (r) { return r.status_verif === 'menunggu'; }).map(strip_);
    if (kunci) cachePutBig_(kunci, hasil, CACHE_TABEL_DETIK_);
  }
  return (MEMO_.__toMenunggu = hasil);
}

// ============================================================ SALINAN HALAMAN SISWA (v1.8.0)
// Halaman siswa yang sudah jadi disimpan per siswa (HS:nisn). Saat ratusan siswa membuka bersamaan, server cukup mengirim salinannya
// alih-alih menghitung ulang. Salinan satu siswa gugur begitu datanya ditulis; semua salinan gugur bila data bersama berubah
// (master, kalender, pengaturan, hitung ulang, suntingan manual di sheet), berganti hari, atau berganti versi aplikasi.
var HS_ABAIKAN_ = { SESSIONS: 1, AUDIT_LOG: 1, NOTIFIKASI: 1, LOG_GALAT: 1, LOG_GERBANG: 1, LOG_MASUK: 1, IMPOR_LOG: 1, RINGKASAN_SISWA: 1, PERMINTAAN_RESET: 1, USERS: 1, KONSELING: 1 };
var ANTRE_HS_ = {}, HS_SEMUA_ = false;
function tandaiHs_(name, daftar) {
  if (HS_ABAIKAN_[name]) return;
  var perSiswa = daftar && daftar.length && daftar.length <= 200 && daftar.every(function (o) { return o && o.nisn; });
  // prestasi terverifikasi ikut menentukan pembanding satu angkatan
  if (!perSiswa || (name === 'PRESTASI' && daftar.some(function (o) { return o.status_verif !== 'menunggu'; }))) HS_SEMUA_ = true;
  else daftar.forEach(function (o) { ANTRE_HS_[padNisn_(o.nisn)] = 1; });
}
function kirimHs_() {
  var put = {}, k = Object.keys(ANTRE_HS_);
  if (HS_SEMUA_) put['VER:HS'] = String(Date.now()) + '.' + Math.floor(Math.random() * 1e6);
  k.forEach(function (n) { put['HS:' + n] = 'x' + Date.now(); });   // penanda gugur: hitungan yang dimulai sebelum ini tidak disimpan
  ANTRE_HS_ = {}; HS_SEMUA_ = false;
  if (Object.keys(put).length) gantiVersiCache_(put);
}
function hsTanda_() { return CD_VERSION + '|' + today_() + '|' + cacheVer_('HS') + '\n'; }
function hsBaca_(nisn) {
  try {
    var got = cache_().getAll(['VER:HS', 'HS:' + nisn]), s = got['HS:' + nisn], ver = got['VER:HS'];
    if (!s || !ver) return null;
    var tanda = CD_VERSION + '|' + today_() + '|' + ver + '\n';
    return s.indexOf(tanda) === 0 ? JSON.parse(s.slice(tanda.length)) : null;
  } catch (e) { return null; }
}
function hsSimpan_(nisn, paket, tanda, mulai) {
  var s = tanda + jsonAscii_(paket);
  if (s.length > 99000) return false;
  var kini = cache_().get('HS:' + nisn);
  if (kini && kini.charAt(0) === 'x' && +kini.slice(1) >= mulai) return false;
  cache_().put('HS:' + nisn, s, 21600);
  return true;
}
/** Perkiraan server sedang ramai (banyak login dalam 4 detik terakhir): data beranda tidak dihitung di dalam login. */
function ramai_() {
  var k = 'RAMAI:' + Math.floor(Date.now() / 4000), n = +(cache_().get(k) || 0) + 1;
  cache_().put(k, String(n), 30);
  return n > 6;
}
/** Siapkan salinan halaman semua siswa yang punya akun (tombol admin dan jadwal pagi). Berlaku paling lama 6 jam. */
function siapkanMassal_(mulai, batasMs) {
  var t0 = Date.now(), tanda = hsTanda_(), S = idx_('SISWA', 'nisn');
  var akun = rows_('USERS').filter(function (u) { return u.role === 'siswa' && (u.status === 'aktif' || !u.status) && S[u.ref_id]; }).slice(0, 650);
  var i = Math.max(0, +mulai || 0), n = 0, lewat = 0, put = {}, besar = 0;
  var kirim = function () { if (Object.keys(put).length) cache_().putAll(put, 21600); put = {}; besar = 0; };
  for (; i < akun.length && Date.now() - t0 < (batasMs || 240000); i++) {
    try {
      var u = strip_(akun[i]);
      delete u.password_hash; delete u.salt;
      var s = tanda + jsonAscii_(paketSiswa_(u, analisis_(u.ref_id, false), true));
      if (s.length > 99000) { lewat++; continue; }
      put['HS:' + u.ref_id] = s; n++; besar += s.length;
      if (besar > 700000) kirim();
    } catch (e) { lewat++; console.warn('siapkan massal', akun[i].ref_id, e); }
  }
  kirim();
  try { A_publik(); } catch (e) { /* abaikan */ }
  return { siap: n, dilewati: lewat, total: akun.length, lanjut: i < akun.length ? i : null, detik: Math.round((Date.now() - t0) / 100) / 10, sampai: addMinutes_(360) };
}
function A_siapkanMassal(p, user) { return siapkanMassal_(p.mulai); }
/** Satu "login tiruan" untuk uji beban: pekerjaan server sama dengan login siswa (hash password, tanda masuk, salinan beranda), tanpa
 *  mengubah apa pun dan tanpa memberikan tanda masuk siswa kepada siapa pun. */
function A_ujiBeban(p, user) {
  var t0 = Date.now(), L = rows_('USERS').filter(function (u) { return u.role === 'siswa' && u.status === 'aktif'; });
  var u = L.length ? L[(Math.floor(+p.i) || 0) % L.length] : akunSaya_(user);
  cocokPassword_('uji-beban', u);
  buatSesi_(u);
  publicUser_(u);
  var hs = u.role === 'siswa' ? hsBaca_(padNisn_(u.ref_id)) : null;
  return { ms: Date.now() - t0, salinan: !!hs, akun: L.length };
}

// ============================================================ MASTER DATA
function master_() {
  if (MEMO_.__master) return MEMO_.__master;
  var key = 'M' + CD_VERSION + ':' + cacheVer_('MASTER');   // versi kode ikut: cache susunan versi lama tidak terpakai
  var m = cacheGetBig_(key);
  if (!m) { m = buildMaster_(); cachePutBig_(key, m); }
  return (MEMO_.__master = m);
}
/** Tanggal yang diketik manual di sheet → yyyy-mm-dd ("8/12/2026", "08-12-2026", "8 Desember 2026"). Tidak dikenali → ''. */
var BULAN_ID_ = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, ags: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
function tanggalBaku_(v) {
  var s = str_(v), m, y, b, d;
  if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:\D|$)/))) { y = +m[1]; b = +m[2]; d = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})(?:\D|$)/))) { d = +m[1]; b = +m[2]; y = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,})[\s-]+(\d{4})(?:\D|$)/))) { d = +m[1]; b = BULAN_ID_[m[2].slice(0, 3).toLowerCase()] || 0; y = +m[3]; }
  else return '';
  var t = new Date(Date.UTC(y, b - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== b - 1 || t.getUTCDate() !== d) return '';
  return y + '-' + ('0' + b).slice(-2) + '-' + ('0' + d).slice(-2);
}
/** Jadwal kalender siap pakai: format tanggal dibakukan, dan tanggal mulai/selesai yang kosong mengikuti pasangannya. */
function bakuJadwal_(e) {
  var a = tanggalBaku_(e.tgl_mulai), b = tanggalBaku_(e.tgl_selesai);
  e.tgl_mulai = a || b; e.tgl_selesai = b || a;
  return e;
}
function buildMaster_() {
  var settings = {};
  rows_('SETTINGS').forEach(function (r) { if (r.key) settings[r.key] = r.value; });
  var pt = {}, prodi = {}, ketatan = {}, syaratKed = {}, struktur = {};
  rows_('MASTER_PT').forEach(function (r) { if (r.pt_id) pt[r.pt_id] = strip_(r); });
  rows_('MASTER_PRODI').forEach(function (r) { if (r.prodi_id) prodi[r.prodi_id] = strip_(r); });
  rows_('MASTER_KETATAN').forEach(function (r) { (ketatan[r.prodi_id] = ketatan[r.prodi_id] || []).push(strip_(r)); });
  rows_('SYARAT_KEDINASAN').forEach(function (r) { if (r.pt_id) syaratKed[r.pt_id] = strip_(r); });
  rows_('STRUKTUR_TES').forEach(function (r) { (struktur[r.jenis_tes] = struktur[r.jenis_tes] || []).push(strip_(r)); });
  Object.keys(struktur).forEach(function (k) { struktur[k].sort(function (a, b) { return (+a.urutan || 0) - (+b.urutan || 0); }); });
  var amb = rows_('AMBANG_SKD').slice().sort(function (a, b) { return (+b.tahun || 0) - (+a.tahun || 0); })[0] || null;
  return {
    settings: settings, pt: pt, prodi: prodi, ketatan: ketatan, syaratKed: syaratKed, struktur: struktur,
    ambangSkd: amb ? strip_(amb) : null,
    kalender: rows_('KALENDER_SELEKSI').map(strip_).map(bakuJadwal_),
    dokumen: rows_('DOKUMEN_JALUR').map(strip_),
    jalur: rows_('MASTER_JALUR').map(strip_),
    beasiswa: rows_('MASTER_BEASISWA').map(strip_),
    poin: rows_('POIN_PRESTASI').map(strip_),
    mapel: rows_('MASTER_MAPEL').map(strip_),
    // sheet baru (v1.2.0): database lama tanpa sheet ini tetap berjalan sampai menu Setup dijalankan
    pengumuman: (function () { try { return rows_('PENGUMUMAN').map(strip_); } catch (e) { return []; } })()
  };
}
function setting_(k, def) {
  // login & pemeriksaan sesi cukup membaca sheet SETTINGS (kecil), tidak perlu memuat seluruh data master (±0,5 MB)
  var v, kk = 'I:SETTINGS:__peta';
  if (MEMO_.__master) v = MEMO_.__master.settings[k];
  else {
    if (!MEMO_[kk]) { var peta = {}; rows_('SETTINGS').forEach(function (r) { if (r.key) peta[r.key] = r.value; }); MEMO_[kk] = peta; }
    v = MEMO_[kk][k];
  }
  return v === undefined || v === '' ? def : v;
}

// ============================================================ AUTH
/** Semua properti script sekali baca per permintaan (dibaca: pepper dan penanda perapian akun). */
function properti_() {
  if (MEMO_.__prop) return MEMO_.__prop;
  var p = PropertiesService.getScriptProperties();
  var o = p.getProperties ? p.getProperties() : { PEPPER: p.getProperty('PEPPER'), AKUN_RAPI_RENCANA: p.getProperty('AKUN_RAPI_RENCANA') };
  return (MEMO_.__prop = o || {});
}
/** SHA-256 murni JavaScript (hasilnya sama dengan Utilities.computeDigest, tanpa 64 panggilan layanan Google per login). */
var K256_ = null;
function sha256_(b) {
  var i, j;
  if (!K256_) {
    K256_ = { k: [], h: [] };
    for (var c = 2; K256_.k.length < 64; c++) {
      var prima = true;
      for (i = 2; i * i <= c; i++) if (c % i === 0) { prima = false; break; }
      if (!prima) continue;
      var frak = function (x) { return ((x - Math.floor(x)) * 4294967296) | 0; };
      if (K256_.h.length < 8) K256_.h.push(frak(Math.pow(c, 1 / 2)));
      K256_.k.push(frak(Math.pow(c, 1 / 3)));
    }
  }
  var K = K256_.k, H = K256_.h.slice(), n = b.length, blok = ((n + 8) >> 6) + 1, w = new Array(64), m = new Array(blok * 16);
  for (i = 0; i < m.length; i++) m[i] = 0;
  for (i = 0; i < n; i++) m[i >> 2] |= b[i] << (24 - (i % 4) * 8);
  m[n >> 2] |= 0x80 << (24 - (n % 4) * 8);
  m[m.length - 1] = n * 8;
  var r = function (x, y) { return (x >>> y) | (x << (32 - y)); };
  for (i = 0; i < m.length; i += 16) {
    var a = H[0], bb = H[1], cc = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (j = 0; j < 64; j++) {
      if (j < 16) w[j] = m[i + j] | 0;
      else {
        var s0 = r(w[j - 15], 7) ^ r(w[j - 15], 18) ^ (w[j - 15] >>> 3), s1 = r(w[j - 2], 17) ^ r(w[j - 2], 19) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
      }
      var t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[j] + w[j]) | 0;
      var t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & cc) ^ (bb & cc))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = cc; cc = bb; bb = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + cc) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  var out = [];
  for (i = 0; i < 8; i++) for (j = 24; j >= 0; j -= 8) out.push((H[i] >>> j) & 255);
  return out;
}
function utf8_(s) { var t = unescape(encodeURIComponent(s)), a = new Array(t.length); for (var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; }
function shaHex_(s) {
  var b;
  try { b = utf8_(s); } catch (e) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }   // teks tidak lazim
  return hex_(sha256_(b));
}
function hmacHex_(kunci, teks) {
  var k = utf8_(kunci), ip = [], op = [];
  if (k.length > 64) k = sha256_(k);
  for (var i = 0; i < 64; i++) { var x = k[i] || 0; ip.push(x ^ 0x36); op.push(x ^ 0x5c); }
  return hex_(sha256_(op.concat(sha256_(ip.concat(utf8_(teks))))));
}
function pepper_() {
  var v = properti_().PEPPER;
  if (v) return v;
  var p = PropertiesService.getScriptProperties();
  MEMO_.__prop = null;
  return withLock_(function () {
    var v2 = p.getProperty('PEPPER');
    if (!v2) { v2 = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('PEPPER', v2); }
    return v2;
  });
}
function hash_(pwd, salt) {
  var pepper = pepper_(), h = salt + '|' + pwd + '|' + pepper;
  for (var i = 0; i < 64; i++) h = shaHex_(h + salt);
  return h;
}
/** Password awal yang disiapkan langsung di file database (sebelum pepper aplikasi dibuat): 'awal$' + hash tanpa pepper.
 *  Saat pemiliknya pertama kali masuk, hash ini otomatis diganti dengan hash biasa (dengan pepper). */
var AWAL_ = 'awal$';
function hashAwal_(pwd, salt) {
  var h = salt + '|' + pwd + '|';
  for (var i = 0; i < 64; i++) h = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt, Utilities.Charset.UTF_8));
  return AWAL_ + h;
}
function passwordAwal_(row) { return String(row.password_hash || '').indexOf(AWAL_) === 0; }
function cocokPassword_(pwd, row) {
  return passwordAwal_(row) ? hashAwal_(pwd, String(row.salt || '')) === String(row.password_hash) : hash_(pwd, row.salt) === row.password_hash;
}
function cekPasswordBaru_(p) {
  p = String(p || '');
  if (p.length < 8 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) fail_('VALIDASI', 'Password minimal 8 karakter dan berisi huruf serta angka');
  return p;
}
function rateLimit_(key, max, detik) {
  var c = cache_(), k = 'RL:' + key, n = +(c.get(k) || 0);
  if (n >= max) fail_('BATAS_PERCOBAAN', 'Terlalu banyak percobaan. Coba lagi nanti.');
  c.put(k, String(n + 1), detik);
}
function rlCek_(key, max) { if (+(cache_().get('RL:' + key) || 0) >= max) fail_('BATAS_PERCOBAAN', 'Terlalu banyak percobaan. Coba lagi nanti.'); }
function rlTambah_(key, detik) { var c = cache_(), k = 'RL:' + key; c.put(k, String(+(c.get(k) || 0) + 1), detik); }
/** Sesi menyimpan user_id, username pemilik, dan waktu dibuat. Sesi hanya berlaku untuk akun dengan ID DAN username itu,
 *  dan tidak berlaku lagi bila dibuat sebelum penanda sesi_sejak di akun (password direset, akun dinonaktifkan, dll.). */
var AWAL_TOKEN_ = 'cd1|';
/** Tanda masuk bertanda tangan (v1.8.0): isi sesi ada di token itu sendiri dan ditandatangani dengan kunci rahasia server, jadi login
 *  tidak membuka atau menulis spreadsheet sama sekali. Sheet SESSIONS hanya mencatat pengecualian: sesi yang keluar (logout) atau
 *  yang dipertahankan saat ganti password. Reset/nonaktif akun tetap memutus sesi lewat sesi_sejak dan status di USERS. */
function buatSesi_(user, sejak) {
  if (UJI_KERING_) fail_('UJI_KERING', 'aksi baca mencoba menulis data');
  var jam = +setting_('sesi_jam', 8) || 8;
  var isi = AWAL_TOKEN_ + [user.user_id, str_(user.username).toLowerCase(), sejak || nowMs_(), addMinutes_(jam * 60),
    Utilities.getUuid().replace(/-/g, '')].map(encodeURIComponent).join('|');
  return isi + '|' + tandaToken_(isi);
}
function tandaToken_(isi) { return hmacHex_('cd-sesi|' + pepper_(), isi); }
function tokenBertanda_(token) { return String(token).indexOf(AWAL_TOKEN_) === 0; }
/** Isi token bertanda tangan, atau null bila tidak sah (diubah, dipalsukan, atau dari kunci server lain). */
function bacaToken_(token) {
  try {
    var i = token.lastIndexOf('|'), isi = token.slice(0, i), p = isi.split('|');
    if (p.length !== 6 || tandaToken_(isi) !== token.slice(i + 1)) return null;
    p = p.map(decodeURIComponent);
    return { u: p[1], n: p[2], c: p[3], e: p[4], j: p[5] };
  } catch (e) { return null; }
}
/** Pengenal sesi di sheet SESSIONS: token lama apa adanya, token bertanda tangan cukup nomor acaknya (token asli tidak disimpan). */
function idSesi_(token) { if (!tokenBertanda_(token)) return token; var t = bacaToken_(token); return t ? 'J:' + t.j : ''; }
/** Catat pengecualian untuk satu sesi (dipanggil di dalam kunci). */
function catatSesi_(token, patch) {
  var id = idSesi_(token);
  if (!id) return;
  invalidate_('SESSIONS');
  var s = rows_('SESSIONS').filter(function (r) { return r.token === id; })[0];
  if (s) return update_('SESSIONS', s, patch);
  if (!tokenBertanda_(token)) return;
  var t = bacaToken_(token), o = { token: id, user_id: t.u, username: t.n, created_at: t.c, expired_at: t.e };
  for (var k in patch) o[k] = patch[k];
  pastikanKolom_('SESSIONS', ['username']);
  append_('SESSIONS', [o]);
}
function simpanSesiCache_(token, ses, detik) {
  cache_().put('SES:' + token, JSON.stringify({ u: str_(ses.u), e: str_(ses.e), n: ses.n === null || ses.n === undefined ? null : str_(ses.n).toLowerCase(), c: str_(ses.c) }), detik || 21600);
}
/** Isi cache sesi (JSON {u,e,n,c}). Format lama "user_id|kedaluwarsa" dari versi sebelum 1.4.2 diabaikan (dibaca dari sheet). */
function bacaSesiCache_(hit) {
  if (!hit || String(hit).charAt(0) !== '{') return null;
  try { var o = JSON.parse(hit); return { u: str_(o.u), e: str_(o.e), n: o.n === null || o.n === undefined || o.n === '' ? null : str_(o.n), c: str_(o.c) }; } catch (e) { return null; }
}
function requireUser_(token) {
  token = str_(token);
  if (token.length < 32) fail_('SESI_BERAKHIR');
  prefetchTabel_(['USERS', 'SESSIONS', 'SETTINGS', 'SISWA']);
  var ses;
  if (tokenBertanda_(token)) {
    ses = bacaToken_(token);
    if (!ses) fail_('SESI_BERAKHIR');
    rows_('SESSIONS').forEach(function (r) {
      if (r.token !== 'J:' + ses.j) return;
      if (str_(r.expired_at) < ses.e) ses.e = str_(r.expired_at);
      ses.c = str_(r.created_at); ses.n = str_(r.username).toLowerCase();
    });
  } else ses = bacaSesiCache_(cache_().get('SES:' + token));
  if (!ses) {
    var s = rows_('SESSIONS').filter(function (r) { return r.token === token; })[0];
    if (!s) fail_('SESI_BERAKHIR');
    ses = { u: str_(s.user_id), e: str_(s.expired_at), n: str_(s.username) === '' ? null : str_(s.username).toLowerCase(), c: str_(s.created_at) };
    if (ses.n !== null && ses.e > now_()) simpanSesiCache_(token, ses);
  }
  var tolak = function () { cache_().remove('SES:' + token); fail_('SESI_BERAKHIR'); };
  // sesi tanpa username (dibuat sebelum v1.4.2) tidak bisa dipastikan pemiliknya: pemiliknya cukup masuk lagi sekali
  if (ses.n === null || !ses.e || ses.e <= now_()) tolak();
  if (grupAkun_().ganda.length || rencanaRapiAda_()) pastikanAkunUnik_();
  // dicari lewat ID DAN username: sesi tidak pernah berpindah ke akun lain walau ID-nya ganda atau barisnya ditimpa
  var g = (grupAkun_().per[ses.u] || []).filter(function (x) { return samaUsername_(x.username, ses.n); });
  if (g.length !== 1) tolak();
  var u = g[0];
  if (str_(u.sesi_sejak) && (!ses.c || ses.c < str_(u.sesi_sejak))) tolak();
  // "terkunci" hanya menahan percobaan password; sesi yang sudah berjalan tidak ikut diputus oleh orang yang salah menebak
  if (u.status !== 'aktif' && u.status !== 'terkunci') fail_('SESI_BERAKHIR');
  var user = strip_(u);
  delete user.password_hash; delete user.salt;
  user._token = token;
  return user;
}

// ============================================================ IDENTITAS AKUN (v1.4.2)
// Setiap akun wajib punya user_id unik. Baris yang disalin atau diketik manual di sheet USERS bisa membuat dua akun ber-ID
// sama; dulu aplikasi lalu memakai baris pertama, sehingga reset password, login, dan sesi bisa mengenai akun lain (misalnya
// reset akun guru BK justru mengganti password admin). Sekarang ID ganda dirapikan otomatis pada permintaan pertama yang
// melihatnya, dan setiap operasi akun memakai baris yang tepat (user_id + username), tidak pernah "baris pertama".

/** Baris USERS per user_id. Memo per permintaan berawalan I:USERS: sehingga ikut terhapus setiap kali USERS berubah. */
function grupAkun_() {
  var key = 'I:USERS:__grup';
  if (MEMO_[key]) return MEMO_[key];
  var per = {}, ganda = [];
  rows_('USERS').forEach(function (u) {
    var id = str_(u.user_id);
    if (!id) return;
    if (per[id]) { per[id].push(u); if (per[id].length === 2) ganda.push(id); }
    else per[id] = [u];
  });
  return (MEMO_[key] = { per: per, ganda: ganda });
}
function samaUsername_(a, b) { return str_(a).toLowerCase() === str_(b).toLowerCase(); }
var KUNCI_RENCANA_RAPI_ = 'AKUN_RAPI_RENCANA';
function rencanaRapiAda_() {
  if (MEMO_.__rencanaCek === undefined) MEMO_.__rencanaCek = !!properti_()[KUNCI_RENCANA_RAPI_];
  return MEMO_.__rencanaCek;
}

/** Rapikan ID akun ganda (paling banyak sekali per permintaan; perapian yang terhenti di tengah dilanjutkan). Mengembalikan
 *  ID yang terlihat ganda pada permintaan ini: operasi yang memakai ID itu ditolak, karena dipilih saat datanya masih ganda. */
function pastikanAkunUnik_() {
  if (MEMO_.__akunRapi) return MEMO_.__akunRapi;
  var ids = grupAkun_().ganda.slice();
  if (!ids.length && !rencanaRapiAda_()) return (MEMO_.__akunRapi = []);
  var lap = { perbaikan: [] };
  try {
    withLock_(function () { return perbaikiAkunGanda_(lap); }).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
  } catch (e) {
    console.error('perapian ID akun ganda gagal; dilanjutkan pada permintaan berikutnya', e);
  }
  MEMO_.__akunRapi = ids;
  MEMO_.__rencanaCek = undefined;
  MEMO_.__prop = null;
  if (lap.perbaikan.length) {
    try { PropertiesService.getScriptProperties().setProperty('AKUN_DIRAPIKAN', JSON.stringify({ waktu: now_(), baris: lap.perbaikan }).slice(0, 8000)); } catch (e) { /* abaikan */ }
    audit_({ user_id: 'sistem' }, 'perbaikan_akun_ganda', 'USERS', ids.join(', '), lap.perbaikan.join(' | ').slice(0, 1900));
    try { append_('IMPOR_LOG', [{ waktu: now_(), jenis: 'perbaikan_akun_ganda', catatan: lap.perbaikan.join('\n').slice(0, 45000) }]); } catch (e) { console.warn('IMPOR_LOG gagal', e); }
  }
  return ids;
}

function ringkasAkun_(u) { return { username: str_(u.username), role: str_(u.role), ref_id: str_(u.ref_id), nama: str_(u.nama) }; }
function samaAkun_(u, a) { return samaUsername_(u.username, a.username) && str_(u.role) === a.role && str_(u.ref_id) === a.ref_id; }

/** Dijalankan di dalam kunci. Urutan aman dan bisa dilanjutkan bila terhenti:
 *  1) rencana disimpan (akun yang tercatat paling awal mempertahankan ID; akun lain mendapat ID baru dari blok yang dipesan),
 *  2) semua sesi ID itu diakhiri, 3) ID baru ditulis ke baris yang tepat, 4) data yang jelas miliknya ikut dipindahkan,
 *  5) rencana dihapus. Setiap langkah idempoten, jadi menjalankannya ulang tidak mengubah apa pun yang sudah benar. */
function perbaikiAkunGanda_(lap) {
  lap = lap || { perbaikan: [] };
  lap.perbaikan = lap.perbaikan || [];
  var props = PropertiesService.getScriptProperties(), rencana = null;
  try { rencana = JSON.parse(props.getProperty(KUNCI_RENCANA_RAPI_) || 'null'); } catch (e) { rencana = null; }
  invalidate_('USERS');
  var grup = grupAkun_(), lanjutan = !!(rencana && rencana.length);
  if (!lanjutan) {
    if (!grup.ganda.length) { props.deleteProperty(KUNCI_RENCANA_RAPI_); return []; }
    rencana = [];
    grup.ganda.forEach(function (id) {
      var g = grup.per[id].slice().sort(function (a, b) {
        var x = String(a.created_at || '9999'), y = String(b.created_at || '9999');
        return x < y ? -1 : x > y ? 1 : a._row - b._row;
      });
      g.slice(1).forEach(function (u) { rencana.push({ lama: id, akun: ringkasAkun_(u), tetap: ringkasAkun_(g[0]) }); });
    });
    // satu properti maks. ±9 KB: bila akun gandanya sangat banyak, sisanya dikerjakan pada permintaan berikutnya
    while (rencana.length > 1 && JSON.stringify(rencana).length > 7000) rencana.pop();
    var awal = +nextId_('USERS', 'user_id', 'USR-', 5, rencana.length).replace('USR-', '');
    rencana.forEach(function (p, i) { var n = String(awal + i); while (n.length < 5) n = '0' + n; p.baru = 'USR-' + n; });
    props.setProperty(KUNCI_RENCANA_RAPI_, JSON.stringify(rencana));
  }
  var ids = [];
  rencana.forEach(function (p) { if (ids.indexOf(p.lama) < 0) ids.push(p.lama); });
  var nSesi = akhiriSesiId_(ids);
  rencana.forEach(function (p) {
    invalidate_('USERS');
    // ID baru dipesan khusus untuk rencana ini: bila sudah ada di USERS, langkah ini sudah dijalankan pada percobaan sebelumnya
    if ((grupAkun_().per[p.baru] || []).length) return;
    var semua = grupAkun_().per[p.lama] || [];
    if (semua.length < 2) return;   // sudah dirapikan pada percobaan sebelumnya
    var calon = semua.filter(function (u) { return samaAkun_(u, p.akun); });
    if (!calon.length) return;
    // baris salinan persis (data sama dengan akun yang dipertahankan): yang dipindah adalah salinan yang tercatat terakhir
    var u = calon.length > 1 ? calon.slice().sort(function (a, b) { var x = String(a.created_at || '9999'), y = String(b.created_at || '9999'); return x < y ? -1 : x > y ? 1 : a._row - b._row; }).pop() : calon[0];
    update_('USERS', u, { user_id: p.baru });
    lap.perbaikan.push('Akun ' + p.akun.username + ' (' + p.akun.role + ') memakai ID ' + p.lama + ' yang sama dengan akun ' +
      p.tetap.username + ' (' + p.tetap.role + '). Akun ' + p.akun.username + ' kini ' + p.baru + '.');
  });
  pindahkanReferensiAkun_(rencana, lap);
  props.deleteProperty(KUNCI_RENCANA_RAPI_);
  if (nSesi) lap.perbaikan.push(nSesi + ' sesi masuk dengan ID ganda diakhiri; pemiliknya cukup masuk lagi.');
  invalidate_('USERS');
  // akun ganda yang belum masuk rencana (sangat banyak) dikerjakan pada permintaan berikutnya
  if (grupAkun_().ganda.length) { MEMO_.__rencanaCek = undefined; }
  return ids;
}

var PERAN_STAF_REF_ = ['wali', 'bk', 'pimsek', 'admin'];
/** Pindahkan referensi yang PASTI milik akun yang diberi ID baru. Yang tidak bisa dipastikan dibiarkan pada pemilik ID lama
 *  dan dilaporkan bila menyangkut akses ke data siswa (tautan orang tua, pengajuan konseling). */
function pindahkanReferensiAkun_(rencana, lap) {
  if (!rencana.length) return;
  var per = {};
  rencana.forEach(function (p) { (per[p.lama] = per[p.lama] || []).push(p); });
  var calon = function (id) {
    var g = per[id];
    return g ? [{ akun: g[0].tetap, id: id }].concat(g.map(function (p) { return { akun: p.akun, id: p.baru }; })) : null;
  };
  var staf = function (a) { return PERAN_STAF_REF_.indexOf(a.role) >= 0; };
  var siswaIni = function (a, r) { return a.role === 'siswa' && padNisn_(a.ref_id) === padNisn_(r.nisn); };
  var aturan = [
    { sheet: 'SISWA', kolom: 'user_id', milik: siswaIni },
    { sheet: 'PARENT_LINK', kolom: 'parent_user_id', milik: function (a) { return a.role === 'ortu'; }, lapor: true },
    { sheet: 'MENTORING', kolom: 'staf_user_id', milik: staf },
    { sheet: 'KONSELING', kolom: 'staf_user_id', milik: staf },
    { sheet: 'KONSELING', kolom: 'pengaju_user_id', lapor: true, milik: function (a, r) {
      return /^orang tua/i.test(str_(r.diajukan_oleh)) ? a.role === 'ortu' && (str_(r.diajukan_oleh).toLowerCase() === ('orang tua: ' + a.nama).toLowerCase() || !/:/.test(str_(r.diajukan_oleh))) : siswaIni(a, r);
    } },
    { sheet: 'PERMINTAAN_RESET', kolom: 'user_id', milik: function (a, r) { return samaUsername_(a.username, r.username); } },
    { sheet: 'HASIL_TO', kolom: 'input_oleh', milik: function (a, r) { return siswaIni(a, r) || staf(a); } },
    { sheet: 'PRESTASI', kolom: 'input_oleh', milik: function (a, r) { return siswaIni(a, r) || staf(a); } },
    { sheet: 'ALUMNI', kolom: 'input_oleh', milik: function (a, r) { return siswaIni(a, r) || staf(a); } }
  ];
  aturan.forEach(function (at) {
    var n = 0, ragu = 0;
    try {
      n = ubahKolom_(at.sheet, at.kolom, function (v, r) {
        var c = calon(v);
        if (!c) return undefined;
        var cocok = c.filter(function (x) { return at.milik(x.akun, r); });
        if (cocok.length !== 1) { ragu++; return undefined; }
        return cocok[0].id;
      });
    } catch (e) { if (!/SHEET_TIDAK_ADA/.test(String(e && e.message))) throw e; }
    if (n) lap.perbaikan.push(at.sheet + '.' + at.kolom + ': ' + n + ' baris dipindahkan ke ID baru pemiliknya.');
    if (ragu && at.lapor) lap.perbaikan.push('PERLU DICEK: ' + ragu + ' baris ' + at.sheet + '.' + at.kolom + ' memakai ID ganda dan tidak bisa dipastikan pemiliknya, jadi tetap pada akun yang mempertahankan ID. Periksa di sheet ' + at.sheet + '.');
  });
  // notifikasi lama untuk ID ganda tidak bisa dipastikan penerimanya: disembunyikan dari semua akun
  try {
    var nn = ubahKolom_('NOTIFIKASI', 'user_id', function (v) { return per[v] ? '' : undefined; });
    if (nn) lap.perbaikan.push(nn + ' notifikasi lama untuk ID ganda disembunyikan.');
  } catch (e) { if (!/SHEET_TIDAK_ADA/.test(String(e && e.message))) throw e; }
}

/** Ubah satu kolom sekaligus (satu baca, satu tulis). fn(nilaiTeks, barisLengkap) → nilai baru, atau undefined bila tetap. */
function ubahKolom_(name, kolom, fn) {
  invalidate_(name);
  var t = table_(name), c = t.header.indexOf(kolom), last = t.sheet.getLastRow();
  if (c < 0 || last < 2) return 0;
  var rng = t.sheet.getRange(2, c + 1, last - 1, 1), vals = rng.getValues(), n = 0;
  t.rows.forEach(function (r) {
    var i = r._row - 2, lama = str_(vals[i][0]), baru = fn(lama, r);
    if (baru !== undefined && str_(baru) !== lama) { vals[i][0] = cellVal_(kolom, baru); n++; }
  });
  if (n) { tandaiTulis_(name); rng.setValues(vals); }
  invalidate_(name);
  return n;
}

/** Akhiri semua sesi milik ID-ID ini, kecuali token `kecuali` (yang sedang dipakai). Penanda sesi_sejak di akun membuat sesi
 *  lama tidak berlaku walau sempat tersimpan ulang di cache. Mengembalikan jumlah sesi yang masih berlaku sebelumnya. */
function akhiriSesiId_(ids, kecuali) {
  var set = {}, kini = now_(), sejak = nowMs_(), n = 0, idKecuali = kecuali ? idSesi_(kecuali) : '';
  (ids || []).forEach(function (i) { if (str_(i)) set[str_(i)] = 1; });
  var kena = function (r) { return set[str_(r.user_id)] && (!kecuali || r.token !== idKecuali); };
  pastikanKolom_('USERS', ['sesi_sejak']);
  ubahKolom_('USERS', 'sesi_sejak', function (v, r) { return set[str_(r.user_id)] ? sejak : undefined; });
  invalidate_('SESSIONS');
  rows_('SESSIONS').forEach(function (r) {
    if (!kena(r)) return;
    cache_().remove('SES:' + r.token);
    if (String(r.expired_at) > kini) n++;
  });
  if (n) ubahKolom_('SESSIONS', 'expired_at', function (v, r) { return kena(r) && String(r.expired_at) > kini ? '2000-01-01 00:00:00' : undefined; });
  if (kecuali) {
    // sesi yang sedang dipakai diperbarui waktu dibuatnya agar tetap berlaku setelah penanda sesi_sejak
    var baru = nowMs_();
    catatSesi_(kecuali, { created_at: baru });
    if (!tokenBertanda_(kecuali)) {
      var s = rows_('SESSIONS').filter(function (r) { return r.token === kecuali; })[0];
      if (s) simpanSesiCache_(kecuali, { u: s.user_id, e: s.expired_at, n: s.username, c: baru });
    }
  }
  invalidate_('USERS');
  return n;
}

/** Satu-satunya akun dengan ID ini (atau null). ID yang ganda tidak pernah ditebak. */
function akunById_(id) {
  id = str_(id);
  if (!id) return null;
  if (pastikanAkunUnik_().indexOf(id) >= 0) fail_('AKUN_DIRAPIKAN', 'Data akun baru saja dirapikan karena ada dua akun ber-ID sama. Muat ulang halaman, lalu ulangi.');
  var g = grupAkun_().per[id] || [];
  if (g.length > 1) fail_('AKUN_GANDA', 'Ada lebih dari satu akun dengan ID ' + id + '. Jalankan menu Career Deck › 6. Periksa & perbaiki data di spreadsheet, lalu coba lagi.');
  return g[0] || null;
}
/** Baris yang sama persis (user_id + username), dibaca ulang. Dipakai di dalam kunci sesaat sebelum menulis. */
function akunTepat_(a) {
  var g = (grupAkun_().per[str_(a.user_id)] || []).filter(function (u) { return samaUsername_(u.username, a.username); });
  if (g.length !== 1) gagalBasi_('USERS', 'Data akun baru saja berubah. Muat ulang lalu coba lagi.');
  return g[0];
}
/** Baris akun milik pengguna yang sedang masuk. */
function akunSaya_(user) {
  var g = (grupAkun_().per[str_(user.user_id)] || []).filter(function (u) { return samaUsername_(u.username, user.username); });
  if (g.length !== 1) fail_('SESI_BERAKHIR');
  return g[0];
}
/** Akun sasaran dari permintaan staf: harus ada, harus cocok dengan username yang dikonfirmasi di layar (wajib dikirim),
 *  dan — untuk reset/status — bukan akun sendiri. */
function akunSasaran_(p, user, aksi) {
  if (str_(p.username) === '') fail_('AKUN_BERUBAH', 'Halaman ini memakai versi lama. Muat ulang halaman (tekan Muat ulang atau F5), lalu ulangi.');
  var t = akunById_(p.user_id);
  if (!t) fail_('VALIDASI', 'Akun tidak ditemukan. Muat ulang halaman.');
  if (!samaUsername_(t.username, p.username)) fail_('AKUN_BERUBAH', 'Akun yang dipilih tidak cocok dengan data terbaru. Muat ulang halaman, lalu ulangi.');
  if (aksi) cekBukanAkunSendiri_(t, user, aksi);
  return t;
}
function cekBukanAkunSendiri_(t, user, aksi) {
  if (str_(t.user_id) === str_(user.user_id) || samaUsername_(t.username, user.username)) {
    fail_('VALIDASI', aksi === 'reset' ? 'Password akun Anda sendiri tidak direset dari sini. Gunakan menu Akun saya › Ganti password.' : 'Tidak bisa mengubah status akun sendiri');
  }
}
function publicUser_(u) {
  var o = { user_id: u.user_id, role: u.role, nama: u.nama, email: u.email, username: u.username, ref_id: u.ref_id,
    kelas_binaan: u.kelas_binaan || '', wajib_ganti: str_(u.wajib_ganti) === 'ya' };
  if (u.role === 'siswa') {
    var s = idx_('SISWA', 'nisn')[u.ref_id];
    if (s) o.siswa = { nisn: s.nisn, nama: s.nama, rombel: s.rombel, kelas: s.kelas, angkatan: s.angkatan, status: s.status || 'aktif',
      persetujuan_ortu: s.persetujuan_ortu || '', perlu_persetujuan: perluPersetujuan_(s) };
  }
  if (u.role === 'ortu') o.anak = anakList_(u);
  return o;
}
function kelasBinaan_(user) {
  return String(user.kelas_binaan || '').split(',').map(function (x) { return x.trim().toUpperCase().replace(/\s+/g, ' '); }).filter(Boolean);
}
function anak_(user) {
  return rows_('PARENT_LINK').filter(function (r) { return r.parent_user_id === user.user_id && r.status === 'aktif'; })
    .map(function (r) { return r.nisn; });
}
function anakList_(user) {
  var S = idx_('SISWA', 'nisn');
  return anak_(user).map(function (n) { var s = S[n] || {}; return { nisn: n, nama: s.nama, rombel: s.rombel, kelas: s.kelas }; });
}
function siswaByNisn_(nisn) {
  var s = idx_('SISWA', 'nisn')[padNisn_(nisn)];
  if (!s) fail_('SISWA_TIDAK_DITEMUKAN');
  return s;
}
/** mode: 'lihat' | 'ubah' */
function akses_(user, nisn, mode) {
  var s = siswaByNisn_(nisn), r = user.role;
  if (r === 'admin' || r === 'bk') return s;
  if (r === 'pimsek' && mode === 'lihat') return s;
  if (r === 'siswa' && user.ref_id === s.nisn) return s;
  if (r === 'wali' && kelasBinaan_(user).indexOf(normRombelKode_(s.rombel)) >= 0 && (s.status === 'aktif' || !s.status || (s.status === 'lulus' && s.angkatan === angkatanLulusTerakhir_()))) return s;
  if (r === 'ortu' && anak_(user).indexOf(s.nisn) >= 0) return s;
  fail_('AKSES_DITOLAK');
}
/** Kode angkatan alumni termuda (mis. A15 setelah kenaikan kelas 2027). Wali kelas hanya mengakses alumni angkatan ini. */
function angkatanLulusTerakhir_() {
  if (MEMO_.__angkLulus !== undefined) return MEMO_.__angkLulus;
  // angkatan yang sebagian besar siswanya sudah lulus (satu status "lulus" yang keliru di angkatan muda tidak menggeser alumni)
  var per = {};
  rows_('SISWA').forEach(function (s) {
    var m = String(s.angkatan || '').match(/(\d+)/);
    if (!m) return;
    var a = per[s.angkatan] = per[s.angkatan] || { n: 0, lulus: 0, no: +m[1] };
    a.n++;
    if (s.status === 'lulus') a.lulus++;
  });
  var best = '', no = -1, cadangan = '', noCad = -1;
  Object.keys(per).forEach(function (k) {
    var a = per[k];
    if (a.lulus && a.no > noCad) { noCad = a.no; cadangan = k; }
    if (a.lulus * 2 >= a.n && a.no > no) { no = a.no; best = k; }
  });
  return (MEMO_.__angkLulus = best || cadangan);
}
function lingkupSiswa_(user) {
  var all = rows_('SISWA').filter(function (s) { return s.status === 'aktif' || !s.status; });
  if (user.role === 'admin' || user.role === 'bk' || user.role === 'pimsek') return all;
  if (user.role === 'wali') { var k = kelasBinaan_(user); return all.filter(function (s) { return k.indexOf(normRombelKode_(s.rombel)) >= 0; }); }
  if (user.role === 'siswa') return all.filter(function (s) { return s.nisn === user.ref_id; });
  if (user.role === 'ortu') { var a = anak_(user); return all.filter(function (s) { return a.indexOf(s.nisn) >= 0; }); }
  return [];
}

// ---------------------------------------------------------------- publik
function A_ping() { return { versi: CD_VERSION, waktu: now_() }; }

function A_publik() {
  var m = master_(), t = today_();
  var ev = m.kalender.filter(function (e) { return e.tgl_selesai >= t; })
    .sort(function (a, b) { return a.tgl_mulai < b.tgl_mulai ? -1 : 1; }).slice(0, 6);
  return {
    app_nama: m.settings.app_nama || 'Career Deck', sekolah: m.settings.sekolah || '', tahun_ajaran: m.settings.tahun_ajaran || '',
    url_ptln: URL_PTLN_,
    url_ruang_tumbuh: /^https:\/\//.test(m.settings.url_ruang_tumbuh || '') ? m.settings.url_ruang_tumbuh : '', kontak_bantuan: m.settings.kontak_bantuan || '',
    events: ev, versi: CD_VERSION, versi_katalog: String(m.settings.versi_katalog || '1'), hari_ini: t,
    wajib_persetujuan: String(m.settings.wajib_persetujuan_ortu || 'tidak').toLowerCase() === 'ya',
    daftar_staf: typeof daftarStafDibuka_ === 'function' ? daftarStafDibuka_() : String(m.settings.daftar_staf || 'ya').toLowerCase() !== 'tidak',
    gerbang: typeof teksGerbang_ === 'function' ? teksGerbang_() : null,
    pengumuman: typeof pengumumanAktif_ === 'function' ? pengumumanAktif_() : [],
    kampus: kampusGerbang_()
  };
}

/** Kampus untuk kartu di halaman depan (v1.6.0): kampus yang paling banyak menjadi target siswa — hanya singkatan & nama kampus,
 *  tanpa jumlah dan tanpa data siswa; kampus yang dituju kurang dari 2 siswa tidak ditampilkan. Bila kurang dari 16, dilengkapi
 *  kampus yang dikenal dari MASTER_PT. Disimpan di cache (dihitung ulang paling sering sejam sekali) agar halaman depan tetap ringan. */
var KAMPUS_GERBANG_BAWAAN_ = ['UI', 'ITB', 'UGM', 'IPB', 'UNRI', 'UNAIR', 'UNDIP', 'UNPAD', 'UB', 'UNS', 'UIN SUSKA', 'ITS', 'PCR', 'TEL-U', 'POLBAN', 'PKN STAN'];
function kampusGerbang_() {
  try {
    // per jam (bukan per versi TARGET yang berganti setiap kali prediksi dihitung): daftar ini tidak perlu seketika
    var kunci = 'KG:' + cacheVer_('MASTER') + ':' + Math.floor(Date.now() / 3600000), ada = cache_().get(kunci);
    if (ada) return JSON.parse(ada);
    var m = master_(), per = {}, nisnPer = {};
    rows_('TARGET').forEach(function (t) {
      if (t.status !== 'aktif' && t.status !== 'draf') return;
      var pr = m.prodi[t.prodi_id], pt = pr ? m.pt[pr.pt_id] : null;
      if (!pt || !pt.singkatan) return;
      nisnPer[pt.pt_id] = nisnPer[pt.pt_id] || {};
      if (nisnPer[pt.pt_id][t.nisn]) return;
      nisnPer[pt.pt_id][t.nisn] = 1;
      per[pt.pt_id] = (per[pt.pt_id] || 0) + 1;
    });
    var pilih = Object.keys(per).filter(function (k) { return per[k] >= 2; }).sort(function (a, b) { return per[b] - per[a] || (a < b ? -1 : 1); }).slice(0, 16);
    var sudah = {}; pilih.forEach(function (k) { sudah[k] = 1; });
    var bySingkatan = {};
    Object.keys(m.pt).forEach(function (k) { var x = m.pt[k]; if (x.singkatan && String(x.status || 'final') === 'final') bySingkatan[String(x.singkatan).toUpperCase()] = x; });
    KAMPUS_GERBANG_BAWAAN_.forEach(function (sk) { var x = bySingkatan[sk]; if (pilih.length < 16 && x && !sudah[x.pt_id]) { pilih.push(x.pt_id); sudah[x.pt_id] = 1; } });
    var out = pilih.map(function (k) { var x = m.pt[k]; return { s: str_(x.singkatan, 24), n: str_(x.nama, 80) }; });
    cache_().put(kunci, JSON.stringify(out), 21600);
    return out;
  } catch (e) { console.warn('kampusGerbang', e); return []; }
}

/** Gambar halaman depan versi desktop (v1.6.1). Isinya ada di file Aset.gs; bila file itu belum dipasang, kosong dan
 *  halaman depan desktop memakai ilustrasi bawaan. Dipanggil browser hanya di layar lebar, lalu disimpan di browser. */
function A_gambarGerbang(p) {
  var a = typeof ASET_GERBANG_ !== 'undefined' && ASET_GERBANG_ && ASET_GERBANG_.gambar ? ASET_GERBANG_ : null;
  if (!a) return { versi: '', gambar: '' };
  if (p && p.versi && String(p.versi) === String(a.versi)) return { versi: a.versi, sama: true };
  return { versi: a.versi, lebar: a.lebar, tinggi: a.tinggi, gambar: a.gambar, tambal: a.tambal || null };
}

function A_logGerbang(p) {
  var pilihan = str_(p.pilihan);
  if (['PTLN', 'PTN_KEDINASAN', 'RUANG_TUMBUH'].indexOf(pilihan) < 0) return false;
  try { append_('LOG_GERBANG', [{ waktu: now_(), pilihan: pilihan }]); } catch (e) { /* tidak boleh menahan navigasi */ }
  return true;
}

function A_katalog(p) {
  // versi katalog ikut berubah saat data master diedit (onEdit / menu Segarkan cache), jadi browser otomatis mengunduh ulang
  var m = master_(), versi = String(m.settings.versi_katalog || '1') + ':' + CD_VERSION + ':' + cacheVer_('MASTER');
  if (p.versi && String(p.versi) === versi) return { sama: true, versi: versi };
  var pt = Object.keys(m.pt).map(function (k) { return m.pt[k]; }).filter(function (x) { return String(x.status || 'final') === 'final'; });
  var prodiCols = ['prodi_id', 'pt_id', 'nama_prodi', 'jenjang', 'rumpun', 'peminatan', 'kode_riasec', 'pg_min', 'pg_max', 'skor_estimasi', 'nilai_rapor_min', 'ukt_min', 'ukt_max', 'syarat_tags'];
  var prodi = Object.keys(m.prodi).map(function (k) { return m.prodi[k]; }).filter(function (x) { return String(x.status || 'final') === 'final'; })
    .map(function (x) { return prodiCols.map(function (c) { return x[c] === undefined ? '' : x[c]; }); });
  var pub = {};
  ['app_nama', 'sekolah', 'tahun_ajaran', 'url_ptln', 'url_ruang_tumbuh', 'kuota_eligible_persen', 'pg_posisi_aman', 'rasio_aman', 'rasio_kompetitif', 'rasio_menantang', 'batas_target', 'batas_upload_mb', 'paket_mapel_peminatan'].forEach(function (k) { pub[k] = m.settings[k]; });
  pub.url_ptln = URL_PTLN_;
  return {
    versi: versi, pt: pt, prodi_cols: prodiCols, prodi: prodi, beasiswa: m.beasiswa.filter(function (b) { return String(b.status || 'final') === 'final'; }),
    kalender: m.kalender, jalur: m.jalur, struktur: m.struktur, poin: m.poin, dokumen: m.dokumen, settings: pub,
    ambang_skd: m.ambangSkd, nama_jalur: SC.NAMA_JALUR, jalur_model: SC.JALUR_MODEL, syarat_kedinasan: m.syaratKed
  };
}

function A_cekNisn(p) {
  var nisn = padNisn_(p.nisn), tgl = isoDate_(p.tgl_lahir);
  if (!nisn || nisn.length !== 10) fail_('VALIDASI', 'NISN harus 10 digit');
  if (!tgl) fail_('VALIDASI', 'Tanggal lahir wajib diisi');
  rateLimit_('nisn:' + nisn, 10, 3600);
  var s = idx_('SISWA', 'nisn')[nisn];
  if (!s || s.tgl_lahir !== tgl || (s.status && s.status !== 'aktif')) fail_('DATA_TIDAK_COCOK', 'Data tidak ditemukan. Periksa NISN & tanggal lahir atau hubungi wali kelas.');
  // dihitung dari akun yang benar-benar ada: kolom SISWA.user_id yang basi (akunnya sudah dihapus) tidak boleh menghalangi pendaftaran
  var sudah = rows_('USERS').some(function (u) { return u.role === 'siswa' && padNisn_(u.ref_id) === nisn && u.status !== 'verifikasi'; });
  return { nama: s.nama, rombel: s.rombel, sudah_daftar: sudah };
}

function A_daftar(p) {
  var info = A_cekNisn(p);
  if (info.sudah_daftar) fail_('SUDAH_TERDAFTAR', 'NISN ini sudah punya akun. Gunakan Masuk atau minta reset password ke wali kelas/BK.');
  var pwd = cekPasswordBaru_(p.password);
  var email = str_(p.email, 120).toLowerCase();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail_('VALIDASI', 'Format email tidak valid');
  if (email && rows_('USERS').some(function (u) { return u.status !== 'verifikasi' && String(u.email).toLowerCase() === email; })) fail_('VALIDASI', 'Email sudah dipakai akun lain');
  var nisn = padNisn_(p.nisn);
  var approval = String(setting_('aktivasi_akun', 'otomatis')).toLowerCase() === 'approval';
  var user = withLock_(function () {
    invalidate_('USERS');
    if (rows_('USERS').some(function (u) { return u.role === 'siswa' && padNisn_(u.ref_id) === nisn; })) fail_('SUDAH_TERDAFTAR');
    if (email && rows_('USERS').some(function (u) { return u.status !== 'verifikasi' && (samaUsername_(u.email, email) || samaUsername_(u.username, email)); })) fail_('VALIDASI', 'Email sudah dipakai akun lain');
    if (email) buangVerifikasiEmail_(email);
    var salt = Utilities.getUuid().replace(/-/g, '');
    var u = { user_id: nextId_('USERS', 'user_id', 'USR-', 5), role: 'siswa', username: nisn, email: email, nama: info.nama,
      password_hash: hash_(pwd, salt), salt: salt, status: approval ? 'menunggu' : 'aktif', gagal_login: 0, terkunci_sampai: '',
      ref_id: nisn, kelas_binaan: '', created_at: now_(), last_login: approval ? '' : now_() };
    append_('USERS', [u]);
    var s = siswaByNisn_(nisn);
    update_('SISWA', s, { user_id: u.user_id, email: email || s.email });
    return u;
  });
  audit_(user, 'daftar_siswa', 'USERS', user.user_id, { nisn: nisn });
  if (approval) return { menunggu: true, pesan: 'Akun dibuat dan menunggu persetujuan wali kelas.' };
  return hasilMasuk_(user, buatSesi_(user), false, p);
}

/** Hapus pendaftaran guru yang belum diverifikasi dengan email ini (dipanggil di dalam kunci sebelum akun lain memakai email itu). */
function buangVerifikasiEmail_(email) {
  if (typeof hapusUserBaris_ !== 'function') return;
  rows_('USERS').filter(function (u) { return u.status === 'verifikasi' && (String(u.email).toLowerCase() === email || String(u.username).toLowerCase() === email); })
    .sort(function (a, b) { return b._row - a._row; })
    .forEach(function (u) { hapusUserBaris_(u); rows_('USERS'); });
  invalidate_('USERS');
}
function A_login(p) {
  // hanya percobaan GAGAL yang dihitung: login yang berhasil tidak menulis apa pun, jadi 400 login tidak memenuhi cache (batas 1.000 item)
  var k = 'login:' + str_(p.username, 120).toLowerCase();
  rlCek_(k, 30);
  try { return masukInti_(p); }
  catch (e) { if (/^LOGIN_GAGAL/.test(String(e && e.message))) rlTambah_(k, 900); throw e; }
}
function masukInti_(p) {
  var mulai = nowMs_();   // dicatat sebelum data akun dibaca: reset password yang terjadi sesudahnya tetap mengakhiri sesi ini
  var uname = str_(p.username, 120).toLowerCase(), pwd = String(p.password || '');
  if (!uname || !pwd) fail_('VALIDASI', 'Isi NISN/email dan password');
  var key = /^\d+$/.test(uname) ? padNisn_(uname) : uname;
  prefetchTabel_(['USERS', 'SISWA', 'SETTINGS', 'PARENT_LINK']);
  pastikanAkunUnik_();
  var cari = function () {
    return rows_('USERS').filter(function (x) {
      var un = /^\d+$/.test(str_(x.username)) ? padNisn_(x.username) : str_(x.username).toLowerCase();
      return un === key || (x.email && samaUsername_(x.email, key));
    });
  };
  var daftar = cari();
  // siswa yang mengetik NIS sekolah (bukan NISN): dicocokkan ke NISN-nya bila NIS itu milik tepat satu siswa
  if (!daftar.length && /^\d+$/.test(uname)) {
    var nis = rows_('SISWA').filter(function (s) { return str_(s.nis) === uname && s.nisn; });
    if (nis.length === 1) { key = nis[0].nisn; daftar = cari(); }
  }
  // akun admin awal permintaan sekolah (Setup.gs) dibuat otomatis bila belum ada, misalnya menu Setup belum dijalankan
  if (!daftar.length && typeof adminAwalUntuk_ === 'function' && adminAwalUntuk_(key) && pastikanAdminAwal_(key).length) { invalidate_('USERS'); daftar = cari(); }
  if (!daftar.length) fail_('LOGIN_GAGAL', 'NISN/email atau password salah');
  var u = daftar[0];
  if (daftar.length > 1) {
    // NISN/email yang sama tercatat di lebih dari satu baris (sheet diedit manual): hanya akun yang password-nya cocok
    // yang dipakai, dan tidak ada akun yang dikunci karena salah tebak di antara baris kembar
    var cocok = daftar.filter(function (x) { return x.status !== 'verifikasi' && cocokPassword_(pwd, x); });
    if (!cocok.length) fail_('LOGIN_GAGAL', 'NISN/email atau password salah');
    u = cocok.length === 1 ? cocok[0] : pilihAkunKembar_(cocok);
  }
  var st = str_(u.status);
  if (st === 'nonaktif') fail_('AKUN_NONAKTIF', 'Akun dinonaktifkan. Hubungi admin.');
  if (st === 'menunggu' || st === 'verifikasi') {
    // status pendaftaran hanya disebut kepada pemilik password, agar orang lain tidak bisa mengecek pendaftaran seseorang
    if (!cocokPassword_(pwd, u)) fail_('LOGIN_GAGAL', 'NISN/email atau password salah');
    if (st === 'verifikasi') fail_('AKUN_BELUM_VERIFIKASI', 'Email belum diverifikasi. Buka Daftar akun guru, isi lagi dengan email yang sama, lalu masukkan kode yang dikirim ke email.');
    fail_('AKUN_MENUNGGU', u.role === 'siswa' ? 'Akun menunggu persetujuan wali kelas.' : 'Akun menunggu persetujuan admin sekolah. Anda bisa masuk setelah pendaftaran disetujui.');
  }
  // status lain yang diketik manual (mis. "tidak aktif", "blokir") tidak pernah dianggap aktif
  if (['', 'aktif', 'terkunci'].indexOf(st) < 0) fail_('AKUN_NONAKTIF', 'Akun tidak aktif (status "' + st + '"). Hubungi admin sekolah.');
  var max = +setting_('max_login_gagal', 5) || 5, menit = +setting_('kunci_menit', 15) || 15;
  if (st === 'terkunci' && u.terkunci_sampai && u.terkunci_sampai > now_()) {
    fail_('TERKUNCI', 'Akun terkunci sampai ' + u.terkunci_sampai.slice(11, 16) + ' karena terlalu banyak percobaan.');
  }
  // jalur cepat (hampir semua login): akun aktif tanpa catatan salah password → tidak ada yang perlu ditulis ke USERS,
  // jadi tidak ikut antre kunci. Status akun & reset password tetap diperiksa ulang di setiap permintaan (requireUser_).
  if (st === 'aktif' && !(+u.gagal_login) && !str_(u.terkunci_sampai) && !passwordAwal_(u) && cocokPassword_(pwd, u)) {
    return hasilMasuk_(u, buatSesi_(u, mulai), str_(u.wajib_ganti) === 'ya', p);
  }
  var masuk = withLock_(function () {
    invalidate_('USERS');
    var row = akunTepat_(u);   // baris akun yang dicari lewat NISN/email, bukan "baris pertama dengan ID ini"
    // status dibaca ulang di dalam kunci: penonaktifan yang baru saja disimpan tidak dibatalkan oleh login ini
    var stKini = str_(row.status);
    if (['', 'aktif', 'terkunci'].indexOf(stKini) < 0) fail_('AKUN_NONAKTIF', 'Akun tidak aktif. Hubungi admin sekolah.');
    if (stKini === 'terkunci' && row.terkunci_sampai && row.terkunci_sampai > now_()) fail_('TERKUNCI', 'Akun terkunci sampai ' + String(row.terkunci_sampai).slice(11, 16) + ' karena terlalu banyak percobaan.');
    if (!cocokPassword_(pwd, row)) {
      if (daftar.length > 1) fail_('LOGIN_GAGAL', 'NISN/email atau password salah');
      var g = (+row.gagal_login || 0) + 1;
      var patch = { gagal_login: g };
      if (g >= max) { patch.status = 'terkunci'; patch.terkunci_sampai = addMinutes_(menit); patch.gagal_login = 0; }
      update_('USERS', row, patch);
      fail_('LOGIN_GAGAL', 'NISN/email atau password salah');
    }
    var ok = { gagal_login: 0, terkunci_sampai: '', last_login: now_() }, awal = passwordAwal_(row);
    if (stKini !== 'aktif') ok.status = 'aktif';   // hanya dari kosong atau "terkunci" yang sudah lewat waktunya
    if (awal) {
      var s2 = Utilities.getUuid().replace(/-/g, '');
      ok.salt = s2; ok.password_hash = hash_(pwd, s2);
      pastikanKolom_('USERS', ['wajib_ganti']);
      ok.wajib_ganti = 'ya';   // password awal yang disepakati harus diganti sebelum aplikasi dipakai
    }
    update_('USERS', row, ok);
    return { row: row, token: buatSesi_(row, mulai), ganti: awal || str_(row.wajib_ganti) === 'ya' };
  });
  return hasilMasuk_(masuk.row, masuk.token, masuk.ganti, p);
}
/** Jawaban masuk. Untuk siswa & orang tua data beranda ikut dikirim (p.lengkap), sehingga beranda terbuka tanpa panggilan kedua. */
function hasilMasuk_(row, token, ganti, p) {
  var out = { token: token, user: publicUser_(row), ganti_password: !!ganti };
  if (p && p.lengkap && !ganti && (row.role === 'siswa' || row.role === 'ortu')) {
    try {
      var u = strip_(row);
      delete u.password_hash; delete u.salt;
      var nisn = u.role === 'siswa' ? u.ref_id : (anak_(u)[0] || '');
      var hs = u.role === 'siswa' ? hsBaca_(padNisn_(nisn)) : null;
      if (hs) { akses_(u, nisn, 'lihat'); out.detail = hs; }
      else if (nisn && !ramai_()) out.detail = A_siswa({ nisn: nisn }, u);
    } catch (e) { console.warn('data beranda saat masuk dilewati', e); }
  }
  return out;
}
/** Dikirim aplikasi 20–180 detik setelah masuk (waktunya acak), jadi pencatatan tidak pernah memberatkan saat satu sekolah login serentak. */
function A_catatMasuk(p, user) {
  try {
    var sh = ss_().getSheetByName('LOG_MASUK');
    if (!sh) { withLock_(function () { pastikanSheet_('LOG_MASUK', ['waktu', 'user_id']); }, 1500); sh = ss_().getSheetByName('LOG_MASUK'); }
    if (sh) sh.appendRow([cellVal_('waktu', now_()), user.user_id]);   // appendRow atomik: tanpa antre kunci
  } catch (e) { /* hanya catatan */ }
  return true;
}
/** Waktu masuk terakhir per akun (login tidak lagi menulis ke USERS). */
function masukTerakhir_() {
  var m = {};
  try { rows_('LOG_MASUK').forEach(function (r) { var w = str_(r.waktu).slice(0, 19), k = str_(r.user_id); if (w && (!m[k] || m[k] < w)) m[k] = w; }); } catch (e) { /* sheet belum ada */ }
  return m;
}
/** Beberapa baris kembar (NISN/email & password sama): pakai akun siswa yang tertaut di data SISWA, atau akun aktif yang
 *  tercatat paling awal. Baris kembar tetap dilaporkan di Admin › Alat & diagnostik agar dirapikan. */
function pilihAkunKembar_(list) {
  var S = idx_('SISWA', 'nisn');
  var tertaut = list.filter(function (u) { return u.role === 'siswa' && S[u.ref_id] && str_(S[u.ref_id].user_id) === str_(u.user_id); });
  if (tertaut.length === 1) return tertaut[0];
  var aktif = list.filter(function (u) { return u.status === 'aktif'; });
  return (aktif.length ? aktif : list).slice().sort(function (a, b) {
    var x = String(a.created_at || '9999'), y = String(b.created_at || '9999');
    return x < y ? -1 : x > y ? 1 : a._row - b._row;
  })[0];
}

function A_daftarOrtu(p) {
  var kode = str_(p.kode, 12).toUpperCase(), nama = str_(p.nama, 80), email = str_(p.email, 120).toLowerCase();
  if (!kode || !nama || !email) fail_('VALIDASI', 'Lengkapi kode, nama, dan email');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail_('VALIDASI', 'Format email tidak valid');
  // batas per kode (menebak kode) + batas umum yang longgar, dihitung setelah isian dasar valid
  rateLimit_('ortu:' + kode, 10, 3600);
  rateLimit_('ortu', 200, 3600);
  var pwd = cekPasswordBaru_(p.password);
  var res = withLock_(function () {
    invalidate_('USERS'); invalidate_('PARENT_LINK');
    var link = rows_('PARENT_LINK').filter(function (r) { return String(r.kode).toUpperCase() === kode && r.status === 'kode'; })[0];
    if (!link || (link.kode_kedaluwarsa && link.kode_kedaluwarsa < now_())) fail_('KODE_TIDAK_VALID', 'Kode undangan tidak valid atau kedaluwarsa');
    cekKodeStaf_(link);
    buangVerifikasiEmail_(email);
    if (rows_('USERS').some(function (u) { return String(u.email).toLowerCase() === email || String(u.username).toLowerCase() === email; })) {
      fail_('VALIDASI', 'Email sudah terdaftar. Masuk dengan email tersebut lalu pilih "Tambah anak".');
    }
    var salt = Utilities.getUuid().replace(/-/g, '');
    var u = { user_id: nextId_('USERS', 'user_id', 'USR-', 5), role: 'ortu', username: email, email: email, nama: nama,
      password_hash: hash_(pwd, salt), salt: salt, status: 'aktif', gagal_login: 0, terkunci_sampai: '', ref_id: '',
      kelas_binaan: '', created_at: now_(), last_login: now_() };
    append_('USERS', [u]);
    update_('PARENT_LINK', link, { parent_user_id: u.user_id, status: 'aktif' });
    return { u: u, token: buatSesi_(u) };
  });
  audit_(res.u, 'daftar_ortu', 'USERS', res.u.user_id, { kode: kode });
  return { token: res.token, user: publicUser_(res.u) };
}

// ---------------------------------------------------------------- akun
function A_me(p, user) { return publicUser_(akunSaya_(user)); }

function A_logout(p, user) {
  if (!tokenBertanda_(user._token)) cache_().remove('SES:' + user._token);
  withLock_(function () { catatSesi_(user._token, { expired_at: '2000-01-01 00:00:00' }); });
  return true;
}

function A_gantiPassword(p, user) {
  var baru = cekPasswordBaru_(p.baru);
  return withLock_(function () {
    invalidate_('USERS');
    var row = akunSaya_(user);
    if (!cocokPassword_(String(p.lama || ''), row)) fail_('VALIDASI', 'Password lama salah');
    if (cocokPassword_(baru, row)) fail_('VALIDASI', 'Password baru harus berbeda dari password lama');
    var salt = Utilities.getUuid().replace(/-/g, '');
    update_('USERS', row, { salt: salt, password_hash: hash_(baru, salt), wajib_ganti: '' });
    // sesi lain milik akun ini (perangkat lain) diakhiri; sesi yang sedang dipakai tetap berlaku
    akhiriSesiId_([row.user_id], user._token);
    audit_(user, 'ganti_password', 'USERS', user.user_id, '');
    // data akun terbaru (wajib_ganti sudah hilang) agar tampilan langsung membuka semua menu
    return { berhasil: true, user: publicUser_(row) };
  });
}

function A_tambahAnak(p, user) {
  var kode = str_(p.kode, 12).toUpperCase();
  rateLimit_('anak:' + user.user_id, 10, 3600);
  return withLock_(function () {
    var link = rows_('PARENT_LINK').filter(function (r) { return String(r.kode).toUpperCase() === kode && r.status === 'kode'; })[0];
    if (!link || (link.kode_kedaluwarsa && link.kode_kedaluwarsa < now_())) fail_('KODE_TIDAK_VALID', 'Kode undangan tidak valid atau kedaluwarsa');
    cekKodeStaf_(link);
    if (anak_(user).indexOf(link.nisn) >= 0) fail_('VALIDASI', 'Anak ini sudah terhubung');
    update_('PARENT_LINK', link, { parent_user_id: user.user_id, status: 'aktif' });
    return anakList_(user);
  });
}

function wajibPersetujuan_() { return String(setting_('wajib_persetujuan_ortu', 'tidak')).toLowerCase() === 'ya'; }
function kodeDariStaf_(link) { return ['wali', 'bk', 'admin'].indexOf(String(link.dibuat_oleh || '')) >= 0; }
/** Saat persetujuan orang tua diwajibkan, hanya kode dari wali kelas/BK/admin yang diterima (kode lama buatan siswa ditolak). */
function cekKodeStaf_(link) {
  if (wajibPersetujuan_() && !kodeDariStaf_(link)) fail_('KODE_TIDAK_VALID', 'Sekolah mewajibkan persetujuan orang tua: minta kode undangan baru kepada wali kelas atau guru BK.');
}
function A_buatKodeOrtu(p, user) {
  var s = akses_(user, p.nisn || user.ref_id, 'ubah');
  if (user.role === 'ortu' || user.role === 'pimsek') fail_('AKSES_DITOLAK');
  // saat persetujuan orang tua diwajibkan, kode undangan dibuat wali kelas/BK agar siswa tidak bisa mendaftarkan "orang tua" sendiri
  if (user.role === 'siswa' && wajibPersetujuan_()) fail_('AKSES_DITOLAK', 'Kode undangan orang tua dibuat oleh wali kelas atau guru BK saat persetujuan orang tua diwajibkan.');
  return withLock_(function () {
    var aktif = rows_('PARENT_LINK').filter(function (r) { return r.nisn === s.nisn && r.status === 'aktif'; }).length;
    if (aktif >= 2) fail_('VALIDASI', 'Sudah ada 2 akun orang tua untuk siswa ini');
    rows_('PARENT_LINK').filter(function (r) { return r.nisn === s.nisn && r.status === 'kode'; }).forEach(function (r) { update_('PARENT_LINK', r, { status: 'kedaluwarsa' }); });
    var kode = randomCode_(6), exp = addMinutes_(7 * 24 * 60);
    append_('PARENT_LINK', [{ parent_user_id: '', nisn: s.nisn, kode: kode, kode_kedaluwarsa: exp, status: 'kode', created_at: now_(), dibuat_oleh: user.role }]);
    return { kode: kode, kedaluwarsa: exp };
  });
}

// ============================================================ DATA SISWA & ANALISIS
function groupTO_(rows) {
  var byId = {}, out = {};
  rows.forEach(function (r) {
    if (!r.to_id || !r.nisn) return;
    // per to_id DAN nisn: baris yang disalin ke siswa lain dengan ID yang sama tidak bergabung ke TO siswa pertama
    var kunci = r.to_id + '|' + r.nisn, t = byId[kunci];
    if (!t) {
      t = byId[kunci] = { to_id: r.to_id, nisn: r.nisn, jenis_tes: String(r.jenis_tes).toUpperCase(), to_ke: r.to_ke, nama_to: r.nama_to,
        tanggal: r.tanggal, status_verif: r.status_verif || 'terverifikasi', penyelenggara: r.penyelenggara, input_oleh: r.input_oleh,
        bukti_url: r.bukti_url, catatan: r.catatan || '', subs: {} };
      (out[r.nisn] = out[r.nisn] || []).push(t);
    }
    var v = numOrNull_(r.skor);
    if (v !== null) t.subs[String(r.subtes).toUpperCase()] = v;
    if (r.catatan) t.catatan = r.catatan;
  });
  return out;
}
/** Ambil cache TO beberapa siswa sekaligus (laporan satu kelas): satu panggilan cache, bukan satu per siswa. */
function prefetchTO_(nisnList) {
  try {
    var ver = cacheVer_('TO'), em = {}, E = MEMO_.__toEmber = MEMO_.__toEmber || {};
    (nisnList || []).forEach(function (n) { em['TOE:' + emberTO_(n)] = 1; });
    var got = cache_().getAll(Object.keys(em)) || {};
    Object.keys(got).forEach(function (k) { var o = isiEmber_(got[k], ver); if (o) E[ver + ':' + k.slice(4)] = o; });
  } catch (e) { /* abaikan: toSiswa_ mengambil satu per satu */ }
}
/** Hasil TO di-cache dalam 64 kelompok siswa (bukan satu kunci per siswa): cache Google dibatasi 1.000 item untuk seluruh aplikasi. */
var EMBER_TO_ = 64;
function emberTO_(nisn) { return (+String(nisn).slice(-6) || 0) % EMBER_TO_; }
function isiEmber_(s, ver) {
  var i = s ? s.indexOf('\n') : -1;
  if (i < 0 || s.slice(0, i) !== ver) return null;
  try { return JSON.parse(s.slice(i + 1)); } catch (e) { return null; }
}
function toSiswa_(nisn) {
  var ver = cacheVer_('TO'), b = emberTO_(nisn), mk = ver + ':' + b, E = MEMO_.__toEmber = MEMO_.__toEmber || {};
  if (!E[mk]) { var o = isiEmber_(cache_().get('TOE:' + b), ver); if (o) E[mk] = o; }
  if (E[mk]) return E[mk][nisn] || [];
  // cache kosong: data dibaca ulang dari sheet (bukan salinan awal permintaan) agar cache versi terbaru tidak berisi data basi
  if (!MEMO_.__toSegar) { invalidate_('HASIL_TO'); MEMO_.__toSegar = 1; }
  var g = groupTO_(rows_('HASIL_TO')), per = [], i;
  for (i = 0; i < EMBER_TO_; i++) per.push({});
  Object.keys(g).forEach(function (k) { per[emberTO_(k)][k] = g[k]; });
  try {
    var put = {}, n = 0;
    for (i = 0; i < EMBER_TO_; i++) {
      var j = ver + '\n' + jsonAscii_(per[i]);
      E[ver + ':' + i] = per[i];
      if (j.length >= 99000) continue;
      put['TOE:' + i] = j; n += j.length;
      if (n > 800000) { cache_().putAll(put, 21600); put = {}; n = 0; }
    }
    if (Object.keys(put).length) cache_().putAll(put, 21600);
  } catch (e) { console.warn('cache TO gagal', e); }
  return g[nisn] || [];
}
function ambil_(sheet, nisn) { return rows_(sheet).filter(function (r) { return r.nisn === nisn; }); }
/** Baris satu catatan siswa menurut ID (HASIL_TO: semua baris subtesnya), dipersempit dengan NISN bila dikirim. ID yang ternyata
 *  dipakai lebih dari satu siswa/catatan (baris disalin manual di sheet) tidak pernah ditebak: operasinya ditolak. */
function barisCatatan_(sheet, field, id, nisn, label, banyak) {
  id = str_(id);
  if (!id) fail_('VALIDASI', label + ' tidak ditemukan');
  var rs = rows_(sheet).filter(function (r) { return str_(r[field]) === id; });
  var n = str_(nisn) ? padNisn_(nisn) : '';
  if (n) rs = rs.filter(function (r) { return r.nisn === n; });
  if (!rs.length) fail_('VALIDASI', label + ' tidak ditemukan');
  var siswa = {};
  rs.forEach(function (r) { siswa[r.nisn] = 1; });
  if (Object.keys(siswa).length > 1 || (!banyak && rs.length > 1)) fail_('DATA_GANDA', 'ID ' + id + ' dipakai lebih dari satu catatan. Tekan "Tarik data" agar ID dirapikan otomatis, lalu ulangi.');
  return rs;
}
/** Rapor yang dipakai analisis: bukan draf impor dan bukan versi lama yang sudah diarsipkan. */
function raporAktif_(r) { return r.status !== 'draft' && r.status !== 'arsip'; }
function terakhir_(arr) { return arr.length ? arr[arr.length - 1] : null; }

function dataSiswa_(nisn) {
  prefetchTabel_(['SISWA', 'PROFIL_KARIER', 'PSIKOMETRI', 'KESIAPAN_NONAKADEMIK', 'RINGKASAN_RAPOR', 'PRESTASI', 'CHECKLIST_SISWA', 'BEASISWA_SISWA',
    'TARGET', 'IELTS_SIM', 'TARGET_TES', 'MENTORING', 'RINGKASAN_SISWA', 'PARENT_LINK', 'ALUMNI']);
  var s = siswaByNisn_(nisn);
  nisn = s.nisn;
  return {
    siswa: s,
    profil: terakhir_(ambil_('PROFIL_KARIER', nisn)) || { nisn: nisn },
    psiko: terakhir_(ambil_('PSIKOMETRI', nisn)) || {},
    kesiapan: terakhir_(ambil_('KESIAPAN_NONAKADEMIK', nisn)) || {},
    rapor: ambil_('RINGKASAN_RAPOR', nisn).filter(raporAktif_),
    tos: toSiswa_(nisn),
    prestasi: ambil_('PRESTASI', nisn),
    checklist: ambil_('CHECKLIST_SISWA', nisn),
    beasiswaStatus: ambil_('BEASISWA_SISWA', nisn),
    targets: ambil_('TARGET', nisn),
    ielts: ambil_('IELTS_SIM', nisn),
    targetTes: ambil_('TARGET_TES', nisn),
    mentoring: ambil_('MENTORING', nisn)
  };
}
function cohortMaxPoin_(angkatan) {
  var key = 'COH:' + angkatan;
  if (MEMO_[key] !== undefined) return MEMO_[key];
  var S = idx_('SISWA', 'nisn'), per = {};
  rows_('PRESTASI').forEach(function (p) {
    if (p.status_verif !== 'terverifikasi') return;
    var s = S[p.nisn];
    // sama dengan hitungSemua_: hanya siswa aktif (siswa pindah/keluar tidak menjadi pembanding angkatan)
    if (!s || s.angkatan !== angkatan || !(s.status === 'aktif' || !s.status)) return;
    (per[p.nisn] = per[p.nisn] || []).push(p);
  });
  var max = 0;
  Object.keys(per).forEach(function (n) { max = Math.max(max, SC.prestasiPoin(per[n])); });
  return (MEMO_[key] = max);
}
function inputAnalisis_(d) {
  var m = master_();
  return {
    S: m.settings, today: today_(), siswa: strip_(d.siswa), profil: d.profil, psiko: d.psiko, kesiapan: d.kesiapan,
    rapor: d.rapor, tos: d.tos, prestasi: d.prestasi, checklist: d.checklist, beasiswaStatus: d.beasiswaStatus,
    targets: d.targets, cohortMaxPoin: cohortMaxPoin_(d.siswa.angkatan), master: m
  };
}
function targetSummary_(o) {
  var first = (o.jalur || [])[0] || {};
  var dims = {};
  if (o.kebutuhan) Object.keys(o.kebutuhan.dimensi).forEach(function (k) { dims[k] = o.kebutuhan.dimensi[k].status; });
  return {
    ik: o.ik && o.ik.ik !== null && o.ik.ik !== undefined ? o.ik.ik : '', ik_kategori: o.ik ? (o.ik.kategori || '') : '',
    jalur_terbaik: o.terbaik ? o.terbaik.kode : '', label: o.terbaik ? o.terbaik.label : (first.label || ''),
    ip: o.terbaik ? o.terbaik.ip : '', kuadran: o.kuadran ? o.kuadran.kode : '',
    skor_kesiapan: o.kebutuhan && o.kebutuhan.skor_kesiapan !== null ? o.kebutuhan.skor_kesiapan : '',
    peluang: o.peluang === null || o.peluang === undefined ? '' : o.peluang,
    label_proyeksi: o.terbaik ? (o.terbaik.label_proyeksi || '') : '', peringatan: (o.peringatan || []).join('; '),
    detail_json: JSON.stringify({ j: (o.jalur || []).map(function (x) { return [x.kode, x.label, x.ip === undefined ? '' : x.ip]; }), d: dims })
  };
}
var SUM_FIELDS_ = ['ik', 'ik_kategori', 'jalur_terbaik', 'label', 'ip', 'kuadran', 'skor_kesiapan', 'peluang', 'label_proyeksi', 'peringatan', 'detail_json'];
function simpanRingkasan_(d, hasil) {
  var nisn = d.siswa.nisn, now = now_();
  var rk = { nisn: nisn, kelas: d.siswa.kelas, rombel: d.siswa.rombel };
  for (var k in hasil.ringkasan) rk[k] = hasil.ringkasan[k];
  var teks = function (v) { return v === null || v === undefined ? '' : String(v); };
  var targetBerubah = function (rows) {
    var byId = {};
    rows.forEach(function (r) { byId[r.target_id] = r; });
    return hasil.targets.filter(function (o) {
      var r = byId[o.target_id];
      if (!r) return false;
      var sm = targetSummary_(o);
      return SUM_FIELDS_.some(function (f) { return String(r[f]) !== String(sm[f]); });
    }).length > 0;
  };
  var ringkasBerubah = function (ada) { return !ada || Object.keys(rk).some(function (f) { return teks(ada[f]) !== teks(rk[f]); }); };
  // halaman siswa dibuka berkali-kali dengan hasil yang sama: tidak perlu kunci & tulis bila ringkasan tidak berubah
  try { if (!targetBerubah(ambil_('TARGET', nisn)) && !ringkasBerubah(ambil_('RINGKASAN_SISWA', nisn)[0])) return; }
  catch (e) { /* sheet belum lengkap: ditangani jalur biasa di bawah */ }
  try {
    withLock_(function () {
      invalidate_('TARGET');
      var byId = {};
      ambil_('TARGET', nisn).forEach(function (r) { byId[r.target_id] = r; });
      hasil.targets.forEach(function (o) {
        var r = byId[o.target_id];
        if (!r) return;
        var sm = targetSummary_(o), beda = SUM_FIELDS_.some(function (f) { return String(r[f]) !== String(sm[f]); });
        if (beda) { sm.dihitung_at = now; update_('TARGET', r, sm); }
      });
      invalidate_('RINGKASAN_SISWA');
      var ada = ambil_('RINGKASAN_SISWA', nisn)[0];
      if (!ringkasBerubah(ada)) return;
      rk.dihitung_at = now;
      if (ada) update_('RINGKASAN_SISWA', ada, rk); else append_('RINGKASAN_SISWA', [rk]);
    }, 700);   // hanya ringkasan turunan: saat server ramai dilewati saja, halaman siswa tidak ikut menunggu
  } catch (e) { console.warn('simpanRingkasan dilewati', e); }
}
function analisis_(nisn, tulis) {
  var d = dataSiswa_(nisn);
  var input = inputAnalisis_(d);
  var hasil = SC.analisis(input);
  if (tulis && !UJI_KERING_) simpanRingkasan_(d, hasil);
  return { d: d, input: input, hasil: hasil };
}
function bolehLihatPrivat_(user) { return user.role === 'bk' || user.role === 'admin'; }
function mentoringUntuk_(user, rows) {
  return rows.filter(function (m) { return String(m.privat) !== 'ya' || bolehLihatPrivat_(user) || m.staf_user_id === user.user_id; })
    .map(strip_).sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; });
}
function kelengkapan_(d) {
  var p = d.profil || {}, s = d.siswa;
  var cek = [
    ['no_hp', !!s.no_hp], ['kategori_tujuan', !!p.kategori_tujuan], ['minat/cita-cita', !!(p.minat || p.cita_cita)],
    ['kesanggupan_biaya', !!p.kesanggupan_biaya], ['geografis', !!p.geografis], ['kesesuaian_ortu', !!p.kesesuaian_ortu],
    ['persetujuan_ortu', String(s.persetujuan_ortu || '').indexOf('sudah') === 0]
  ];
  var ok = cek.filter(function (c) { return c[1]; }).length;
  return { persen: Math.round(ok / cek.length * 100), kurang: cek.filter(function (c) { return !c[1]; }).map(function (c) { return c[0]; }) };
}
function eventsAkan_(n) {
  var t = today_();
  return master_().kalender.filter(function (e) { return e.tgl_selesai >= t; })
    .sort(function (a, b) { return a.tgl_mulai < b.tgl_mulai ? -1 : 1; }).slice(0, n || 5);
}
function paketSiswa_(user, a, lengkap) {
  var d = a.d, h = a.hasil, staf = ROLES_STAF_.indexOf(user.role) >= 0;
  var psiko = strip_(d.psiko || {});
  if (!(user.role === 'bk' || user.role === 'admin')) { delete psiko.iq_1; delete psiko.iq_2; }
  var out = {
    siswa: strip_(d.siswa), profil: strip_(d.profil), kelengkapan: kelengkapan_(d), psiko: psiko, kesiapan: strip_(d.kesiapan),
    akademik: h.akademik, tes: h.tes, poin_prestasi: h.poin_prestasi, targets: h.targets, gabungan: h.gabungan,
    strategi: h.strategi, todo: h.todo, ringkasan: h.ringkasan, events: eventsAkan_(12),   // v1.6.0: kartu Deadline seleksi memilih jadwal sesuai jalur target
    mentoring: mentoringUntuk_(user, d.mentoring).slice(0, lengkap ? 50 : 2), dihitung_at: now_(), staf: staf
  };
  if (lengkap) {
    out.beasiswa = h.beasiswa;
    out.checklist = h.checklist;
    var akun = akunSiswa_(d.siswa);
    out.prestasi = d.prestasi.filter(function (x) { return x.status_verif !== 'dihapus'; }).map(function (x) { var o = strip_(x); o.oleh_siswa = unggahanSiswa_(x, akun); return o; });
    out.ielts = d.ielts.map(strip_);
    out.target_tes = d.targetTes.map(strip_);
    out.to_semua = d.tos.filter(function (t) { return t.status_verif !== 'dihapus'; }).map(function (t) { return { to_id: t.to_id, jenis_tes: t.jenis_tes, to_ke: t.to_ke, nama_to: t.nama_to, tanggal: t.tanggal, status_verif: t.status_verif, penyelenggara: t.penyelenggara, catatan: t.catatan, subs: t.subs, bukti: !!t.bukti_url, oleh_siswa: unggahanSiswa_(t, akun) }; });
    out.akun = { ada: !!(d.siswa.user_id), ortu: rows_('PARENT_LINK').filter(function (r) { return r.nisn === d.siswa.nisn && r.status === 'aktif'; }).length };
    out.hasil_seleksi = hasilSiswa_(d.siswa.nisn);
    // rekomendasi jurusan dari guru BK (v1.5.0) beserta prediksi prodi yang tertaut ke katalog
    if (typeof rekBkPaket_ === 'function') { try { out.rekomendasi_bk = rekBkPaket_(user, a); } catch (e) { out.rekomendasi_bk = null; console.warn('rekomendasi BK', e); } }
    // nilai per mata pelajaran (v1.5.0) untuk tabel di halaman Akademik
    if (typeof nilaiMapelSiswa_ === 'function') { try { out.nilai_mapel = nilaiMapelSiswa_(d.siswa.nisn, d.psiko); } catch (e) { out.nilai_mapel = null; console.warn('nilai per mapel', e); } }
  }
  out.perlu_persetujuan = perluPersetujuan_(d.siswa);
  return out;
}

// ---------------------------------------------------------------- beranda
function A_beranda(p, user) {
  if (user.role === 'siswa' || user.role === 'ortu') {
    var nisn = user.role === 'siswa' ? user.ref_id : (p.nisn || anak_(user)[0]);
    if (!nisn) return { tanpa_anak: true, anak: [] };
    akses_(user, nisn, 'lihat');
    var a = analisis_(nisn, true);
    var out = paketSiswa_(user, a, false);
    if (user.role === 'ortu') out.anak = anakList_(user);
    return out;
  }
  if (user.role === 'wali') {
    return { kelas: kelasBinaan_(user), siswa: daftarRingkas_(user, {}), antrean: hitungAntrean_(user), statistik: statistik_(user, {}),
      perhatian: perhatian_(user), events: eventsAkan_(4) };
  }
  var st = statistik_(user, {});
  var out = { statistik: st, perhatian: perhatian_(user), antrean: user.role === 'pimsek' ? null : hitungAntrean_(user), events: eventsAkan_(4) };
  if ((user.role === 'admin' || user.role === 'bk') && typeof periksaRingkas_ === 'function') { try { out.periksa = periksaRingkas_(); } catch (e) { out.periksa = null; } }
  return out;
}

function A_siswa(p, user) {
  var nisn = p.nisn || (user.role === 'siswa' ? user.ref_id : '');
  var s = akses_(user, nisn, 'lihat'), milik = user.role === 'siswa' && user.ref_id === s.nisn && !UJI_KERING_;
  if (milik && !p.segar) { var hs = hsBaca_(s.nisn); if (hs) return hs; }
  var mulai = Date.now(), tanda = milik ? hsTanda_() : '';
  var out = paketSiswa_(user, analisis_(nisn, true), true);
  if (milik) { try { hsSimpan_(s.nisn, out, tanda, mulai); } catch (e) { /* salinan hanya untuk mempercepat */ } }
  return out;
}

function A_rekomendasi(p, user) {
  var nisn = p.nisn || (user.role === 'siswa' ? user.ref_id : '');
  akses_(user, nisn, 'lihat');
  var a = analisis_(nisn, false);
  return SC.rekomendasi(a.input, a.hasil, { kategori: str_(p.kategori) || '' });
}

function A_simulasi(p, user) {
  var nisn = p.nisn || (user.role === 'siswa' ? user.ref_id : '');
  akses_(user, nisn, 'lihat');
  var d = dataSiswa_(nisn), input = inputAnalisis_(d);
  var o = p.ubah || {};
  var t = today_();
  var skor = numOrNull_(o.skor_utbk);
  if (skor !== null) {
    // "Jika 3 TO ke depan konsisten di skor ini" → skor tertimbang = skor simulasi
    input.tos = input.tos.concat([2, 1, 0].map(function (k, i) {
      return { to_id: 'SIM-UTBK-' + i, jenis_tes: 'UTBK', to_ke: 97 + i, nama_to: 'Simulasi', tanggal: addDaysIso_(t, -k), status_verif: 'terverifikasi', subs: { TOTAL: skor } };
    }));
  }
  if (o.skor_skd && typeof o.skor_skd === 'object') {
    var skdSubs = { TWK: numOrNull_(o.skor_skd.TWK) || 0, TIU: numOrNull_(o.skor_skd.TIU) || 0, TKP: numOrNull_(o.skor_skd.TKP) || 0 };
    input.tos = input.tos.concat([2, 1, 0].map(function (k, i) {
      return { to_id: 'SIM-SKD-' + i, jenis_tes: 'SKD', to_ke: 97 + i, nama_to: 'Simulasi', tanggal: addDaysIso_(t, -k), status_verif: 'terverifikasi', subs: skdSubs };
    }));
  }
  var rank = numOrNull_(o.rank_angkatan), rata = numOrNull_(o.rata_rapor);
  if ((rank !== null || rata !== null) && input.rapor.length) {
    var r = input.rapor.slice().sort(function (a, b) { return (+a.semester) - (+b.semester); });
    var last = {}; for (var k in r[r.length - 1]) last[k] = r[r.length - 1][k];
    last.semester = (+last.semester) + 1;
    if (rank !== null) last.rank_angkatan = rank;
    if (rata !== null) last.rata_kelas = rata;
    input.rapor = r.concat([last]);
  }
  var poin = numOrNull_(o.poin_tambah);
  if (poin) input.prestasi = input.prestasi.concat([{ prestasi_id: 'SIM', nama_kegiatan: 'Simulasi prestasi', tahun: 'SIM', poin: poin, status_verif: 'terverifikasi', kategori: 'Lomba/Olimpiade' }]);
  var ks = {}; for (k in input.kesiapan) ks[k] = input.kesiapan[k];
  if (numOrNull_(o.tinggi) !== null) ks.tinggi = numOrNull_(o.tinggi);
  if (o.buta_warna) ks.buta_warna = str_(o.buta_warna);
  input.kesiapan = ks;
  var pf = {}; for (k in input.profil) pf[k] = input.profil[k];
  if (o.kesanggupan_biaya) pf.kesanggupan_biaya = str_(o.kesanggupan_biaya);
  input.profil = pf;
  var h = SC.analisis(input);
  return {
    akademik: h.akademik, utbk: { tertimbang: h.tes.UTBK.tertimbang, proyeksi: h.tes.UTBK.proyeksi }, gabungan: h.gabungan,
    targets: h.targets.filter(function (x) { return !x.error; }).map(function (x) {
      return { target_id: x.target_id, prioritas: x.prioritas, prodi: x.prodi, pt: x.pt, terbaik: x.terbaik, ik: x.ik ? x.ik.ik : null,
        kuadran: x.kuadran, kesiapan: x.kebutuhan ? x.kebutuhan.skor_kesiapan : null,
        jalur: (x.jalur || []).map(function (j) { return { kode: j.kode, nama: j.nama, label: j.label, ip: j.ip, nilai_siswa: j.nilai_siswa }; }) };
    })
  };
}

// ---------------------------------------------------------------- profil
var ENUM_ = {
  kesanggupan_biaya: ['', 'sangat_cukup', 'cukup', 'terbatas'],
  geografis: ['', 'pekanbaru', 'sumatra', 'indonesia', 'ptln'],
  kesesuaian_ortu: ['', 'sesuai', 'belum', 'berbeda'],
  konsul_bk: ['', 'sudah', 'belum'],
  buta_warna: ['belum_dicek', 'tidak', 'ya'],
  prioritas: ['utama', 'alternatif', 'aman', 'cadangan'],
  status_checklist: ['belum', 'proses', 'selesai'],
  status_beasiswa: ['', 'minat', 'menyiapkan', 'mendaftar', 'diterima', 'tidak']
};
// Nama resmi mapel pilihan TKA SMA (Pusmendik Kemendikdasmen); ejaan lain yang umum dibakukan saat disimpan.
var MAPEL_TKA_ = ['Matematika Tingkat Lanjut', 'Bahasa Indonesia Tingkat Lanjut', 'Bahasa Inggris Tingkat Lanjut', 'Fisika', 'Kimia', 'Biologi',
  'Ekonomi', 'Sosiologi', 'Geografi', 'Sejarah', 'Antropologi', 'PPKn', 'Bahasa Arab', 'Bahasa Jerman', 'Bahasa Prancis', 'Bahasa Jepang',
  'Bahasa Korea', 'Bahasa Mandarin'];
var SINONIM_MAPEL_ = { 'MTK LANJUT': 'Matematika Tingkat Lanjut', 'MATEMATIKA LANJUT': 'Matematika Tingkat Lanjut', 'MATEMATIKA LANJUTAN': 'Matematika Tingkat Lanjut',
  'MTK TINGKAT LANJUT': 'Matematika Tingkat Lanjut', 'INGGRIS LANJUT': 'Bahasa Inggris Tingkat Lanjut', 'B ING LANJUT': 'Bahasa Inggris Tingkat Lanjut',
  'BING LANJUT': 'Bahasa Inggris Tingkat Lanjut', 'B INGGRIS LANJUT': 'Bahasa Inggris Tingkat Lanjut', 'BAHASA INGGRIS LANJUT': 'Bahasa Inggris Tingkat Lanjut',
  'BAHASA INGGRIS LANJUTAN': 'Bahasa Inggris Tingkat Lanjut', 'INDONESIA LANJUT': 'Bahasa Indonesia Tingkat Lanjut',
  'BAHASA INDONESIA LANJUT': 'Bahasa Indonesia Tingkat Lanjut', 'PKN': 'PPKn', 'PENDIDIKAN PANCASILA': 'PPKn', 'SOSIO': 'Sosiologi',
  'INFORMATIKA': 'Informatika' };
function bakuMapel_(v) {
  var s = str_(v, 60).replace(/\s+/g, ' ');
  if (!s) return '';
  var k = s.toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (SINONIM_MAPEL_[k]) return SINONIM_MAPEL_[k];
  for (var i = 0; i < MAPEL_TKA_.length; i++) if (MAPEL_TKA_[i].toUpperCase() === k) return MAPEL_TKA_[i];
  return s;
}

function A_simpanProfil(p, user) {
  var s = akses_(user, p.nisn || user.ref_id, 'ubah');
  var d = p.data || {};
  var boleh = {
    siswa: ['kategori_tujuan', 'minat', 'cita_cita', 'kesanggupan_biaya', 'batas_ukt', 'geografis', 'kesesuaian_ortu', 'mapel_tka_1', 'mapel_tka_2', 'no_hp', 'email'],
    ortu: ['kesanggupan_biaya', 'batas_ukt', 'kesesuaian_ortu', 'persetujuan_ortu'],
    wali: ['kategori_tujuan', 'minat', 'cita_cita', 'kesanggupan_biaya', 'batas_ukt', 'geografis', 'kesesuaian_ortu', 'mapel_tka_1', 'mapel_tka_2', 'no_hp', 'persetujuan_ortu', 'konsul_bk'],
    bk: null, admin: null
  }[user.role];
  if (boleh === undefined) fail_('AKSES_DITOLAK');
  var semua = ['kategori_tujuan', 'minat', 'cita_cita', 'kesanggupan_biaya', 'batas_ukt', 'geografis', 'kesesuaian_ortu', 'mapel_tka_1', 'mapel_tka_2', 'no_hp', 'email', 'persetujuan_ortu', 'konsul_bk', 'pilihan_utama_teks', 'cadangan_1_teks', 'cadangan_2_teks', 'kampus_impian_teks'];
  var keys = (boleh || semua).filter(function (k) { return d[k] !== undefined; });
  if (user.role === 'ortu' && keys.indexOf('persetujuan_ortu') >= 0 && wajibPersetujuan_() && String(s.persetujuan_ortu || '').indexOf('sudah') !== 0) {
    var sah = rows_('PARENT_LINK').some(function (r) { return r.parent_user_id === user.user_id && r.nisn === s.nisn && r.status === 'aktif' && kodeDariStaf_(r); });
    if (!sah) fail_('AKSES_DITOLAK', 'Persetujuan dari akun orang tua berlaku bila akun dihubungkan dengan kode dari wali kelas atau guru BK. Hubungi wali kelas.');
  }
  var pk = {}, sp = {};
  keys.forEach(function (k) {
    var v = str_(d[k], 200);
    if (ENUM_[k] && ENUM_[k].indexOf(v) < 0) fail_('VALIDASI', 'Nilai ' + k + ' tidak dikenal');
    if (k === 'no_hp' && v && !/^(08|\+628)\d{8,12}$/.test(v.replace(/[\s-]/g, ''))) fail_('VALIDASI', 'Nomor HP diawali 08 atau +62, 10–14 digit');
    if (k === 'email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) fail_('VALIDASI', 'Format email tidak valid');
    if (k === 'batas_ukt' && v && numOrNull_(v) === null) fail_('VALIDASI', 'Batas UKT berupa angka rupiah per semester');
    if (k === 'mapel_tka_1' || k === 'mapel_tka_2') v = bakuMapel_(v);
    if (k === 'kategori_tujuan') v = v.split(',').map(function (x) { return x.trim(); }).filter(function (x) { return ['PTN', 'Politeknik', 'PTS', 'Kedinasan', 'PTLN'].indexOf(x) >= 0; }).join(',');
    // simpan tanggal persetujuan pertama; jangan diperbarui setiap kali profil disimpan
    if (k === 'persetujuan_ortu') v = v === 'sudah' ? (String(s.persetujuan_ortu || '').indexOf('sudah') === 0 ? String(s.persetujuan_ortu) : 'sudah ' + today_() + ' · ' + user.nama + ' (' + ({ ortu: 'orang tua', wali: 'wali kelas', bk: 'guru BK', admin: 'admin' }[user.role] || user.role) + ')') : '';
    if (k === 'no_hp' || k === 'email' || k === 'persetujuan_ortu') sp[k] = v; else pk[k] = v;
  });
  withLock_(function () {
    if (Object.keys(pk).length) {
      invalidate_('PROFIL_KARIER');
      var row = terakhir_(ambil_('PROFIL_KARIER', s.nisn));
      pk.updated_at = now_();
      if (row) update_('PROFIL_KARIER', row, pk);
      else { pk.nisn = s.nisn; pk.sumber = 'aplikasi'; append_('PROFIL_KARIER', [pk]); }
    }
    if (Object.keys(sp).length) update_('SISWA', siswaByNisn_(s.nisn), sp);
  });
  audit_(user, 'simpan_profil', 'PROFIL_KARIER', s.nisn, keys);
  var a = analisis_(s.nisn, true);
  return paketSiswa_(user, a, true);
}

function A_simpanKesiapan(p, user) {
  var s = akses_(user, p.nisn || user.ref_id, 'ubah');
  // data fisik menentukan syarat kedinasan: hanya siswa sendiri, wali kelas, BK, dan admin
  if (['siswa', 'wali', 'bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  cekPersetujuan_(user, s);
  var d = p.data || {}, patch = {};
  var batas = { tinggi: [100, 230], berat: [20, 200], lari_12_menit: [0, 6000], pushup: [0, 200], situp: [0, 200] };
  Object.keys(batas).forEach(function (k) {
    if (d[k] === undefined) return;
    var v = numOrNull_(d[k]);
    if (d[k] !== '' && (v === null || v < batas[k][0] || v > batas[k][1])) fail_('VALIDASI', k + ' di luar rentang wajar');
    patch[k] = v === null ? '' : v;
  });
  if (d.buta_warna !== undefined) {
    if (ENUM_.buta_warna.indexOf(d.buta_warna) < 0) fail_('VALIDASI', 'Nilai buta warna tidak dikenal');
    patch.buta_warna = d.buta_warna;
  }
  if (d.catatan !== undefined) patch.catatan = str_(d.catatan, 300);
  patch.tanggal = today_();
  withLock_(function () {
    invalidate_('KESIAPAN_NONAKADEMIK');
    var row = terakhir_(ambil_('KESIAPAN_NONAKADEMIK', s.nisn));
    if (row) update_('KESIAPAN_NONAKADEMIK', row, patch);
    else { patch.nisn = s.nisn; if (!patch.buta_warna) patch.buta_warna = 'belum_dicek'; append_('KESIAPAN_NONAKADEMIK', [patch]); }
  });
  audit_(user, 'simpan_kesiapan', 'KESIAPAN_NONAKADEMIK', s.nisn, patch);
  return paketSiswa_(user, analisis_(s.nisn, true), true);
}

// ---------------------------------------------------------------- target
function A_simpanTarget(p, user) {
  var s = akses_(user, p.nisn || user.ref_id, 'ubah');
  if (['siswa', 'bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK', 'Target ditetapkan oleh siswa atau guru BK');
  cekPersetujuan_(user, s);
  var prio = str_(p.prioritas), prodiId = str_(p.prodi_id), jalur = str_(p.jalur_rencana);
  if (ENUM_.prioritas.indexOf(prio) < 0) fail_('VALIDASI', 'Prioritas tidak dikenal');
  var m = master_(), prodi = m.prodi[prodiId];
  if (!prodi || String(prodi.status || 'final') !== 'final') fail_('VALIDASI', 'Prodi tidak ditemukan');
  var pt = m.pt[prodi.pt_id];
  if (!pt) fail_('VALIDASI', 'Data kampus untuk prodi ini belum lengkap. Hubungi guru BK.');
  var model = SC.modelPT(pt);
  if (prio === 'cadangan' && model !== 'PTS') fail_('VALIDASI', 'Slot Cadangan khusus PTS / politeknik swasta');
  if (jalur && SC.JALUR_MODEL[model].indexOf(jalur) < 0) fail_('VALIDASI', 'Jalur ' + jalur + ' tidak tersedia untuk ' + pt.kategori);
  withLock_(function () {
    invalidate_('TARGET');
    var mine = ambil_('TARGET', s.nisn).filter(function (t) { return t.status === 'aktif' || t.status === 'draf'; });
    if (mine.some(function (t) { return t.prodi_id === prodiId && t.prioritas !== prio; })) fail_('VALIDASI', 'Prodi ini sudah dipakai di prioritas lain');
    mine.filter(function (t) { return t.prioritas === prio; }).forEach(function (t) { update_('TARGET', t, { status: 'nonaktif', updated_at: now_() }); });
    append_('TARGET', [{ target_id: nextId_('TARGET', 'target_id', 'TGT-', 5), nisn: s.nisn, prioritas: prio, prodi_id: prodiId,
      jalur_rencana: jalur, status: 'aktif', sumber: user.role === 'siswa' ? 'siswa' : user.role + ': ' + user.nama,
      created_at: now_(), updated_at: now_() }]);
  });
  audit_(user, 'simpan_target', 'TARGET', s.nisn, { prio: prio, prodi: prodiId, jalur: jalur });
  return paketSiswa_(user, analisis_(s.nisn, true), true);
}
function ubahStatusTarget_(p, user, status) {
  var s = akses_(user, p.nisn || user.ref_id, 'ubah');
  if (['siswa', 'bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  if (status === 'aktif') cekPersetujuan_(user, s);
  withLock_(function () {
    invalidate_('TARGET');
    var semua = ambil_('TARGET', s.nisn);
    var t = semua.filter(function (x) { return x.target_id === str_(p.target_id); })[0];
    if (!t) fail_('VALIDASI', 'Target tidak ditemukan');
    if (status === 'aktif') {
      // hanya target draf (dari data BK) yang dikonfirmasi; aturan sama dengan menetapkan target: satu slot satu target
      if (t.status !== 'draf') fail_('VALIDASI', t.status === 'aktif' ? 'Target ini sudah aktif' : 'Target ini sudah tidak dipakai. Pilih lagi dari menu Target.');
      var lain = semua.filter(function (x) { return x !== t && (x.status === 'aktif' || x.status === 'draf'); });
      if (lain.some(function (x) { return x.prodi_id === t.prodi_id && x.prioritas !== t.prioritas; })) fail_('VALIDASI', 'Prodi ini sudah dipakai di prioritas lain');
      lain.filter(function (x) { return x.prioritas === t.prioritas; }).forEach(function (x) { update_('TARGET', x, { status: 'nonaktif', updated_at: now_() }); });
    } else if (t.status === 'nonaktif') fail_('VALIDASI', 'Target ini sudah dihapus');
    update_('TARGET', t, { status: status, updated_at: now_() });
  });
  audit_(user, 'target_' + status, 'TARGET', str_(p.target_id), '');
  return paketSiswa_(user, analisis_(s.nisn, true), true);
}
function A_konfirmasiTarget(p, user) { return ubahStatusTarget_(p, user, 'aktif'); }
function A_hapusTarget(p, user) { return ubahStatusTarget_(p, user, 'nonaktif'); }

// ---------------------------------------------------------------- tes
function simpanBukti_(nisn, bukti, jenis) {
  if (!bukti || !bukti.data) return '';
  var mime = str_(bukti.mime);
  if (['application/pdf', 'image/jpeg', 'image/png'].indexOf(mime) < 0) fail_('VALIDASI', 'Bukti harus PDF, JPG, atau PNG');
  var mb = +setting_('batas_upload_mb', 2) || 2;
  var bytes;
  try { bytes = Utilities.base64Decode(String(bukti.data).replace(/^data:[^,]+,/, '')); } catch (e) { fail_('VALIDASI', 'File bukti tidak dapat dibaca'); }
  if (!bytes || !bytes.length) fail_('VALIDASI', 'File bukti kosong');
  if (bytes.length > mb * 1024 * 1024) fail_('VALIDASI', 'Ukuran file maksimal ' + mb + ' MB');
  var folderId = setting_('folder_bukti_id', '');
  var folder = null;
  if (folderId) { try { folder = DriveApp.getFolderById(folderId); } catch (e) { folder = null; } }
  if (!folder) {
    folder = DriveApp.createFolder('CareerDeck_Bukti');
    var row = rows_('SETTINGS').filter(function (r) { return r.key === 'folder_bukti_id'; })[0];
    if (row) update_('SETTINGS', row, { value: folder.getId() }); else append_('SETTINGS', [{ key: 'folder_bukti_id', value: folder.getId(), keterangan: 'Folder Drive bukti (otomatis)' }]);
    bumpVer_('MASTER');
  }
  var ext = mime === 'application/pdf' ? '.pdf' : mime === 'image/png' ? '.png' : '.jpg';
  var file = folder.createFile(Utilities.newBlob(bytes, mime, nisn + '_' + jenis + '_' + Date.now() + ext));
  return file.getId();
}
function A_simpanTO(p, user) {
  var s = akses_(user, p.nisn || user.ref_id, 'ubah');
  if (['siswa', 'wali', 'bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  cekPersetujuan_(user, s);
  var jenis = str_(p.jenis_tes).toUpperCase(), m = master_(), sub = m.struktur[jenis];
  if (!sub) fail_('VALIDASI', 'Jenis tes tidak dikenal');
  var tgl = isoDate_(p.tanggal);
  if (!tgl || tgl > today_()) fail_('VALIDASI', 'Tanggal TO wajib diisi dan tidak boleh di masa depan');
  var nama = str_(p.nama_to, 80);
  if (!nama) fail_('VALIDASI', 'Nama TO wajib diisi');
  var skor = p.skor || {}, rows = [], salah = [];
  sub.forEach(function (x) {
    var v = numOrNull_(skor[x.kode]);
    if (skor[x.kode] === undefined || skor[x.kode] === '') return;
    if (v === null || v < +x.skor_min || v > +x.skor_max) salah.push(x.subtes + ' (' + x.skor_min + '–' + x.skor_max + ')');
    else rows.push({ subtes: x.kode, skor: v });
  });
  if (salah.length) fail_('VALIDASI', 'Skor di luar rentang: ' + salah.join(', '));
  if (!rows.length) fail_('VALIDASI', 'Isi minimal satu skor subtes');
  var staf = ['wali', 'bk', 'admin'].indexOf(user.role) >= 0;
  var buktiId = simpanBukti_(s.nisn, p.bukti, 'TO');
  var toId = withLock_(function () {
    invalidate_('HASIL_TO');
    var mine = rows_('HASIL_TO').filter(function (r) { return r.nisn === s.nisn && String(r.jenis_tes).toUpperCase() === jenis; });
    if (mine.some(function (r) { return String(r.nama_to).toLowerCase() === nama.toLowerCase() && r.status_verif !== 'ditolak' && r.status_verif !== 'dihapus'; })) fail_('VALIDASI', 'TO dengan nama ini sudah ada');
    var ke = mine.reduce(function (mx, r) { return Math.max(mx, +r.to_ke || 0); }, 0) + 1;
    var id = nextId_('HASIL_TO', 'to_id', 'TO-', 6);
    append_('HASIL_TO', rows.map(function (r) {
      return { to_id: id, nisn: s.nisn, jenis_tes: jenis, to_ke: ke, nama_to: nama, tanggal: tgl, subtes: r.subtes, skor: r.skor,
        penyelenggara: str_(p.penyelenggara, 60), status_verif: staf ? 'terverifikasi' : 'menunggu', input_oleh: user.user_id,
        bukti_url: buktiId, created_at: now_(), catatan: '' };
    }));
    return id;
  });
  bumpVer_('TO');
  audit_(user, 'simpan_to', 'HASIL_TO', toId, { nisn: s.nisn, jenis: jenis });
  return paketSiswa_(user, analisis_(s.nisn, true), true);
}
function A_verifikasiTO(p, user) {
  var id = str_(p.to_id), setuju = p.keputusan === 'setuju';
  var alasan = str_(p.alasan, 200);
  if (!setuju && !alasan) fail_('VALIDASI', 'Isi alasan penolakan');
  var namaTo = '';
  var nisn = withLock_(function () {
    invalidate_('HASIL_TO');
    var rs = barisCatatan_('HASIL_TO', 'to_id', id, p.nisn, 'TO', true);
    akses_(user, rs[0].nisn, 'ubah');
    if (rs[0].status_verif !== 'menunggu') fail_('VALIDASI', 'TO ini sudah diproses atau dihapus');
    rs.forEach(function (r) { update_('HASIL_TO', r, { status_verif: setuju ? 'terverifikasi' : 'ditolak', catatan: setuju ? 'diverifikasi ' + user.nama : alasan }); });
    namaTo = rs[0].jenis_tes + ' · ' + rs[0].nama_to;
    return rs[0].nisn;
  });
  bumpVer_('TO');
  audit_(user, 'verifikasi_to', 'HASIL_TO', id, { setuju: setuju, alasan: alasan });
  analisis_(nisn, true);
  kabari_(nisn, 'verifikasi', setuju ? 'Hasil TO diverifikasi' : 'Hasil TO ditolak', namaTo + (setuju ? ' — prediksi sudah diperbarui' : ' — ' + alasan), 'tes');
  return hitungAntrean_(user, true);
}
function A_hapusTO(p, user) {
  var id = str_(p.to_id), info = null;
  withLock_(function () {
    invalidate_('HASIL_TO');
    var rs = barisCatatan_('HASIL_TO', 'to_id', id, p.nisn, 'TO', true);
    if (rs[0].status_verif === 'dihapus') fail_('VALIDASI', 'TO ini sudah dihapus');
    var hak = bolehKelolaUnggahan_(user, rs[0], 'Hasil TO', true);
    info = { nisn: rs[0].nisn, status: rs[0].status_verif || 'terverifikasi', nama: rs[0].jenis_tes + ' · ' + rs[0].nama_to, staf: hak.staf };
    rs.forEach(function (r) { update_('HASIL_TO', r, { status_verif: 'dihapus', catatan: 'dihapus ' + user.nama }); });
  });
  bumpVer_('TO');
  audit_(user, 'hapus_to', 'HASIL_TO', id, { nisn: info.nisn, status_sebelum: info.status });
  if (!info.staf && info.status === 'terverifikasi') kabariWali_(info.nisn, 'Siswa menghapus hasil TO', namaSiswa_(info.nisn) + ' menghapus ' + info.nama + ' (sebelumnya terverifikasi).', 'siswa~' + info.nisn + '~tes');
  if (info.staf) kabari_(info.nisn, 'verifikasi', 'Hasil TO dihapus guru', info.nama + ' — dihapus ' + user.nama, 'tes', true);
  return paketSiswa_(user, analisis_(info.nisn, true), true);
}
function A_simpanTargetTes(p, user) {
  var s = akses_(user, p.nisn || user.ref_id, 'ubah');
  if (['siswa', 'bk', 'admin', 'wali'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  cekPersetujuan_(user, s);
  var jenis = str_(p.jenis_tes).toUpperCase(), sub = str_(p.subtes || 'TOTAL').toUpperCase(), v = numOrNull_(p.target_skor);
  if (!master_().struktur[jenis]) fail_('VALIDASI', 'Jenis tes tidak dikenal');
  if (v === null || v < 0 || v > 1000) fail_('VALIDASI', 'Target skor tidak valid');
  withLock_(function () {
    invalidate_('TARGET_TES');
    var r = ambil_('TARGET_TES', s.nisn).filter(function (x) { return String(x.jenis_tes).toUpperCase() === jenis && String(x.subtes).toUpperCase() === sub; })[0];
    if (r) update_('TARGET_TES', r, { target_skor: v, sumber: user.role, updated_at: now_() });
    else append_('TARGET_TES', [{ nisn: s.nisn, jenis_tes: jenis, subtes: sub, target_skor: v, sumber: user.role, updated_at: now_() }]);
  });
  return true;
}

// ---------------------------------------------------------------- prestasi
function poinPrestasi_(kategori, tingkat, peringkat) {
  var r = master_().poin.filter(function (x) { return x.kategori === kategori && x.tingkat === tingkat && x.peringkat === peringkat; })[0];
  return r ? +r.poin || 0 : 0;
}
function A_simpanPrestasi(p, user) {
  var s = akses_(user, p.nisn || user.ref_id, 'ubah');
  if (['siswa', 'wali', 'bk', 'admin'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  cekPersetujuan_(user, s);
  var nama = str_(p.nama_kegiatan, 120), kategori = str_(p.kategori, 40), tingkat = str_(p.tingkat, 40), peringkat = str_(p.peringkat, 40);
  var tahun = str_(p.tahun, 4);
  if (!nama || !kategori) fail_('VALIDASI', 'Nama kegiatan dan kategori wajib diisi');
  if (!/^20\d{2}$/.test(tahun)) fail_('VALIDASI', 'Tahun tidak valid');
  var staf = ['wali', 'bk', 'admin'].indexOf(user.role) >= 0;
  var bukti = simpanBukti_(s.nisn, p.bukti, 'PRESTASI');
  var link = str_(p.link, 300);
  if (link && !/^https:\/\//.test(link)) fail_('VALIDASI', 'Tautan harus diawali https://');
  var id = withLock_(function () {
    invalidate_('PRESTASI');
    var dup = ambil_('PRESTASI', s.nisn).some(function (r) { return String(r.nama_kegiatan).toLowerCase() === nama.toLowerCase() && String(r.tahun) === tahun && String(r.peringkat) === peringkat && r.status_verif !== 'ditolak' && r.status_verif !== 'dihapus'; });
    if (dup) fail_('VALIDASI', 'Prestasi yang sama sudah dicatat');
    var nid = nextId_('PRESTASI', 'prestasi_id', 'PRS-', 5);
    append_('PRESTASI', [{ prestasi_id: nid, nisn: s.nisn, nama_kegiatan: nama, kategori: kategori, tingkat: tingkat, peringkat: peringkat,
      penyelenggara: str_(p.penyelenggara, 80), tahun: tahun, bukti_url: bukti || link, poin: poinPrestasi_(kategori, tingkat, peringkat),
      status_verif: staf ? 'terverifikasi' : 'menunggu', alasan_tolak: '', verif_oleh: staf ? user.nama : '', created_at: now_(), input_oleh: user.user_id }]);
    return nid;
  });
  audit_(user, 'simpan_prestasi', 'PRESTASI', id, { nisn: s.nisn });
  return paketSiswa_(user, analisis_(s.nisn, true), true);
}
function A_verifikasiPrestasi(p, user) {
  var id = str_(p.prestasi_id), setuju = p.keputusan === 'setuju', alasan = str_(p.alasan, 200);
  if (!setuju && !alasan) fail_('VALIDASI', 'Isi alasan penolakan');
  var nisn = withLock_(function () {
    invalidate_('PRESTASI');
    var r = barisCatatan_('PRESTASI', 'prestasi_id', id, p.nisn, 'Prestasi')[0];
    akses_(user, r.nisn, 'ubah');
    if (r.status_verif !== 'menunggu') fail_('VALIDASI', 'Prestasi ini sudah diproses');
    var patch = { status_verif: setuju ? 'terverifikasi' : 'ditolak', alasan_tolak: setuju ? '' : alasan, verif_oleh: user.nama };
    if (setuju && p.tingkat) patch.tingkat = str_(p.tingkat, 40);
    if (setuju && p.peringkat) patch.peringkat = str_(p.peringkat, 40);
    if (setuju) patch.poin = poinPrestasi_(r.kategori, patch.tingkat || r.tingkat, patch.peringkat || r.peringkat);
    update_('PRESTASI', r, patch);
    return r.nisn;
  });
  audit_(user, 'verifikasi_prestasi', 'PRESTASI', id, { setuju: setuju });
  analisis_(nisn, true);
  kabari_(nisn, 'verifikasi', setuju ? 'Prestasi diverifikasi' : 'Prestasi ditolak', setuju ? 'Poin prestasi sudah dihitung dalam prediksi.' : alasan, 'prestasi');
  return hitungAntrean_(user, true);
}
/** Kirim notifikasi ke siswa (+ orang tua). Tidak pernah menggagalkan aksi utama; dipanggil di luar withLock_. */
function kabari_(nisn, jenis, judul, pesan, link, tanpaOrtu) {
  try { if (typeof notifSiswa_ === 'function') notifSiswa_(nisn, jenis, judul, pesan, link, tanpaOrtu); } catch (e) { console.warn('notifikasi dilewati', e); }
}
function A_bukti(p, user) {
  var id = str_(p.file_id);
  if (!id) fail_('VALIDASI', 'File tidak dikenal');
  var pemilik = rows_('PRESTASI').filter(function (r) { return r.bukti_url === id; }).concat(rows_('HASIL_TO').filter(function (r) { return r.bukti_url === id; }));
  if (!pemilik.length) fail_('AKSES_DITOLAK');
  var boleh = pemilik.some(function (r) { try { akses_(user, r.nisn, 'lihat'); return true; } catch (e) { return false; } });
  if (!boleh) fail_('AKSES_DITOLAK');
  if (/^https?:\/\//i.test(id)) return { nama: 'Tautan bukti', mime: 'text/uri-list', tautan: id, data: '' };
  var f;
  try { f = DriveApp.getFileById(id); } catch (e) { fail_('BUKTI_TIDAK_ADA', 'File bukti tidak ditemukan di Drive (mungkin sudah dihapus)'); }
  var b = f.getBlob();
  return { nama: f.getName(), mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
}

function hitungAntrean_(user, lengkap) {
  if (['wali', 'bk', 'admin'].indexOf(user.role) < 0) return null;
  var lingkup = {};
  lingkupSiswa_(user).forEach(function (s) { lingkup[s.nisn] = s; });
  var to = {}, prs = [];
  toMenunggu_().forEach(function (r) {
    if (r.status_verif !== 'menunggu' || !lingkup[r.nisn]) return;
    // dikelompokkan per TO DAN siswa: ID yang (keliru) dipakai dua siswa tetap tampil sebagai dua kartu
    var kunci = r.to_id + '|' + r.nisn;
    var t = to[kunci] = to[kunci] || { to_id: r.to_id, nisn: r.nisn, nama: lingkup[r.nisn].nama, rombel: lingkup[r.nisn].rombel,
      jenis_tes: r.jenis_tes, nama_to: r.nama_to, tanggal: r.tanggal, penyelenggara: r.penyelenggara, bukti: r.bukti_url, subs: {} };
    if (r.skor !== '' && r.skor !== null && r.skor !== undefined) t.subs[r.subtes] = r.skor;
  });
  rows_('PRESTASI').forEach(function (r) {
    if (r.status_verif !== 'menunggu' || !lingkup[r.nisn]) return;
    var o = strip_(r); o.nama = lingkup[r.nisn].nama; o.rombel = lingkup[r.nisn].rombel; prs.push(o);
  });
  var toList = Object.keys(to).map(function (k) { return to[k]; });
  var S = idx_('SISWA', 'nisn'), hasil = [], reset = [];
  // laporan hasil seleksi: siswa aktif dalam cakupan + alumni (status lulus) yang masih boleh diakses
  if (typeof hasilSiswa_ === 'function') {
    try {
      rows_('ALUMNI').forEach(function (a) {
        if (a.status_verif !== 'menunggu') return;
        var s = S[a.nisn];
        if (!s || !(lingkup[a.nisn] || (s.status === 'lulus' && bolehUbahSiswa_(user, a.nisn)))) return;
        var o = strip_(a); o.rombel = s.rombel; hasil.push(o);
      });
      rows_('PERMINTAAN_RESET').forEach(function (r) {
        if (r.status !== 'menunggu' || !bolehProsesReset_(user, r)) return;
        var o = strip_(r); o.rombel = r.nisn && S[r.nisn] ? S[r.nisn].rombel : ''; reset.push(o);
      });
    } catch (e) { console.warn('antrean tambahan dilewati', e); }
  }
  var n = { n_to: toList.length, n_prestasi: prs.length, n_hasil: hasil.length, n_reset: reset.length, n_konseling: 0 };
  if (user.role === 'bk' || user.role === 'admin') {
    try {
      var lk = typeof lingkupKonseling_ === 'function' ? lingkupKonseling_(user) : lingkup;
      n.n_konseling = rows_('KONSELING').filter(function (k) { return k.status === 'diajukan' && lk[k.nisn]; }).length;
    } catch (e) { /* sheet lama */ }
  }
  // pendaftaran akun guru (BK, wali kelas, kepala sekolah) menunggu persetujuan admin
  var staf = [];
  if (user.role === 'admin' && typeof stafMenunggu_ === 'function') {
    try { staf = stafMenunggu_(); } catch (e) { staf = []; }
  }
  n.n_staf = staf.length;
  if (!lengkap) return n;
  n.to = toList; n.prestasi = prs; n.hasil = hasil; n.reset = reset;
  n.staf = staf.map(function (u) { return { user_id: u.user_id, username: u.username, nama: u.nama, email: u.email, role: u.role, kelas_binaan: u.kelas_binaan, created_at: u.created_at }; });
  if (staf.length) n.rombel = daftarRombel_();
  return n;
}
function A_antrean(p, user) { return hitungAntrean_(user, true); }

// ---------------------------------------------------------------- beasiswa, checklist, mentoring
function A_setBeasiswa(p, user) {
  var s = akses_(user, p.nisn || user.ref_id, 'ubah');
  if (user.role === 'pimsek' || user.role === 'ortu') fail_('AKSES_DITOLAK');
  cekPersetujuan_(user, s);
  var bea = str_(p.bea_id), st = str_(p.status);
  if (ENUM_.status_beasiswa.indexOf(st) < 0) fail_('VALIDASI', 'Status tidak dikenal');
  if (!master_().beasiswa.some(function (b) { return b.bea_id === bea; })) fail_('VALIDASI', 'Beasiswa tidak ditemukan');
  withLock_(function () {
    invalidate_('BEASISWA_SISWA');
    var r = ambil_('BEASISWA_SISWA', s.nisn).filter(function (x) { return x.bea_id === bea; })[0];
    if (r) update_('BEASISWA_SISWA', r, { status: st, updated_at: now_() });
    else append_('BEASISWA_SISWA', [{ nisn: s.nisn, bea_id: bea, status: st, updated_at: now_() }]);
  });
  return true;
}
function A_setChecklist(p, user) {
  var s = akses_(user, p.nisn || user.ref_id, 'ubah');
  if (user.role === 'pimsek' || user.role === 'ortu') fail_('AKSES_DITOLAK');
  cekPersetujuan_(user, s);
  var dok = str_(p.dok_id), st = str_(p.status);
  if (ENUM_.status_checklist.indexOf(st) < 0) fail_('VALIDASI', 'Status tidak dikenal');
  var d = master_().dokumen.filter(function (x) { return x.dok_id === dok; })[0];
  if (!d) fail_('VALIDASI', 'Dokumen tidak dikenal');
  withLock_(function () {
    invalidate_('CHECKLIST_SISWA');
    var r = ambil_('CHECKLIST_SISWA', s.nisn).filter(function (x) { return x.dok_id === dok; })[0];
    var patch = { status: st, catatan: str_(p.catatan, 200), updated_at: now_() };
    if (r) update_('CHECKLIST_SISWA', r, patch);
    else append_('CHECKLIST_SISWA', [{ cek_id: nextId_('CHECKLIST_SISWA', 'cek_id', 'CEK-', 6), nisn: s.nisn, jalur: d.jalur, dok_id: dok,
      judul: d.nama_dokumen, tenggat: '', status: st, catatan: patch.catatan, updated_at: patch.updated_at }]);
  });
  return true;
}
function A_simpanMentoring(p, user) {
  if (['bk', 'admin', 'wali'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var s = akses_(user, p.nisn, 'ubah');
  var topik = str_(p.topik, 120), ringkasan = str_(p.ringkasan, 2000);
  if (!topik || !ringkasan) fail_('VALIDASI', 'Topik dan ringkasan wajib diisi');
  var privat = p.privat && bolehLihatPrivat_(user) ? 'ya' : 'tidak';
  withLock_(function () {
    append_('MENTORING', [{ mentoring_id: nextId_('MENTORING', 'mentoring_id', 'MNT-', 5), nisn: s.nisn, staf_user_id: user.user_id,
      staf_nama: user.nama, tanggal: isoDate_(p.tanggal) || today_(), topik: topik, ringkasan: ringkasan,
      tindak_lanjut: str_(p.tindak_lanjut, 500), tenggat: isoDate_(p.tenggat), privat: privat, created_at: now_() }]);
  });
  audit_(user, 'simpan_mentoring', 'MENTORING', s.nisn, { privat: privat });
  if (privat !== 'ya') kabari_(s.nisn, 'mentoring', 'Catatan pendampingan baru', topik + ' — dari ' + user.nama, 'beranda', true);
  return mentoringUntuk_(user, ambil_('MENTORING', s.nisn));
}

// ---------------------------------------------------------------- daftar & statistik
function daftarRingkas_(user, p) {
  var R = idx_('RINGKASAN_SISWA', 'nisn'), U = {}, PS = {};
  rows_('USERS').forEach(function (u) { if (u.role === 'siswa') U[u.ref_id] = u.status; });
  rows_('PSIKOMETRI').forEach(function (r) { PS[r.nisn] = r; });   // baris terakhir per siswa (sama seperti terakhir_)
  var q = str_(p.q).toUpperCase(), kelas = str_(p.kelas).toUpperCase(), angk = str_(p.angkatan).toUpperCase();
  return lingkupSiswa_(user).filter(function (s) {
    if (kelas && String(s.rombel).toUpperCase() !== kelas && String(s.kelas).toUpperCase() !== kelas) return false;
    if (angk && String(s.angkatan).toUpperCase() !== angk) return false;
    if (q && String(s.nama).toUpperCase().indexOf(q) < 0 && String(s.nis).indexOf(q) < 0 && String(s.nisn).indexOf(q) < 0) return false;
    return true;
  }).map(function (s) {
    var r = R[s.nisn] || {};
    return { nisn: s.nisn, nis: s.nis, nama: s.nama, jk: s.jk, kelas: s.kelas, rombel: s.rombel, angkatan: s.angkatan,
      peminatan: (PS[s.nisn] || {}).peminatan || '', akun: U[s.nisn] || '', rata: r.rata_kumulatif, rank: r.rank_angkatan, n: r.n_angkatan, eligible: r.eligible,
      n_to: r.n_to, to_tertimbang: r.to_tertimbang, proyeksi: r.proyeksi_utbk, jumlah_target: r.jumlah_target,
      target_utama: r.target_utama, label: r.label_utama, kuadran: r.kuadran_utama, kesiapan: r.kesiapan_rata,
      peluang: r.peluang_gabungan, peringatan: r.peringatan, dihitung_at: r.dihitung_at };
  }).sort(function (a, b) { return a.rombel === b.rombel ? (a.nama < b.nama ? -1 : 1) : (a.rombel < b.rombel ? -1 : 1); });
}
function A_daftarSiswa(p, user) {
  if (['wali', 'bk', 'admin', 'pimsek'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  var rombel = {};
  lingkupSiswa_(user).forEach(function (s) { rombel[s.rombel] = (rombel[s.rombel] || 0) + 1; });
  return { siswa: daftarRingkas_(user, p), rombel: Object.keys(rombel).sort(), perlu_hitung: rows_('RINGKASAN_SISWA').length === 0 };
}
function statistik_(user, p) {
  var list = daftarRingkas_(user, p || {});
  var T = rows_('TARGET').filter(function (t) { return t.status === 'aktif' || t.status === 'draf'; });
  var inScope = {}; list.forEach(function (s) { inScope[s.nisn] = s; });
  var m = master_();
  var hitung = function (arr, f) { var o = {}; arr.forEach(function (x) { var k = f(x) || '—'; o[k] = (o[k] || 0) + 1; }); return o; };
  var perRombel = {};
  list.forEach(function (s) {
    var r = perRombel[s.rombel] = perRombel[s.rombel] || { rombel: s.rombel, n: 0, akun: 0, punya_target: 0, eligible: 0, to_sum: 0, to_n: 0, kes_sum: 0, kes_n: 0 };
    r.n++; if (s.akun === 'aktif') r.akun++; if (+s.jumlah_target > 0) r.punya_target++; if (s.eligible === 'ya') r.eligible++;
    if (s.to_tertimbang !== '' && s.to_tertimbang !== undefined) { r.to_sum += +s.to_tertimbang; r.to_n++; }
    if (s.kesiapan !== '' && s.kesiapan !== undefined) { r.kes_sum += +s.kesiapan; r.kes_n++; }
  });
  var tScope = T.filter(function (t) { return inScope[t.nisn]; });
  var ptCount = {}, prodiCount = {};
  tScope.forEach(function (t) {
    var pr = m.prodi[t.prodi_id]; if (!pr) return; var pt = m.pt[pr.pt_id]; var k = pt ? pt.singkatan : '?'; ptCount[k] = (ptCount[k] || 0) + 1;
    var kp = t.prodi_id; if (!prodiCount[kp]) prodiCount[kp] = { prodi: str_(pr.nama_prodi) + (pr.jenjang ? ' (' + pr.jenjang + ')' : ''), pt: k, n: 0 }; prodiCount[kp].n++;
  });
  var namaJalur = (typeof SC !== 'undefined' && SC.NAMA_JALUR) || {};
  return {
    jumlah_siswa: list.length, akun_aktif: list.filter(function (s) { return s.akun === 'aktif'; }).length,
    punya_target: list.filter(function (s) { return +s.jumlah_target > 0; }).length,
    label: hitung(list.filter(function (s) { return s.label; }), function (s) { return s.label; }),
    kuadran: hitung(list.filter(function (s) { return s.kuadran; }), function (s) { return s.kuadran; }),
    kategori_target: hitung(tScope, function (t) { var pr = m.prodi[t.prodi_id]; return pr && m.pt[pr.pt_id] ? m.pt[pr.pt_id].kategori : ''; }),
    pt_terfavorit: Object.keys(ptCount).map(function (k) { return { pt: k, n: ptCount[k] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 10),
    // v1.6.0: grafik baru di Statistik (dari TARGET asli; tanpa nama siswa)
    prodi_terfavorit: Object.keys(prodiCount).map(function (k) { return prodiCount[k]; }).sort(function (a, b) { return b.n - a.n || (a.prodi < b.prodi ? -1 : 1); }).slice(0, 10),
    jalur_target: hitung(tScope, function (t) { var j = str_(t.jalur_rencana).toUpperCase(); return j ? (namaJalur[j] || j) : 'Belum ditentukan'; }),
    label_belum: list.filter(function (s) { return s.target_utama && !s.label; }).length,
    per_rombel: Object.keys(perRombel).sort().map(function (k) {
      var r = perRombel[k];
      return { rombel: k, n: r.n, akun: r.akun, punya_target: r.punya_target, eligible: r.eligible,
        rata_to: r.to_n ? Math.round(r.to_sum / r.to_n) : null, kesiapan: r.kes_n ? Math.round(r.kes_sum / r.kes_n) : null };
    }),
    gerbang: hitung(rows_('LOG_GERBANG'), function (g) { return g.pilihan; }),
    angkatan: daftarAngkatan_(user),
    perlu_hitung: rows_('RINGKASAN_SISWA').length === 0,
    terakhir_dihitung: PropertiesService.getScriptProperties().getProperty('LAST_RECALC') || ''
  };
}
/** Angkatan dalam cakupan pengguna beserta kelasnya sekarang (tombol saring Statistik mengikuti kenaikan kelas). */
function daftarAngkatan_(user) {
  var per = {};
  lingkupSiswa_(user).forEach(function (s) {
    var a = str_(s.angkatan);
    if (!a) return;
    var o = per[a] = per[a] || { angkatan: a, n: 0, kelas: {} };
    o.n++;
    if (s.kelas) o.kelas[s.kelas] = (o.kelas[s.kelas] || 0) + 1;
  });
  return Object.keys(per).sort().map(function (a) {
    var o = per[a], k = Object.keys(o.kelas).sort(function (x, y) { return o.kelas[y] - o.kelas[x]; })[0] || '';
    return { angkatan: a, kelas: k, n: o.n };
  });
}
function A_statistik(p, user) {
  if (['wali', 'bk', 'admin', 'pimsek'].indexOf(user.role) < 0) fail_('AKSES_DITOLAK');
  return statistik_(user, p);
}
function perhatian_(user) {
  return daftarRingkas_(user, {}).filter(function (s) {
    return s.kuadran === 'D' || /syarat tidak terpenuhi|kuadran D|lewat batas|lewat tenggat/i.test(String(s.peringatan || '')) || (s.kelas === 'XII' && !(+s.jumlah_target > 0));
  }).slice(0, 60).map(function (s) {
    var alasan = [];
    if (s.kuadran === 'D') alasan.push('Kuadran D');
    if (/syarat tidak terpenuhi/i.test(String(s.peringatan))) alasan.push('Syarat tidak terpenuhi');
    if (/lewat tenggat/i.test(String(s.peringatan))) alasan.push('Dokumen lewat tenggat');
    if (s.kelas === 'XII' && !(+s.jumlah_target > 0)) alasan.push('XII belum punya target');
    return { nisn: s.nisn, nama: s.nama, rombel: s.rombel, alasan: alasan.join(', ') || s.peringatan };
  });
}

// ---------------------------------------------------------------- admin
function A_users(p, user) {
  pastikanAkunUnik_();
  var S = idx_('SISWA', 'nisn');
  var ml = masukTerakhir_();
  var list = rows_('USERS').filter(function (u) { return u.status !== 'verifikasi'; }).map(function (u) {
    var o = { user_id: u.user_id, role: u.role, username: u.username, email: u.email, nama: u.nama, status: u.status,
      kelas_binaan: u.kelas_binaan, ref_id: u.ref_id, created_at: u.created_at,
      last_login: (ml[str_(u.user_id)] || '') > str_(u.last_login) ? ml[str_(u.user_id)] : u.last_login };
    if (u.role === 'siswa' && S[u.ref_id]) o.rombel = S[u.ref_id].rombel;
    return o;
  });
  if (user.role === 'wali') {
    var k = kelasBinaan_(user);
    list = list.filter(function (u) { return u.role === 'siswa' && k.indexOf(String(u.rombel).toUpperCase()) >= 0; });
  }
  if (user.role === 'bk') list = list.filter(function (u) { return u.role === 'siswa' || u.role === 'ortu' || (u.role === 'wali' && u.status !== 'menunggu'); });
  var rombel = {};
  rows_('SISWA').forEach(function (s) { if (!rombel[s.rombel]) rombel[s.rombel] = { rombel: s.rombel, wali_kelas: s.wali_kelas, n: 0 }; rombel[s.rombel].n++; });
  var out = { users: list, rombel: Object.keys(rombel).sort().map(function (k) { return rombel[k]; }) };
  if (user.role === 'admin') {
    // laporan perapian ID akun ganda terakhir (ditampilkan di Admin › Pengguna selama 14 hari)
    try {
      var rp = JSON.parse(PropertiesService.getScriptProperties().getProperty('AKUN_DIRAPIKAN') || 'null');
      if (rp && rp.waktu && rp.waktu >= addDaysIso_(today_(), -14)) out.akun_dirapikan = rp;
    } catch (e) { /* abaikan */ }
  }
  return out;
}
function A_simpanUser(p, user) {
  var role = str_(p.role), nama = str_(p.nama, 80), email = str_(p.email, 120).toLowerCase(), status = str_(p.status || 'aktif');
  if (ROLES_STAF_.indexOf(role) < 0) fail_('VALIDASI', 'Role staf tidak dikenal');
  if (!nama || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail_('VALIDASI', 'Nama dan email valid wajib diisi');
  if (['aktif', 'nonaktif'].indexOf(status) < 0) fail_('VALIDASI', 'Status tidak dikenal');
  var rombelAda = {};
  rows_('SISWA').forEach(function (s) { rombelAda[String(s.rombel).toUpperCase()] = 1; });
  var kb = str_(p.kelas_binaan, 200).split(',').map(function (x) { return x.trim().toUpperCase().replace(/\s+/g, ' '); }).filter(Boolean);
  kb.forEach(function (k) { if (!rombelAda[k]) fail_('VALIDASI', 'Kelas ' + k + ' tidak ada di data SISWA'); });
  if (role === 'wali' && !kb.length) fail_('VALIDASI', 'Wali kelas wajib punya kelas binaan');
  var id = str_(p.user_id);
  // akun yang diubah ditentukan di luar kunci (perapian ID ganda memakai kuncinya sendiri), lalu dibaca ulang di dalam kunci
  var sasaran = id ? akunSasaran_(p, user, '') : null;
  if (sasaran && ROLES_STAF_.indexOf(sasaran.role) < 0) fail_('VALIDASI', 'Akun staf tidak ditemukan');
  var res = withLock_(function () {
    invalidate_('USERS');
    var dup = rows_('USERS').filter(function (u) { return (samaUsername_(u.email, email) || samaUsername_(u.username, email)) && !(sasaran && str_(u.user_id) === str_(sasaran.user_id)); })[0];
    if (dup && dup.status === 'verifikasi' && typeof hapusUserBaris_ === 'function') { hapusUserBaris_(dup); dup = null; invalidate_('USERS'); }
    if (dup) fail_('VALIDASI', 'Email sudah dipakai akun lain');
    if (sasaran) {
      var row = akunTepat_(sasaran);
      var sendiri = str_(row.user_id) === str_(user.user_id);
      if (sendiri && (status !== 'aktif' || role !== 'admin')) fail_('VALIDASI', 'Tidak bisa menurunkan/menonaktifkan akun sendiri');
      var unameLama = str_(row.username).toLowerCase(), peranLama = str_(row.role), statusLama = str_(row.status);
      update_('USERS', row, { role: role, nama: nama, email: email, username: email, kelas_binaan: kb.join(', '), status: status });
      if (unameLama !== email) {
        // username berganti: sesi lama akun itu berakhir; admin yang mengubah email sendiri tetap masuk dengan sesi ini
        akhiriSesiId_([row.user_id], sendiri ? user._token : '');
        if (sendiri) gantiUsernameSesi_(user._token, email);
      } else if (!sendiri && (status !== 'aktif' || peranLama !== role || ['aktif', '', 'terkunci'].indexOf(statusLama) < 0)) {
        // dinonaktifkan atau perannya diganti: sesi lama berakhir dan tidak hidup lagi walau akun diaktifkan kembali
        akhiriSesiId_([row.user_id]);
      }
      return { user_id: row.user_id };
    }
    var pwd = tempPassword_(), salt = Utilities.getUuid().replace(/-/g, '');
    pastikanKolom_('USERS', ['wajib_ganti']);
    var u = { user_id: nextId_('USERS', 'user_id', 'USR-', 5), role: role, username: email, email: email, nama: nama,
      password_hash: hash_(pwd, salt), salt: salt, status: status, gagal_login: 0, terkunci_sampai: '', ref_id: '',
      kelas_binaan: kb.join(', '), created_at: now_(), last_login: '', wajib_ganti: 'ya' };
    append_('USERS', [u]);
    return { user_id: u.user_id, password_awal: pwd };
  });
  audit_(user, 'simpan_user', 'USERS', res.user_id, { role: role, email: email });
  return res;
}
/** Sesi yang sedang dipakai ikut memakai username baru (admin mengubah email akunnya sendiri). */
function gantiUsernameSesi_(token, uname) {
  catatSesi_(token, { username: str_(uname).toLowerCase() });
  var s = tokenBertanda_(token) ? null : rows_('SESSIONS').filter(function (r) { return r.token === token; })[0];
  if (s) simpanSesiCache_(token, { u: s.user_id, e: s.expired_at, n: uname, c: s.created_at });
}
/** Reset password oleh admin/BK/wali. Akun sasaran harus tepat: lewat NISN (akun siswa itu) atau lewat user_id + username
 *  yang dikonfirmasi di layar. Akun sendiri tidak pernah direset dari sini. */
function A_resetPassword(p, user) {
  var target = null;
  if (p.nisn) {
    var s = akses_(user, p.nisn, 'ubah');
    pastikanAkunUnik_();
    var akun = rows_('USERS').filter(function (u) { return u.role === 'siswa' && u.ref_id === s.nisn; });
    if (akun.length > 1) akun = akun.filter(function (u) { return u.status !== 'nonaktif'; });
    if (!akun.length) fail_('VALIDASI', 'Siswa ini belum membuat akun. Minta siswa mendaftar dengan NISN & tanggal lahir.');
    if (akun.length > 1) fail_('AKUN_GANDA', 'Siswa ini punya lebih dari satu akun aktif. Nonaktifkan akun yang tidak dipakai di Admin › Pengguna, lalu ulangi.');
    target = akun[0];
    cekBukanAkunSendiri_(target, user, 'reset');
  } else target = akunSasaran_(p, user, 'reset');
  // Akun staf (wali/bk/pimsek/admin) hanya boleh direset admin, agar jejak audit tidak bisa dipalsukan antar-staf.
  var boleh = user.role === 'admin' || (user.role === 'bk' && ['siswa', 'ortu'].indexOf(target.role) >= 0) || (user.role === 'wali' && target.role === 'siswa');
  if (!boleh) fail_('AKSES_DITOLAK');
  if (target.role === 'siswa' && user.role !== 'admin') akses_(user, target.ref_id, 'ubah');
  var pwd = tempPassword_(), kena = null;
  withLock_(function () {
    pastikanKolom_('USERS', ['wajib_ganti']);
    invalidate_('USERS');
    var row = akunTepat_(target), salt = Utilities.getUuid().replace(/-/g, '');
    // status hanya diubah untuk membuka kunci; akun nonaktif/menunggu tetap seperti semula
    var patch = { salt: salt, password_hash: hash_(pwd, salt), gagal_login: 0, terkunci_sampai: '', wajib_ganti: 'ya' };
    if (row.status === 'terkunci') patch.status = 'aktif';
    update_('USERS', row, patch);
    akhiriSesiId_([row.user_id]);
    kena = strip_(row);
  });
  audit_(user, 'reset_password', 'USERS', kena.user_id, { username: kena.username, nama: kena.nama, peran: kena.role });
  return { user_id: kena.user_id, username: kena.username, nama: kena.nama, role: kena.role, password_baru: pwd };
}
function A_setStatusAkun(p, user) {
  var st = str_(p.status);
  if (['aktif', 'nonaktif'].indexOf(st) < 0) fail_('VALIDASI', 'Status tidak dikenal');
  var target = akunSasaran_(p, user, 'status');
  if (user.role !== 'admin') {
    if (target.role !== 'siswa') fail_('AKSES_DITOLAK');
    akses_(user, target.ref_id, 'ubah');
  }
  withLock_(function () {
    invalidate_('USERS');
    var row = akunTepat_(target), statusLama = str_(row.status);
    update_('USERS', row, { status: st, gagal_login: 0, terkunci_sampai: '' });
    // dinonaktifkan, atau diaktifkan kembali dari status lain: sesi lama tidak pernah hidup lagi
    if (st === 'nonaktif' || ['aktif', '', 'terkunci'].indexOf(statusLama) < 0) akhiriSesiId_([row.user_id]);
  });
  audit_(user, 'status_akun', 'USERS', target.user_id, { status: st, username: target.username });
  return true;
}
function A_settings(p, user) { return rows_('SETTINGS').map(strip_); }
function A_simpanSettings(p, user) {
  var items = (Array.isArray(p.items) ? p.items : []).filter(function (it) { return it && typeof it === 'object'; });
  var cur = {};
  rows_('SETTINGS').forEach(function (r) { cur[r.key] = r.value; });
  items.forEach(function (it) { cur[str_(it.key)] = str_(it.value, 500); });
  var n = function (k) { return +String(cur[k]).replace(',', '.'); };
  var sum = function (ks) { return ks.reduce(function (s, k) { return s + n(k); }, 0); };
  if (Math.abs(sum(['bobot_snbp_rapor', 'bobot_snbp_prestasi', 'bobot_snbp_tka']) - 1) > 0.011) fail_('VALIDASI', 'Jumlah bobot SNBP harus 1');
  if (Math.abs(sum(['bobot_ik_minat', 'bobot_ik_akademik', 'bobot_ik_kognitif']) - 1) > 0.011) fail_('VALIDASI', 'Jumlah bobot IK harus 1');
  if (!(n('ambang_aman_snbp') > n('ambang_kompetitif_snbp') && n('ambang_kompetitif_snbp') > n('ambang_menantang_snbp'))) fail_('VALIDASI', 'Urutan ambang SNBP harus Aman > Kompetitif > Menantang');
  if (!(n('rasio_aman') > n('rasio_kompetitif') && n('rasio_kompetitif') > n('rasio_menantang'))) fail_('VALIDASI', 'Urutan rasio harus Aman > Kompetitif > Menantang');
  if (cur.url_ptln && !/^https:\/\//.test(cur.url_ptln)) fail_('VALIDASI', 'URL PTLN harus diawali https://');
  if (cur.url_ruang_tumbuh && !/^https:\/\//.test(cur.url_ruang_tumbuh)) fail_('VALIDASI', 'URL Ruang Tumbuh harus diawali https://');
  items.forEach(function (it) { if (str_(it.key) === 'daftar_staf' && ['ya', 'tidak'].indexOf(str_(it.value).toLowerCase()) < 0) fail_('VALIDASI', 'daftar_staf diisi ya atau tidak'); });
  var btBaru = null;
  items.forEach(function (it) { if (str_(it.key) === 'batas_target') btBaru = str_(it.value, 500); });
  if (btBaru && !isoDate_(btBaru)) fail_('VALIDASI', 'batas_target harus berformat YYYY-MM-DD, contoh 2026-10-31');
  withLock_(function () {
    invalidate_('SETTINGS');
    var byKey = {};
    rows_('SETTINGS').forEach(function (r) { byKey[r.key] = r; });
    var btLama = byKey.batas_target ? str_(byKey.batas_target.value) : '';
    items.forEach(function (it) {
      var k = str_(it.key), v = str_(it.value, 500);
      if (!k) return;
      if (byKey[k]) { if (String(byKey[k].value) !== v) update_('SETTINGS', byKey[k], { value: v }); }
      else append_('SETTINGS', [{ key: k, value: v, keterangan: 'ditambahkan dari aplikasi' }]);
    });
    // jadwal "Batas penetapan target" di kalender seleksi ikut digeser (Fitur.gs)
    if (btBaru !== null && btBaru !== btLama && typeof sinkronKalenderBatasTarget_ === 'function') sinkronKalenderBatasTarget_(btLama, btBaru);
  });
  bumpVer_('MASTER');
  audit_(user, 'simpan_settings', 'SETTINGS', '', items);
  return A_settings({}, user);
}
function A_hitungUlang(p, user) { return hitungSemua_(); }
/** Versi tiap file .gs: pembaruan yang hanya menempel sebagian file (mis. Code.gs baru, Fitur.gs lama) terlihat di Admin › Alat. */
function versiFile_() {
  return { 'Code.gs': CD_VERSION, 'Fitur.gs': typeof FITUR_VERSION_ !== 'undefined' ? FITUR_VERSION_ : 'lama', 'Setup.gs': typeof SETUP_VERSION_ !== 'undefined' ? SETUP_VERSION_ : 'lama',
    'Scoring.gs': typeof SC !== 'undefined' && SC.VERSI ? SC.VERSI : 'lama' };
}
function A_diagnostik(p, user) {
  var out = { versi_backend: CD_VERSION, waktu: now_(), zona: tz_(), sheets: {}, triggers: [], db: ss_().getName(), db_id: ss_().getId() };
  ss_().getSheets().forEach(function (sh) { out.sheets[sh.getName()] = Math.max(0, sh.getLastRow() - 1); });
  try { out.triggers = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction() + ' (' + t.getEventType() + ')'; }); } catch (e) { out.triggers = ['tidak bisa dibaca']; }
  out.terakhir_dihitung = PropertiesService.getScriptProperties().getProperty('LAST_RECALC') || '';
  out.pepper = !!PropertiesService.getScriptProperties().getProperty('PEPPER');
  out.terakhir_backup = PropertiesService.getScriptProperties().getProperty('LAST_BACKUP') || '';
  out.backup_simpan = +setting_('backup_simpan', 14) || 14;
  out.versi_file = versiFile_();
  var pesan = [], beda = Object.keys(out.versi_file).filter(function (k) { return out.versi_file[k] !== CD_VERSION; });
  // identitas akun: ID ganda (dirapikan otomatis) dan NISN/email yang tercatat di lebih dari satu baris (perlu dicek manual)
  try {
    pastikanAkunUnik_();
    var unameGanda = {}, hit = {};
    rows_('USERS').forEach(function (u) {
      var k = /^\d+$/.test(str_(u.username)) ? padNisn_(u.username) : str_(u.username).toLowerCase();
      if (!k) return;
      hit[k] = (hit[k] || 0) + 1;
      if (hit[k] === 2) unameGanda[k] = 1;
    });
    out.akun = { id_ganda: grupAkun_().ganda.slice(), username_ganda: Object.keys(unameGanda) };
    try { out.akun.dirapikan_terakhir = JSON.parse(PropertiesService.getScriptProperties().getProperty('AKUN_DIRAPIKAN') || 'null'); } catch (e2) { out.akun.dirapikan_terakhir = null; }
    if (out.akun.id_ganda.length) pesan.push('Ada akun ber-ID sama yang belum bisa dirapikan otomatis (' + out.akun.id_ganda.join(', ') + '): jalankan menu Career Deck › 6. Periksa & perbaiki data.');
    if (out.akun.username_ganda.length) pesan.push('NISN/email berikut tercatat di lebih dari satu baris USERS: ' + out.akun.username_ganda.slice(0, 10).join(', ') + '. Nonaktifkan atau hapus baris yang tidak dipakai di sheet USERS.');
    var nisnHit = {}, nisnGanda = [];
    rows_('SISWA').forEach(function (x) { if (!x.nisn) return; nisnHit[x.nisn] = (nisnHit[x.nisn] || 0) + 1; if (nisnHit[x.nisn] === 2) nisnGanda.push(x.nisn); });
    out.siswa_ganda = nisnGanda;
    if (nisnGanda.length) pesan.push('NISN berikut tercatat lebih dari sekali di sheet SISWA: ' + nisnGanda.slice(0, 10).join(', ') + '. Hapus baris dobel agar siswa tidak terhitung dua kali.');
  } catch (e) { /* diagnostik tidak boleh gagal */ }
  if (beda.length) pesan.push('File ' + beda.join(', ') + ' belum versi ' + CD_VERSION + '. Tempel ulang file tersebut dari paket terbaru, simpan, lalu buat versi deployment baru.');
  if (typeof cekFungsiGanda_ === 'function' && cekFungsiGanda_()) pesan.push(cekFungsiGanda_());
  // file PembaruanData.gs yang sudah ditempel tetapi belum diterapkan lewat menu spreadsheet
  try {
    if (typeof dataPembaruan_ === 'function') {
      var pd = dataPembaruan_(), kapan = PropertiesService.getScriptProperties().getProperty('PEMBARUAN:' + pd.id) || '';
      out.pembaruan_data = { id: pd.id, judul: pd.judul, diterapkan: kapan };
      if (!kapan) pesan.push('File PembaruanData.gs (' + pd.id + ') sudah ada di proyek tetapi datanya belum diterapkan: buka spreadsheet database, lalu menu Career Deck › Terapkan pembaruan data.');
    }
  } catch (e) { /* diagnostik tidak boleh gagal karena file data */ }
  out.peringatan = pesan.join(' ');
  return out;
}

// ============================================================ HITUNG SEMUA (malam / tombol)
function hitungSemua_() {
  var t0 = Date.now();
  MEMO_ = {};
  bumpVer_('MASTER');
  var m = master_();
  var siswa = rows_('SISWA').filter(function (s) { return s.status === 'aktif' || !s.status; });
  var g = function (name) { var o = {}; rows_(name).forEach(function (r) { (o[r.nisn] = o[r.nisn] || []).push(r); }); return o; };
  var P = g('PROFIL_KARIER'), PS = g('PSIKOMETRI'), K = g('KESIAPAN_NONAKADEMIK'), R = g('RINGKASAN_RAPOR'), PR = g('PRESTASI'),
    CL = g('CHECKLIST_SISWA'), BS = g('BEASISWA_SISWA'), T = g('TARGET');
  var TO = groupTO_(rows_('HASIL_TO'));
  var maxPoin = {};
  siswa.forEach(function (s) {
    var v = SC.prestasiPoin((PR[s.nisn] || []).filter(function (p) { return p.status_verif === 'terverifikasi'; }));
    maxPoin[s.angkatan] = Math.max(maxPoin[s.angkatan] || 0, v);
  });
  var summary = {}, ringkas = [], now = now_(), t = today_(), gagal = 0, daftarGagal = [];
  siswa.forEach(function (s) {
    try {
      var input = { S: m.settings, today: t, siswa: strip_(s), profil: terakhir_(P[s.nisn] || []) || {}, psiko: terakhir_(PS[s.nisn] || []) || {},
        kesiapan: terakhir_(K[s.nisn] || []) || {}, rapor: (R[s.nisn] || []).filter(raporAktif_),
        tos: TO[s.nisn] || [], prestasi: PR[s.nisn] || [], checklist: CL[s.nisn] || [], beasiswaStatus: BS[s.nisn] || [],
        targets: T[s.nisn] || [], cohortMaxPoin: maxPoin[s.angkatan] || 0, master: m };
      var h = SC.analisis(input);
      h.targets.forEach(function (o) { if (!o.error) summary[o.target_id] = targetSummary_(o); });
      var rk = { nisn: s.nisn, kelas: s.kelas, rombel: s.rombel, dihitung_at: now };
      for (var k in h.ringkasan) rk[k] = h.ringkasan[k];
      ringkas.push(rk);
    } catch (e) {
      gagal++;
      console.error('hitung gagal ' + s.nisn, e);
      if (daftarGagal.length < 40) daftarGagal.push({ nisn: s.nisn, nama: s.nama, rombel: s.rombel, pesan: String(e && e.message || e).slice(0, 160) });
    }
  });
  withLock_(function () {
    invalidate_('TARGET');
    var tt = table_('TARGET');
    var rowsT = tt.rows.slice().sort(function (a, b) { return a._row - b._row; });
    if (rowsT.length) {
      var first = rowsT[0]._row, last = rowsT[rowsT.length - 1]._row;
      var vals = tt.sheet.getRange(first, 1, last - first + 1, tt.header.length).getValues();
      rowsT.forEach(function (r) {
        var sm = summary[r.target_id];
        if (!sm) return;
        sm.dihitung_at = now;
        var line = vals[r._row - first];
        tt.header.forEach(function (h, i) { if (sm[h] !== undefined) line[i] = cellVal_(h, sm[h]); });
      });
      // pertahankan format teks untuk kolom tanggal/nisn
      vals = vals.map(function (line) { return line.map(function (v, i) { return v instanceof Date ? nv_(tt.header[i], v) : v; }); });
      vals = vals.map(function (line) { return line.map(function (v, i) { return (typeof v === 'string' && v.charAt(0) !== "'") ? cellVal_(tt.header[i], v) : v; }); });
      tandaiTulis_('TARGET');
      tt.sheet.getRange(first, 1, vals.length, tt.header.length).setValues(vals);
      invalidate_('TARGET');
    }
    rewrite_('RINGKASAN_SISWA', ringkas);
  });
  var props = PropertiesService.getScriptProperties();
  props.setProperty('LAST_RECALC', now);
  // siswa yang prediksinya gagal dihitung (data tidak lazim) ditampilkan di Admin › Pemeriksaan sistem
  try { props.setProperty('HITUNG_GAGAL', JSON.stringify({ waktu: now, jumlah: gagal, daftar: daftarGagal }).slice(0, 8500)); } catch (e) { /* abaikan */ }
  if (gagal) catatGalat_('server', 'hitungSemua', 'Prediksi gagal dihitung untuk ' + gagal + ' siswa', daftarGagal.map(function (x) { return x.rombel + ' · ' + x.pesan; }).join(' | '), '');
  return { jumlah: siswa.length, gagal: gagal, detik: Math.round((Date.now() - t0) / 100) / 10, waktu: now };
}

/** Catat waktu terakhir sebuah jadwal otomatis berjalan (dibaca pemeriksaan sistem: jadwal yang berhenti terdeteksi). */
function tandaiJob_(nama) { try { PropertiesService.getScriptProperties().setProperty('JOB_TERAKHIR:' + nama, now_()); } catch (e) { /* abaikan */ } }
/** Trigger harian (dipasang dari menu Career Deck). */
function jobMalam() {
  tandaiJob_('jobMalam');
  try { MEMO_ = {}; pastikanAkunUnik_(); } catch (e) { console.warn('perapian akun gagal', e); }
  try { if (typeof rapikanIdData_ === 'function') rapikanIdData_(); } catch (e) { console.warn('perapian ID data gagal', e); }
  try { hitungSemua_(); } catch (e) { console.error('hitung ulang malam gagal', e); }
  try {
    withLock_(function () {
      // waktu masuk terakhir dipindahkan ke USERS sebelum sesi lama dibersihkan
      invalidate_('SESSIONS');
      var ml = masukTerakhir_();
      if (!Object.keys(ml).length) return;
      ubahKolom_('USERS', 'last_login', function (v, r) { var w = ml[str_(r.user_id)] || ''; return w > str_(r.last_login) ? w : undefined; });
    });
  } catch (e) { console.warn('catat masuk terakhir gagal', e); }
  try {
    withLock_(function () {
      if (!ss_().getSheetByName('LOG_MASUK')) return;
      invalidate_('LOG_MASUK');
      var tua = addDaysIso_(today_(), -2), lm = rows_('LOG_MASUK'), sisaLm = lm.filter(function (r) { return str_(r.waktu) >= tua; });
      if (sisaLm.length !== lm.length) rewrite_('LOG_MASUK', sisaLm.map(strip_));
    });
  } catch (e) { console.warn('bersih catatan masuk gagal', e); }
  try {
    withLock_(function () {
      invalidate_('SESSIONS');
      var t = table_('SESSIONS'), batas = Utilities.formatDate(new Date(Date.now() - 2 * 86400000), tz_(), 'yyyy-MM-dd HH:mm:ss');
      // catatan keluar (J:…) disimpan sampai tokennya pasti sudah kedaluwarsa
      var sisa = t.rows.filter(function (r) { return r.expired_at > batas || (String(r.token).indexOf('J:') === 0 && String(r.created_at) > batas); }).map(strip_);
      if (sisa.length !== t.rows.length) rewrite_('SESSIONS', sisa);
    });
  } catch (e) { console.warn('bersih sesi gagal', e); }
}

// ============================================================ ROUTES
var ROUTES_ = {
  ping: { fn: A_ping, publik: true, get: true },
  publik: { fn: A_publik, publik: true, get: true },
  logGerbang: { fn: A_logGerbang, publik: true },
  gambarGerbang: { fn: A_gambarGerbang, publik: true, get: true },
  katalog: { fn: A_katalog, publik: true, get: true },
  cekNisn: { fn: A_cekNisn, publik: true },
  daftar: { fn: A_daftar, publik: true },
  daftarOrtu: { fn: A_daftarOrtu, publik: true },
  login: { fn: A_login, publik: true },
  me: { fn: A_me },
  catatMasuk: { fn: A_catatMasuk },
  siapkanMassal: { fn: A_siapkanMassal, roles: ['admin', 'bk'] },
  ujiBeban: { fn: A_ujiBeban, roles: ['admin'] },
  logout: { fn: A_logout },
  gantiPassword: { fn: A_gantiPassword },
  tambahAnak: { fn: A_tambahAnak, roles: ['ortu'] },
  buatKodeOrtu: { fn: A_buatKodeOrtu, roles: ['siswa', 'wali', 'bk', 'admin'] },
  beranda: { fn: A_beranda },
  siswa: { fn: A_siswa },
  rekomendasi: { fn: A_rekomendasi },
  simulasi: { fn: A_simulasi },
  simpanProfil: { fn: A_simpanProfil },
  simpanKesiapan: { fn: A_simpanKesiapan },
  simpanTarget: { fn: A_simpanTarget, roles: ['siswa', 'bk', 'admin'] },
  konfirmasiTarget: { fn: A_konfirmasiTarget, roles: ['siswa', 'bk', 'admin'] },
  hapusTarget: { fn: A_hapusTarget, roles: ['siswa', 'bk', 'admin'] },
  simpanTO: { fn: A_simpanTO, roles: ['siswa', 'wali', 'bk', 'admin'] },
  verifikasiTO: { fn: A_verifikasiTO, roles: ['wali', 'bk', 'admin'] },
  hapusTO: { fn: A_hapusTO, roles: ['siswa', 'wali', 'bk', 'admin'] },
  simpanTargetTes: { fn: A_simpanTargetTes, roles: ['siswa', 'wali', 'bk', 'admin'] },
  simpanPrestasi: { fn: A_simpanPrestasi, roles: ['siswa', 'wali', 'bk', 'admin'] },
  verifikasiPrestasi: { fn: A_verifikasiPrestasi, roles: ['wali', 'bk', 'admin'] },
  bukti: { fn: A_bukti },
  antrean: { fn: A_antrean, roles: ['wali', 'bk', 'admin'] },
  setBeasiswa: { fn: A_setBeasiswa },
  setChecklist: { fn: A_setChecklist },
  simpanMentoring: { fn: A_simpanMentoring, roles: ['wali', 'bk', 'admin'] },
  daftarSiswa: { fn: A_daftarSiswa, roles: ['wali', 'bk', 'admin', 'pimsek'] },
  statistik: { fn: A_statistik, roles: ['wali', 'bk', 'admin', 'pimsek'] },
  users: { fn: A_users, roles: ['admin', 'bk', 'wali'] },
  simpanUser: { fn: A_simpanUser, roles: ['admin'] },
  resetPassword: { fn: A_resetPassword, roles: ['admin', 'bk', 'wali'] },
  setStatusAkun: { fn: A_setStatusAkun, roles: ['admin', 'bk', 'wali'] },
  settings: { fn: A_settings, roles: ['admin', 'bk'] },
  simpanSettings: { fn: A_simpanSettings, roles: ['admin'] },
  hitungUlang: { fn: A_hitungUlang, roles: ['admin', 'bk'] },
  diagnostik: { fn: A_diagnostik, roles: ['admin', 'bk'] }
};
