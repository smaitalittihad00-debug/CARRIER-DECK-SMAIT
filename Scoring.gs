/**
 * Career Deck — Scoring.gs
 * Mesin prediksi: Indeks Keselarasan (IK), peluang per jalur (PTN, Politeknik, PTS, Kedinasan),
 * proyeksi skor hari-H, Peta Kebutuhan 8 dimensi, peluang gabungan, rekomendasi, beasiswa, checklist.
 *
 * File ini MURNI (tidak memakai layanan Google), sehingga bisa diuji di luar Apps Script.
 * Semua angka kebijakan dibaca dari objek settings (sheet SETTINGS).
 * Semua hasil adalah ESTIMASI untuk konseling, bukan jaminan kelulusan.
 */
var SC = (function () {
  'use strict';

  var LABEL_VALID = ['Aman', 'Kompetitif', 'Menantang', 'Sangat Menantang'];
  var URUT_LABEL = { 'Aman': 4, 'Kompetitif': 3, 'Menantang': 2, 'Sangat Menantang': 1 };
  var TNI_POLRI = { 'AKMIL': 1, 'AAL': 1, 'AAU': 1, 'AKPOL': 1 };
  var STOP = { dan: 1, ilmu: 1, of: 1, s1: 1, program: 1, studi: 1, jurusan: 1, prodi: 1, fakultas: 1, sarjana: 1, terapan: 1 };
  var ABBR = [
    [/\bt\.\s*/g, 'teknik '], [/\bfkg\b/g, 'kedokteran gigi'], [/\bfk\b/g, 'kedokteran'], [/\bftmd\b/g, 'teknik mesin'],
    [/\bhi\b/g, 'hubungan internasional'], [/\bdkv\b/g, 'desain komunikasi visual'], [/\bkesmas\b/g, 'kesehatan masyarakat'],
    [/\bperawat\b/g, 'keperawatan'], [/\bpendidikan dokter\b/g, 'kedokteran'], [/\bdokter\b/g, 'kedokteran'],
    [/\bakuntan\b/g, 'akuntansi'], [/\bpsikolog\b/g, 'psikologi'], [/\bpjkr\b/g, 'keolahragaan'], [/\bolahraga\b/g, 'keolahragaan'],
    [/\bakpol\b/g, 'kepolisian akpol'], [/\bakmil\b/g, 'pertahanan akmil'], [/\bpenerbangan\b/g, 'penerbang'],
    [/\bperminyakan\b/g, 'perminyakan'], [/\binternational\b/g, 'internasional']
  ];

  // ------------------------------------------------------------------ util
  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var n = parseFloat(String(v).replace(',', '.'));
    return isFinite(n) ? n : null;
  }
  function r1(v) { return v === null || v === undefined ? null : Math.round(v * 10) / 10; }
  function r2(v) { return v === null || v === undefined ? null : Math.round(v * 100) / 100; }
  // angka & tanggal untuk kalimat yang dibaca siswa (format Indonesia: koma desimal, 2 Feb 2027, Rp7.500.000)
  function ang(v, d) {
    var n = num(v);
    if (n === null) return '-';
    var f = Math.pow(10, d === undefined ? 1 : d);
    return String(Math.round(n * f) / f).replace('.', ',');
  }
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function tglId(s) { var d = toDate(s); return d ? d.getUTCDate() + ' ' + BLN[d.getUTCMonth()] + ' ' + d.getUTCFullYear() : String(s || ''); }
  function rp(v) { var n = num(v); return n === null ? '-' : 'Rp' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function toDate(s) {
    if (!s) return null;
    if (s instanceof Date) return s;
    var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  }
  function iso(d) { return d ? d.toISOString().slice(0, 10) : ''; }
  function addDays(d, n) { return new Date(d.getTime() + n * 86400000); }
  function diffDays(a, b) { return Math.round((a.getTime() - b.getTime()) / 86400000); }
  function norm(t) {
    t = ' ' + String(t || '').toLowerCase().replace(/\([^)]*\)/g, ' ') + ' ';
    for (var i = 0; i < ABBR.length; i++) t = t.replace(ABBR[i][0], ABBR[i][1]);
    return t.replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function tokens(t) {
    return norm(t).split(' ').filter(function (w) { return w.length > 2 && !STOP[w]; });
  }
  function mirip(a, b) {
    if (a === b) return true;
    if (a.length < 5 || b.length < 5) return false;
    // kesamaan awalan (tahan salah ketik ringan)
    var n = Math.min(a.length, b.length), same = 0;
    for (var i = 0; i < n; i++) { if (a[i] === b[i]) same++; else break; }
    return same >= Math.max(5, Math.floor(n * 0.75));
  }
  function list(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  function parseBobot(s, def) {
    var o = {};
    String(s || def).split(',').forEach(function (p) { var kv = p.split(':'); if (kv.length === 2) o[kv[0].trim()] = num(kv[1]) || 0; });
    return o;
  }

  // ------------------------------------------------------------ settings
  function settings(raw) {
    var s = {};
    for (var k in raw) s[k] = raw[k];
    var nums = ['kuota_eligible_persen', 'bobot_snbp_rapor', 'bobot_snbp_prestasi', 'bobot_snbp_tka', 'ambang_aman_snbp',
      'ambang_kompetitif_snbp', 'ambang_menantang_snbp', 'tambah_ambang_ketat_5_10', 'tambah_ambang_ketat_10_20',
      'tambah_ambang_ketat_20', 'ambang_aman_pmdk', 'ambang_kompetitif_pmdk', 'ambang_menantang_pmdk', 'rasio_aman',
      'rasio_kompetitif', 'rasio_menantang', 'pg_posisi_aman', 'pts_rapor_min_default', 'to_faktor_a', 'to_faktor_b',
      'interval_minggu_to', 'proyeksi_slope_min', 'proyeksi_slope_max', 'bobot_ik_minat', 'bobot_ik_akademik',
      'bobot_ik_kognitif', 'ik_sangat_selaras', 'ik_selaras', 'ik_cukup', 'peluang_aman', 'peluang_kompetitif',
      'peluang_menantang', 'peluang_sangat_menantang', 'peluang_gabungan_maks', 'ew_turun_rapor', 'min_sampel_alumni'];
    var def = { kuota_eligible_persen: 40, bobot_snbp_rapor: 0.8, bobot_snbp_prestasi: 0.1, bobot_snbp_tka: 0.1,
      ambang_aman_snbp: 80, ambang_kompetitif_snbp: 60, ambang_menantang_snbp: 45, tambah_ambang_ketat_5_10: 5,
      tambah_ambang_ketat_10_20: 10, tambah_ambang_ketat_20: 15, ambang_aman_pmdk: 70, ambang_kompetitif_pmdk: 55,
      ambang_menantang_pmdk: 40, rasio_aman: 1, rasio_kompetitif: 0.93, rasio_menantang: 0.85, pg_posisi_aman: 0.5,
      pts_rapor_min_default: 75, to_faktor_a: 0, to_faktor_b: 1, interval_minggu_to: 4, proyeksi_slope_min: -2,
      proyeksi_slope_max: 8, bobot_ik_minat: 0.4, bobot_ik_akademik: 0.4, bobot_ik_kognitif: 0.2, ik_sangat_selaras: 75,
      ik_selaras: 60, ik_cukup: 45, peluang_aman: 0.8, peluang_kompetitif: 0.55, peluang_menantang: 0.27,
      peluang_sangat_menantang: 0.08, peluang_gabungan_maks: 0.95, ew_turun_rapor: 3, min_sampel_alumni: 5 };
    nums.forEach(function (k) { var v = num(s[k]); s[k] = v === null ? def[k] : v; });
    s.bobot_to_arr = String(s.bobot_to || '0.5,0.3,0.2').split(',').map(num).filter(function (x) { return x !== null; });
    if (!s.bobot_to_arr.length) s.bobot_to_arr = [0.5, 0.3, 0.2];
    s.proksi_pg = String(s.proksi_pg_ketat || '600:5,650:10,700:15').split(',').map(function (p) {
      var kv = p.split(':'); return { pg: num(kv[0]), tambah: num(kv[1]) };
    }).filter(function (x) { return x.pg !== null && x.tambah !== null; }).sort(function (a, b) { return a.pg - b.pg; });
    s.bobot_kesiapan_obj = parseBobot(s.bobot_kesiapan, 'tes:25,akademik:20,syarat:15,dokumen:10,biaya:10,keselarasan:10,prestasi:5,jadwal:5');
    s.kk_proksi_iq = String(s.kk_proksi_iq || 'tidak').toLowerCase() === 'ya';
    return s;
  }

  function labelBatas(v, aman, komp, men) {
    if (v >= aman) return 'Aman';
    if (v >= komp) return 'Kompetitif';
    if (v >= men) return 'Menantang';
    return 'Sangat Menantang';
  }
  function labelRasio(r, S) { return labelBatas(r, S.rasio_aman, S.rasio_kompetitif, S.rasio_menantang); }
  function peluangLabel(label, S) {
    return { 'Aman': S.peluang_aman, 'Kompetitif': S.peluang_kompetitif, 'Menantang': S.peluang_menantang,
      'Sangat Menantang': S.peluang_sangat_menantang }[label];
  }

  // ------------------------------------------------------------ akademik
  function akademik(rapor, S) {
    var rows = (rapor || []).filter(function (r) { return num(r.semester) !== null && (num(r.rata_kelas) !== null || num(r.rank_angkatan) !== null); })
      .sort(function (a, b) { return num(a.semester) - num(b.semester); });
    if (!rows.length) return null;
    var last = rows[rows.length - 1];
    var rataK = rows.map(function (r) { return num(r.rata_kelas); }).filter(function (x) { return x !== null; });
    var rataA = rows.map(function (r) { return num(r.rata_angkatan); }).filter(function (x) { return x !== null; });
    // peringkat diambil dari semester terakhir yang punya peringkat (rapor semester terbaru bisa baru berisi rata-rata saja)
    var lastRank = rows.filter(function (r) { return num(r.rank_angkatan) !== null; }).pop() || last;
    var lastRankK = rows.filter(function (r) { return num(r.rank_kelas) !== null; }).pop() || last;
    var rank = num(lastRank.rank_angkatan), n = num(lastRank.n_angkatan);
    var persentil = null;
    if (rank !== null && n) persentil = n <= 1 ? 100 : clamp((n - rank) / (n - 1) * 100, 0, 100);
    var batas = num(lastRank.batas_eligible);
    if (batas === null && n) batas = Math.round(S.kuota_eligible_persen / 100 * n);
    var tren = null, prev = rows.length > 1 ? rows[rows.length - 2] : null;
    if (prev && num(prev.rata_kelas) !== null && num(last.rata_kelas) !== null) tren = num(last.rata_kelas) - num(prev.rata_kelas);
    return {
      semester_terakhir: num(last.semester), n_semester: rows.length,
      rata_kumulatif: rataK.length ? r2(rataK.reduce(function (a, b) { return a + b; }, 0) / rataK.length) : null,
      rata_angkatan_kumulatif: rataA.length ? r2(rataA.reduce(function (a, b) { return a + b; }, 0) / rataA.length) : null,
      rank_kelas: num(lastRankK.rank_kelas), n_kelas: num(lastRankK.n_kelas), rank_angkatan: rank, n_angkatan: n, semester_peringkat: num(lastRank.semester),
      persentil: r1(persentil), batas_eligible: batas,
      eligible: rank !== null && batas !== null ? rank <= batas : null,
      tren: r2(tren), turun: tren !== null && tren <= -S.ew_turun_rapor,
      semesters: rows.map(function (r) {
        return { semester: num(r.semester), rata_kelas: num(r.rata_kelas), rank_kelas: num(r.rank_kelas), n_kelas: num(r.n_kelas),
          rata_angkatan: num(r.rata_angkatan), rank_angkatan: num(r.rank_angkatan), n_angkatan: num(r.n_angkatan),
          batas_eligible: num(r.batas_eligible) };
      })
    };
  }

  // ----------------------------------------------------------------- tes
  /** tos: [{to_id, jenis_tes, to_ke, tanggal, nama_to, status_verif, subs:{kode:skor}}] */
  function ringkasTes(tos, jenis, struktur, S, today, tglTes) {
    var sub = (struktur || {})[jenis] || [];
    var agr = sub.length ? sub[0].agregasi : 'rata';
    var list0 = (tos || []).filter(function (t) { return t.jenis_tes === jenis && t.status_verif === 'terverifikasi'; });
    if (!list0.length) return { jenis: jenis, n: 0, riwayat: [] };
    // tanggal: pakai tanggal asli; bila kosong gunakan asumsi (TO ke-n terakhir = asumsi_tanggal_to_terakhir)
    var anchor = toDate(S.asumsi_tanggal_to_terakhir) || today;
    var interval = (S.interval_minggu_to || 4) * 7;
    var undated = list0.filter(function (t) { return !toDate(t.tanggal); });
    var maxKe = undated.reduce(function (m, t) { return Math.max(m, num(t.to_ke) || 0); }, 0);
    var hasil = list0.map(function (t) {
      var d = toDate(t.tanggal), asumsi = false;
      if (!d) { d = addDays(anchor, -((maxKe - (num(t.to_ke) || maxKe)) * interval)); asumsi = true; }
      var vals = [], norm0 = {};
      sub.forEach(function (s) {
        var v = num(t.subs[s.kode]);
        if (v !== null) {
          vals.push(v);
          var mn = num(s.skor_min) || 0, mx = num(s.skor_max) || 100;
          norm0[s.kode] = r1(clamp((v - mn) / (mx - mn) * 100, 0, 100));
        }
      });
      var total = num(t.subs.TOTAL);
      if (total === null && vals.length) total = agr === 'jumlah' ? vals.reduce(function (a, b) { return a + b; }, 0)
        : vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
      if (total !== null && jenis === 'UTBK') total = S.to_faktor_a + S.to_faktor_b * total;
      return { to_id: t.to_id, to_ke: num(t.to_ke), nama_to: t.nama_to, tanggal: iso(d), tanggal_asumsi: asumsi,
        subs: t.subs, norm: norm0, total: r1(total), _d: d };
    }).filter(function (x) { return x.total !== null; }).sort(function (a, b) { return a._d - b._d || (a.to_ke || 0) - (b.to_ke || 0); });
    if (!hasil.length) return { jenis: jenis, n: 0, riwayat: [] };
    var terbaru = hasil.slice().reverse();
    var w = S.bobot_to_arr.slice(0, Math.min(3, terbaru.length));
    var tw = w.reduce(function (a, b) { return a + b; }, 0);
    var tertimbang = 0;
    for (var i = 0; i < w.length; i++) tertimbang += terbaru[i].total * w[i] / tw;
    var perSub = {};
    sub.forEach(function (s) {
      var vs = [], ws = 0, acc = 0;
      for (var i = 0; i < terbaru.length && vs.length < 3; i++) {
        var v = num(terbaru[i].subs[s.kode]);
        if (v !== null) vs.push(v);
      }
      if (!vs.length) return;
      var ww = S.bobot_to_arr.slice(0, vs.length);
      ws = ww.reduce(function (a, b) { return a + b; }, 0);
      vs.forEach(function (v, j) { acc += v * ww[j] / ws; });
      perSub[s.kode] = r1(acc);
    });
    var last = terbaru[0], prev = terbaru[1];
    var tren = prev ? (last.total > prev.total + 5 ? 'naik' : last.total < prev.total - 5 ? 'turun' : 'stabil') : null;
    var turun2 = terbaru.length >= 3 && terbaru[0].total < terbaru[1].total && terbaru[1].total < terbaru[2].total;
    var lemah = Object.keys(last.norm).map(function (k) { return { kode: k, norm: last.norm[k], skor: num(last.subs[k]) }; })
      .sort(function (a, b) { return a.norm - b.norm; }).slice(0, 2)
      .map(function (x) {
        var s = sub.filter(function (y) { return y.kode === x.kode; })[0];
        return { kode: x.kode, nama: s ? s.subtes : x.kode, skor: x.skor, norm: x.norm,
          level: x.norm < 50 ? 'Dasar' : x.norm < 75 ? 'Menengah' : 'Lanjut' };
      });
    var proy = proyeksi(hasil, tglTes, S, tertimbang);
    return {
      jenis: jenis, n: hasil.length, tertimbang: r1(tertimbang), terakhir: last.total, tanggal_terakhir: last.tanggal,
      tren: tren, turun2x: turun2, per_subtes: perSub, subtes_lemah: lemah, proyeksi: proy,
      riwayat: hasil.map(function (h) { return { to_id: h.to_id, to_ke: h.to_ke, nama_to: h.nama_to, tanggal: h.tanggal,
        tanggal_asumsi: h.tanggal_asumsi, total: h.total, subs: h.subs }; })
    };
  }

  function proyeksi(hasil, tglTes, S, tertimbang) {
    var tgl = toDate(tglTes);
    if (!tgl) return null;
    var last = hasil[hasil.length - 1];
    var minggu = Math.max(0, diffDays(tgl, last._d) / 7);
    if (hasil.length < 3) {
      return { metode: 'tanpa_tren', nilai: r1(tertimbang), bawah: null, atas: null, kemiringan_per_minggu: 0,
        minggu_tersisa: r1(minggu), tgl_tes: iso(tgl), catatan: 'Butuh minimal 3 TO untuk membaca tren' };
    }
    var t0 = hasil[0]._d;
    var xs = hasil.map(function (h) { return diffDays(h._d, t0) / 7; });
    var ys = hasil.map(function (h) { return h.total; });
    var n = xs.length, ws = xs.map(function (_, i) { return 0.5 + (n > 1 ? i / (n - 1) : 1); });
    var sw = 0, sx = 0, sy = 0;
    for (var i = 0; i < n; i++) { sw += ws[i]; sx += ws[i] * xs[i]; sy += ws[i] * ys[i]; }
    var mx = sx / sw, my = sy / sw, sxx = 0, sxy = 0;
    for (i = 0; i < n; i++) { sxx += ws[i] * (xs[i] - mx) * (xs[i] - mx); sxy += ws[i] * (xs[i] - mx) * (ys[i] - my); }
    var b = sxx > 0 ? sxy / sxx : 0;
    var bRaw = b;
    b = clamp(b, S.proyeksi_slope_min, S.proyeksi_slope_max);
    var a = my - b * mx;
    var res = 0;
    for (i = 0; i < n; i++) { var e = ys[i] - (a + b * xs[i]); res += ws[i] * e * e; }
    var sigma = Math.sqrt(res / sw);
    var xT = diffDays(tgl, t0) / 7;
    var nilai = a + b * xT;
    // jangan memproyeksikan di bawah 85% skor tertimbang saat ini bila tren datar/negatif ringan
    return { metode: 'regresi_tertimbang', nilai: r1(nilai), bawah: r1(nilai - Math.max(sigma, 15)), atas: r1(nilai + Math.max(sigma, 15)),
      kemiringan_per_minggu: r2(b), kemiringan_asli: r2(bRaw), dibatasi: b !== bRaw, minggu_tersisa: r1(minggu), tgl_tes: iso(tgl),
      catatan: hasil.some(function (h) { return h.tanggal_asumsi; }) ? 'Sebagian tanggal TO diasumsikan (lihat SETTINGS)' : '' };
  }

  // ----------------------------------------------------------- keselarasan
  function textMatchScore(prodi, pt, sumber) {
    var pt_s = String(pt && pt.singkatan || '').toLowerCase();
    var rekom = norm(sumber.rekom), own = norm(sumber.pilihan);
    var ptok = tokens(prodi.nama_prodi);
    function cover(text) {
      if (!text) return 0;
      var tt = text.split(' ');
      if (pt_s && (TNI_POLRI[pt_s.toUpperCase()] || ['ipdn', 'stan', 'pkn stan', 'stis', 'stin', 'stmkg'].indexOf(pt_s) >= 0) && text.indexOf(pt_s.split(' ').pop()) >= 0) return 1;
      if (!ptok.length) return 0;
      var hit = ptok.filter(function (w) { return tt.some(function (x) { return mirip(w, x); }); }).length;
      return hit / ptok.length;
    }
    var cR = cover(rekom), cO = cover(own);
    if (cR >= 0.99) return { skor: 100, alasan: 'Prodi sesuai rekomendasi psikotes' };
    if (cR >= 0.5) return { skor: 85, alasan: 'Sebagian besar sesuai rekomendasi psikotes' };
    if (sumber.peminatan && prodi.peminatan && sumber.peminatan === prodi.peminatan) return { skor: 70, alasan: 'Rumpun prodi sama dengan kelas peminatan (' + sumber.peminatan + ')' };
    if (cO >= 0.99) return { skor: 70, alasan: 'Sesuai pilihan yang pernah disampaikan siswa' };
    var rb = { Teknik: 'Saintek', Kesehatan: 'Saintek', Soshum: 'Soshum' }[sumber.peminatan];
    if (rb && prodi.rumpun_besar === rb) return { skor: 55, alasan: 'Rumpun besar sama (' + rb + ')' };
    if (!sumber.rekom && !sumber.peminatan && !sumber.pilihan) return null;
    return { skor: 40, alasan: 'Belum terlihat kaitan dengan minat/rekomendasi psikotes' };
  }

  var KK_IQ = { 'rata-rata bawah': 45, 'rata-rata': 60, 'rata-rata atas': 70, 'diatas rata-rata': 75, 'di atas rata-rata': 75, 'superior': 85, 'sangat superior': 95 };

  function hitungIK(ctx, prodi, pt) {
    var S = ctx.S, ps = ctx.psiko || {}, komp = [];
    var riasec = ['r', 'i', 'a', 's', 'e', 'c'].map(function (k) { return num(ps[k]); });
    var adaRiasec = riasec.every(function (x) { return x !== null; });
    var km = null, kmAlasan = '';
    if (adaRiasec && /^[RIASEC]{3}$/i.test(String(prodi.kode_riasec || ''))) {
      var k = String(prodi.kode_riasec).toLowerCase().split('');
      km = 0.5 * num(ps[k[0]]) + 0.3 * num(ps[k[1]]) + 0.2 * num(ps[k[2]]);
      kmAlasan = 'Skor RIASEC terhadap kode prodi ' + prodi.kode_riasec;
    } else {
      var tm = textMatchScore(prodi, pt, { rekom: ps.rekom_teks, peminatan: ps.peminatan, pilihan: ctx.pilihanTeks });
      if (tm) { km = tm.skor; kmAlasan = tm.alasan + ' (pencocokan teks)'; }
    }
    if (km !== null) komp.push({ kode: 'KM', nama: 'Minat', w: S.bobot_ik_minat, v: km, alasan: kmAlasan });
    var ak = ctx.akademik;
    if (ak && ak.persentil !== null) komp.push({ kode: 'KA', nama: 'Akademik', w: S.bobot_ik_akademik, v: ak.persentil,
      alasan: 'Persentil angkatan dari peringkat rapor (mapel pendukung belum tersedia)' });
    var kk = null, kkAlasan = '';
    var aspek = list(prodi.profil_kognitif);
    if (aspek.length && aspek.every(function (a) { return num(ps[a]) !== null; })) {
      kk = aspek.reduce(function (s, a) { return s + num(ps[a]); }, 0) / aspek.length;
      kkAlasan = 'Rata skor kognitif: ' + aspek.join(', ');
    } else if (S.kk_proksi_iq && ps.kategori_iq && KK_IQ[String(ps.kategori_iq).toLowerCase()] !== undefined) {
      kk = KK_IQ[String(ps.kategori_iq).toLowerCase()];
      kkAlasan = 'Proksi kategori IQ';
    }
    if (kk !== null) komp.push({ kode: 'KK', nama: 'Kognitif', w: S.bobot_ik_kognitif, v: kk, alasan: kkAlasan });
    if (komp.length < 2) return { ik: null, pesan: 'Data belum cukup (butuh minimal 2 dari: minat, akademik, kognitif)', komponen: komp };
    var tw = komp.reduce(function (s, c) { return s + c.w; }, 0);
    var ik = komp.reduce(function (s, c) { return s + c.v * c.w / tw; }, 0);
    komp.forEach(function (c) { c.v = r1(c.v); c.w_efektif = r2(c.w / tw); });
    return { ik: r1(ik), kategori: kategoriIK(ik, S), sementara: komp.length < 3, komponen: komp };
  }
  function kategoriIK(ik, S) {
    if (ik === null || ik === undefined) return '';
    if (ik >= S.ik_sangat_selaras) return 'Sangat Selaras';
    if (ik >= S.ik_selaras) return 'Selaras';
    if (ik >= S.ik_cukup) return 'Cukup Selaras';
    return 'Kurang Selaras';
  }

  // ----------------------------------------------------- model per kategori
  function modelPT(pt) {
    if (!pt) return 'PTN';
    if (pt.kategori === 'Kedinasan') return TNI_POLRI[String(pt.singkatan).toUpperCase()] ? 'TNI_POLRI' : 'KEDINASAN';
    if (pt.kategori === 'PTS' || pt.status_pt === 'swasta') return 'PTS';
    if (pt.kategori === 'Politeknik') return 'POLTEK';
    return 'PTN';
  }
  var JALUR_MODEL = {
    PTN: ['SNBP', 'SNBT', 'MANDIRI'], POLTEK: ['SNBP', 'SNBT', 'PMDK_PN'], PTS: ['PTS_RAPOR', 'PTS_TES'],
    KEDINASAN: ['SSCASN'], TNI_POLRI: ['TNI_POLRI']
  };
  var NAMA_JALUR = { SNBP: 'SNBP', SNBT: 'UTBK-SNBT', MANDIRI: 'Mandiri PTN', PMDK_PN: 'PMDK-PN', PTS_RAPOR: 'PTS jalur rapor',
    PTS_TES: 'PTS jalur tes/UTBK', SSCASN: 'Seleksi kedinasan (SKD)', TNI_POLRI: 'Seleksi taruna TNI/Polri' };

  function skorEstimasi(prodi, S) {
    var e = num(prodi.skor_estimasi);
    if (e !== null) return { nilai: e, sumber: prodi.skor_estimasi_sumber || 'manual' };
    var a = num(prodi.pg_min), b = num(prodi.pg_max);
    if (a !== null && b !== null) return { nilai: r1(a + S.pg_posisi_aman * (b - a)), sumber: 'rentang passing grade ' + a + '–' + b + ' (indikatif)' };
    return null;
  }

  function penyesuaianKetat(prodi, ctx) {
    var S = ctx.S, rows = (ctx.master.ketatan || {})[prodi.prodi_id] || [];
    var snbp = rows.filter(function (r) { return String(r.jalur).toUpperCase() === 'SNBP' && num(r.daya_tampung) > 0; })
      .sort(function (a, b) { return num(b.tahun) - num(a.tahun); })[0];
    if (snbp) {
      var rasio = num(snbp.peminat) / num(snbp.daya_tampung);
      var t = rasio > 20 ? S.tambah_ambang_ketat_20 : rasio > 10 ? S.tambah_ambang_ketat_10_20 : rasio > 5 ? S.tambah_ambang_ketat_5_10 : 0;
      return { tambah: t, dasar: 'Keketatan ' + ang(rasio) + ' peminat/kursi (' + snbp.tahun + ')', rasio: r1(rasio) };
    }
    var pg = num(prodi.pg_min), t2 = 0;
    if (pg !== null) S.proksi_pg.forEach(function (x) { if (pg >= x.pg) t2 = x.tambah; });
    return { tambah: t2, dasar: pg !== null ? 'Proksi keketatan dari passing grade minimum ' + pg : 'Data keketatan belum ada', rasio: null };
  }

  function skorRaporGabungan(ctx, pakaiTKA) {
    var S = ctx.S, ak = ctx.akademik;
    var pr = ak && ak.persentil !== null ? ak.persentil : null;
    if (pr === null) return null;
    var pp = ctx.cohortMaxPoin > 0 ? clamp(ctx.poinPrestasi / ctx.cohortMaxPoin * 100, 0, 100) : 0;
    var tka = pakaiTKA && ctx.tes.TKA && ctx.tes.TKA.n ? ctx.tes.TKA.terakhir : null;
    var w = { r: S.bobot_snbp_rapor, p: S.bobot_snbp_prestasi, t: S.bobot_snbp_tka };
    var sementara = false;
    if (tka === null) { var tot = w.r + w.p; w = { r: w.r / tot, p: w.p / tot, t: 0 }; sementara = true; }
    var skor = w.r * pr + w.p * pp + (tka !== null ? w.t * tka : 0);
    return { skor: r1(skor), p_rapor: r1(pr), p_prestasi: r1(pp), p_tka: tka === null ? null : r1(tka), sementara: sementara,
      bobot: { rapor: r2(w.r), prestasi: r2(w.p), tka: r2(w.t) } };
  }

  function jalurRasio(kode, nilai, pembanding, S, extra) {
    var o = { kode: kode, nama: NAMA_JALUR[kode] };
    for (var k in extra) o[k] = extra[k];
    var rasio = nilai / pembanding;
    o.nilai_siswa = r1(nilai); o.pembanding = r1(pembanding); o.rasio = Math.round(rasio * 1000) / 1000;
    o.label = labelRasio(rasio, S);
    o.ip = r1(Math.min(100, rasio / S.rasio_aman * 100));
    o.ip_mentah = r1(rasio / S.rasio_aman * 100);
    o.gap = r1(pembanding - nilai);
    o.batas = { aman: r1(pembanding * S.rasio_aman), kompetitif: r1(pembanding * S.rasio_kompetitif), menantang: r1(pembanding * S.rasio_menantang) };
    return o;
  }

  function cekSyaratKedinasan(ctx, pt) {
    var sy = (ctx.master.syaratKed || {})[pt.pt_id] || {};
    var ks = ctx.kesiapan || {}, siswa = ctx.siswa || {}, gagal = [], kurang = [], info = [], lolos = [];
    var usiaMin = num(sy.usia_min), usiaMax = num(sy.usia_max), acuan = toDate(sy.tanggal_acuan_usia), lahir = toDate(siswa.tgl_lahir);
    if ((usiaMin !== null || usiaMax !== null) && acuan && lahir) {
      var usia = (acuan - lahir) / (365.2425 * 86400000);
      if (usiaMin !== null && usia < usiaMin) gagal.push('Usia ' + ang(usia) + ' th < minimal ' + usiaMin + ' th pada ' + tglId(iso(acuan)));
      else if (usiaMax !== null && usia > usiaMax) gagal.push('Usia ' + ang(usia) + ' th > maksimal ' + usiaMax + ' th pada ' + tglId(iso(acuan)));
      else lolos.push('Usia memenuhi (' + ang(usia) + ' th)');
    } else if (usiaMin !== null || usiaMax !== null) {
      info.push('Tanggal acuan usia belum diisi BK');
    } else info.push('Batas usia tahun berjalan belum diisi BK');
    var tMin = siswa.jk === 'P' ? num(sy.tinggi_p) : num(sy.tinggi_l), tinggi = num(ks.tinggi);
    if (tMin !== null) {
      if (tinggi === null) kurang.push('Isi tinggi badan (syarat min. ' + tMin + ' cm)');
      else if (tinggi < tMin) gagal.push('Tinggi ' + tinggi + ' cm < syarat ' + tMin + ' cm');
      else lolos.push('Tinggi memenuhi (' + tinggi + ' ≥ ' + tMin + ' cm)');
    } else if (String(sy.butuh_tinggi_min).toLowerCase() === 'ya') {
      info.push('Ada syarat tinggi minimal; angka tahun berjalan belum diisi BK' + (tinggi === null ? '; isi tinggi badanmu' : ''));
      if (tinggi === null) kurang.push('Isi tinggi badan');
    }
    if (String(sy.buta_warna_dilarang).toLowerCase() === 'ya') {
      var bw = String(ks.buta_warna || 'belum_dicek');
      if (bw === 'ya') gagal.push('Syarat tidak buta warna');
      else if (bw === 'tidak') lolos.push('Tidak buta warna');
      else kurang.push('Lakukan tes buta warna');
    }
    if (String(sy.status_nikah || '').indexOf('belum') >= 0) lolos.push('Belum menikah');
    if (sy.jurusan_sma) info.push('Syarat jurusan/mapel SMA: ' + sy.jurusan_sma);
    if (num(sy.nilai_min) !== null && ctx.akademik && ctx.akademik.rata_kumulatif !== null) {
      if (ctx.akademik.rata_kumulatif < num(sy.nilai_min)) gagal.push('Rata rapor ' + ang(ctx.akademik.rata_kumulatif, 2) + ' < minimal ' + ang(sy.nilai_min, 2));
      else lolos.push('Nilai rapor memenuhi');
    }
    if (String(sy.kesamaptaan).toLowerCase() === 'ya') info.push('Ada tes kesamaptaan (lari, push up, sit up)');
    return { gagal: gagal, kurang: kurang, info: info, lolos: lolos, catatan: sy.catatan || '' };
  }

  function peluangTarget(ctx, prodi, pt) {
    var S = ctx.S, model = modelPT(pt), hasil = [];
    var est = skorEstimasi(prodi, S);
    var utbk = ctx.tes.UTBK || { n: 0 };
    JALUR_MODEL[model].forEach(function (kode) {
      var j = { kode: kode, nama: NAMA_JALUR[kode] };
      if (kode === 'SNBP' || kode === 'PMDK_PN') {
        var g = skorRaporGabungan(ctx, kode === 'SNBP');
        if (!g) { j.label = 'Belum ada data rapor'; hasil.push(j); return; }
        var adj = penyesuaianKetat(prodi, ctx);
        var base = kode === 'SNBP' ? [S.ambang_aman_snbp, S.ambang_kompetitif_snbp, S.ambang_menantang_snbp]
          : [S.ambang_aman_pmdk, S.ambang_kompetitif_pmdk, S.ambang_menantang_pmdk];
        var bt = base.map(function (b) { return Math.min(95, b + adj.tambah); });
        j.nilai_siswa = g.skor; j.komponen = g; j.batas = { aman: bt[0], kompetitif: bt[1], menantang: bt[2] };
        j.penyesuaian = adj; j.sementara = g.sementara;
        j.label = labelBatas(g.skor, bt[0], bt[1], bt[2]);
        j.ip = r1(Math.min(100, g.skor / bt[0] * 100));
        j.ip_mentah = r1(g.skor / bt[0] * 100);
        j.gap = r1(bt[0] - g.skor);
        if (kode === 'SNBP' && ctx.akademik && ctx.akademik.eligible === false) {
          j.label_hitung = j.label; j.label = 'Belum eligible (estimasi)';
          j.catatan = 'Peringkat angkatan ' + ctx.akademik.rank_angkatan + ' di luar batas eligible ' + ctx.akademik.batas_eligible;
        }
        if (kode === 'PMDK_PN') j.catatan = 'Butuh rekomendasi sekolah (kuota PMDK-PN)';
      } else if (kode === 'SNBT' || kode === 'MANDIRI' || kode === 'PTS_TES' || kode === 'UMPN') {
        if (!est) {
          j.label = kode === 'PTS_TES' ? 'Perlu penilaian BK' : 'Data estimasi belum tersedia';
          j.catatan = kode === 'PTS_TES' ? 'Tes CBT internal kampus; skala berbeda tiap kampus' : 'Passing grade/estimasi prodi belum diisi';
          hasil.push(j); return;
        }
        if (!utbk.n) { j.label = 'Belum ada data TO'; j.pembanding = est.nilai; hasil.push(j); return; }
        j = jalurRasio(kode, utbk.tertimbang, est.nilai, S, { sumber_estimasi: est.sumber, tren: utbk.tren });
        if (kode === 'MANDIRI') j.catatan = 'Memakai estimasi SNBT (estimasi mandiri belum diisi)';
        if (utbk.proyeksi && utbk.proyeksi.nilai !== null) {
          var rp = utbk.proyeksi.nilai / est.nilai;
          j.proyeksi = utbk.proyeksi.nilai; j.label_proyeksi = labelRasio(rp, S);
          var mg = utbk.proyeksi.minggu_tersisa;
          j.butuh_per_minggu = mg > 0 ? r1(Math.max(0, est.nilai - utbk.tertimbang) / mg) : null;
        }
      } else if (kode === 'PTS_RAPOR') {
        var ak = ctx.akademik;
        if (!ak || ak.rata_kumulatif === null) { j.label = 'Belum ada data rapor'; hasil.push(j); return; }
        var min = num(prodi.nilai_rapor_min) || S.pts_rapor_min_default;
        j = jalurRasio(kode, ak.rata_kumulatif, min, S, { catatan: num(prodi.nilai_rapor_min) ? '' : 'Nilai minimum default ' + min + ' (prodi belum diisi)' });
      } else if (kode === 'SSCASN' || kode === 'TNI_POLRI') {
        var sy = cekSyaratKedinasan(ctx, pt);
        j.syarat = sy;
        var skd = ctx.tes.SKD || { n: 0 };
        var amb = ctx.master.ambangSkd;
        if (skd.n) {
          j.skd = { tertimbang: skd.tertimbang, per_subtes: skd.per_subtes };
          if (amb) {
            j.skd.ambang = { TWK: amb.twk, TIU: amb.tiu, TKP: amb.tkp, tahun: amb.tahun };
            j.skd.lolos_ambang = ['TWK', 'TIU', 'TKP'].every(function (k) { return (skd.per_subtes[k] || 0) >= num(amb[k.toLowerCase()]); });
            j.skd.di_bawah = ['TWK', 'TIU', 'TKP'].filter(function (k) { return (skd.per_subtes[k] || 0) < num(amb[k.toLowerCase()]); });
          }
        }
        if (sy.gagal.length) { j.label = 'Tidak memenuhi syarat'; hasil.push(j); return; }
        if (!skd.n) { j.label = sy.kurang.length ? 'Data syarat belum lengkap' : 'Belum ada data TO SKD'; hasil.push(j); return; }
        if (!est) { j.label = 'Data estimasi belum tersedia'; j.catatan = 'BK perlu mengisi skor lolos estimasi (kolom skor_estimasi prodi)'; hasil.push(j); return; }
        var jr = jalurRasio(kode, skd.tertimbang, est.nilai, S, {});
        jr.syarat = sy; jr.skd = j.skd;
        if (j.skd && j.skd.lolos_ambang === false && URUT_LABEL[jr.label] > URUT_LABEL['Menantang']) {
          jr.label = 'Menantang'; jr.ip = Math.min(jr.ip, 92); jr.catatan = 'Ada subtes di bawah ambang: ' + j.skd.di_bawah.join(', ');
        }
        if (sy.kurang.length) { jr.label_hitung = jr.label; jr.label = 'Data syarat belum lengkap'; }
        j = jr;
      }
      hasil.push(j);
    });
    var valid = hasil.filter(function (x) { return LABEL_VALID.indexOf(x.label) >= 0 && x.ip !== undefined; });
    var terbaik = null;
    valid.forEach(function (x) { if (!terbaik || x.ip > terbaik.ip) terbaik = x; });
    return { model: model, jalur: hasil, terbaik: terbaik, estimasi: est };
  }

  function kuadran(ik, labelTerbaik, S) {
    if (ik === null || ik === undefined || !labelTerbaik) return null;
    var sel = ik >= S.ik_selaras, pel = labelTerbaik === 'Aman' || labelTerbaik === 'Kompetitif';
    if (sel && pel) return { kode: 'A', nama: 'Target Ideal', saran: 'Pertahankan target; jaga stabilitas nilai dan TO.' };
    if (sel && !pel) return { kode: 'B', nama: 'Target Perjuangan', saran: 'Intensifkan latihan subtes terlemah; siapkan alternatif serumpun yang lebih longgar.' };
    if (!sel && pel) return { kode: 'C', nama: 'Realistis, Perlu Konseling', saran: 'Peluang besar tetapi kurang sesuai profil; bahas minat dengan guru BK.' };
    return { kode: 'D', nama: 'Evaluasi Ulang', saran: 'Konseling dalam 14 hari; pertimbangkan target dari daftar rekomendasi.' };
  }

  // ----------------------------------------------------------- kalender
  function eventJalur(ctx, jalurDok, today) {
    var ev = (ctx.master.kalender || []).filter(function (e) { return String(e.jalur).toUpperCase() === jalurDok && toDate(e.tgl_selesai) && toDate(e.tgl_selesai) >= today; })
      .sort(function (a, b) { return (toDate(a.tgl_mulai) || toDate(a.tgl_selesai)) - (toDate(b.tgl_mulai) || toDate(b.tgl_selesai)); });
    var daftar = ev.filter(function (e) { return /pendaftaran/i.test(e.nama); })[0];
    return daftar || ev[0] || null;
  }
  function kodeDokumen(ctx, kodeJalur) {
    var j = (ctx.master.jalur || []).filter(function (x) { return x.kode === kodeJalur; })[0];
    return j ? String(j.kode_dokumen || kodeJalur).toUpperCase() : kodeJalur;
  }

  // ----------------------------------------------------------- checklist
  function checklist(ctx, jalurSet, today) {
    var rows = ctx.checklist || [], byDok = {};
    rows.forEach(function (r) { byDok[r.dok_id] = r; });
    var out = [];
    (ctx.master.dokumen || []).forEach(function (d) {
      var jl = String(d.jalur).toUpperCase();
      if (!jalurSet[jl]) return;
      var ev = eventJalur(ctx, jl, today);
      var tenggat = ev ? iso(addDays(toDate(ev.tgl_selesai), -(num(d.h_minus) || 0))) : '';
      var st = byDok[d.dok_id] ? byDok[d.dok_id].status : 'belum';
      out.push({ dok_id: d.dok_id, jalur: jl, judul: d.nama_dokumen, keterangan: d.keterangan, wajib: String(d.wajib) === 'ya',
        status: st || 'belum', tenggat: tenggat, event: ev ? ev.nama : '', event_status: ev ? ev.status : '' });
    });
    return out.sort(function (a, b) { return (a.tenggat || '9') < (b.tenggat || '9') ? -1 : 1; });
  }

  // ----------------------------------------------------------- beasiswa
  var POLA_PONDOK = /pondok|pesantren|ma'?had|mahad|tahfi[dz]h|dayah|madrasah aliyah|pkbm/i;
  function beasiswaCocok(ctx, ptTarget) {
    var S = ctx.S, prof = ctx.profil || {}, siswa = ctx.siswa || {}, out = [], nanti = [];
    var biaya = prof.kesanggupan_biaya || '';
    var poin = ctx.poinPrestasi || 0, tahfidz = ctx.tahfidzJuz || 0;
    var status = {};
    (ctx.beasiswaStatus || []).forEach(function (b) { status[b.bea_id] = b.status; });
    (ctx.master.beasiswa || []).forEach(function (b) {
      if (String(b.status || 'final') !== 'final') return;
      var tags = list(b.tags), skor = 10, alasan = [];
      if (tags.indexOf('daerah_khusus') >= 0) return;
      if (tags.indexOf('santri') >= 0) {
        if (!POLA_PONDOK.test(siswa.asal_smp || '')) return;
        skor += 20; alasan.push('Latar belakang pondok/pesantren');
      }
      if (tags.indexOf('ekonomi') >= 0) {
        if (biaya === 'terbatas') { skor += 50; alasan.push('Kesanggupan biaya terbatas'); }
        else if (biaya === 'cukup') { skor += 5; }
        else if (biaya === 'sangat_cukup') { skor -= 20; }
      }
      if (tags.indexOf('prestasi') >= 0) {
        if (poin > 0) { skor += 20 + Math.min(20, poin / 5); alasan.push('Memiliki prestasi (' + poin + ' poin)'); }
        else if (ctx.akademik && ctx.akademik.persentil >= 80) { skor += 15; alasan.push('Akademik 20% teratas angkatan'); }
      }
      if (tags.indexOf('tahfidz') >= 0) {
        if (tahfidz > 0) { skor += 45; alasan.push('Hafalan ' + tahfidz + ' juz terverifikasi'); }
        else skor -= 5;
      }
      var cak = String(b.cakupan_kampus || '').toUpperCase();
      var cocokKampus = ptTarget.filter(function (pt) { return pt && (cak.indexOf(String(pt.singkatan).toUpperCase()) >= 0 || cak.indexOf(String(pt.nama).toUpperCase()) >= 0); });
      if (cocokKampus.length) { skor += 15; alasan.push('Bermitra dengan ' + cocokKampus.map(function (p) { return p.singkatan; }).join(', ')); }
      if (/seluruh|semua|hampir semua/i.test(cak)) { skor += 5; alasan.push('Berlaku di banyak kampus'); }
      var item = { bea_id: b.bea_id, nama: b.nama, penyelenggara: b.penyelenggara, sumber_dana: b.sumber_dana, benefit: b.benefit,
        syarat: b.syarat, timeline: b.timeline, link: b.link, tags: tags, skor: Math.round(skor), alasan: alasan,
        status: status[b.bea_id] || '', bisa_kelas_12: String(b.bisa_sejak_kelas_12) === 'ya' };
      if (tags.indexOf('mahasiswa_aktif') >= 0 || !item.bisa_kelas_12) nanti.push(item); else out.push(item);
    });
    out.sort(function (a, b) { return b.skor - a.skor; });
    nanti.sort(function (a, b) { return b.skor - a.skor; });
    return { sekarang: out, saat_kuliah: nanti };
  }

  // ------------------------------------------------------ peta kebutuhan
  function st(status, skor, pesan, aksi) { return { status: status, skor: skor === null ? null : Math.round(skor), pesan: pesan, aksi: aksi || [] }; }

  function petaKebutuhan(ctx, tgt, prodi, pt, ik, pel, cl, today) {
    var S = ctx.S, model = pel.model, dims = {}, todo = [];
    var ak = ctx.akademik, utbk = ctx.tes.UTBK || { n: 0 }, skd = ctx.tes.SKD || { n: 0 };
    function aksi(teks, tenggat, prio) { return { teks: teks, tenggat: tenggat || '', prioritas: prio || 'sedang' }; }
    var pakaiRapor = model === 'PTN' || model === 'POLTEK' || model === 'PTS';
    // 1 Akademik
    if (!ak) dims.akademik = st('belum', 0, 'Data rapor belum ada.', [aksi('Minta wali kelas memasukkan ringkasan rapor', '', 'tinggi')]);
    else if (model === 'PTS') {
      var jr = pel.jalur.filter(function (x) { return x.kode === 'PTS_RAPOR'; })[0] || {};
      dims.akademik = st(jr.label === 'Aman' ? 'siap' : 'perhatian', Math.min(100, (jr.rasio || 0) * 100),
        'Rata rapor ' + ang(ak.rata_kumulatif, 2) + ' vs minimum ' + ang(jr.pembanding || S.pts_rapor_min_default, 2) + '.',
        jr.label === 'Aman' ? [] : [aksi('Naikkan rata rapor semester berikutnya', '', 'sedang')]);
    } else if (model === 'KEDINASAN' || model === 'TNI_POLRI') {
      dims.akademik = st('siap', ak.persentil, 'Rata rapor ' + ang(ak.rata_kumulatif, 2) + '; rapor dipakai sebagai syarat administrasi.', []);
    } else {
      var el = ak.eligible, a2 = [];
      var msg = 'Peringkat angkatan ' + ak.rank_angkatan + '/' + ak.n_angkatan + ' (persentil ' + ang(ak.persentil, 0) + '); batas eligible ' + ak.batas_eligible + '.';
      if (el === false) a2.push(aksi('Jalur SNBP belum terbuka: fokus UTBK-SNBT dan jaga nilai semester 5', '', 'tinggi'));
      if (ak.turun) a2.push(aksi('Rata semester terakhir turun ' + ang(Math.abs(ak.tren), 2) + ' poin — evaluasi mapel yang turun', '', 'tinggi'));
      dims.akademik = st(el === false ? 'belum' : (ak.turun || ak.persentil < 60 ? 'perhatian' : 'siap'), ak.persentil,
        msg + (el === true ? ' Masuk estimasi eligible SNBP.' : el === false ? ' Belum masuk estimasi eligible SNBP.' : ''), a2);
    }
    // 2 Tes
    var jenisTes = model === 'KEDINASAN' || model === 'TNI_POLRI' ? 'SKD' : (model === 'PTS' ? '' : 'UTBK');
    if (!jenisTes) {
      dims.tes = st('na', null, 'Tes UTBK tidak wajib untuk PTS jalur rapor; beberapa PTS memakai tes CBT internal.', []);
    } else if (jenisTes === 'UTBK') {
      var js = pel.jalur.filter(function (x) { return x.kode === 'SNBT'; })[0] || {};
      if (!utbk.n) dims.tes = st('belum', 0, 'Belum ada hasil TO UTBK terverifikasi.', [aksi('Ikuti TO UTBK dan masukkan hasilnya', '', 'tinggi')]);
      else if (!pel.estimasi) dims.tes = st('perhatian', null, 'Skor TO tertimbang ' + ang(utbk.tertimbang, 0) + '; estimasi skor prodi belum ada.', []);
      else {
        var sk = Math.min(100, utbk.tertimbang / pel.estimasi.nilai * 100), at = [];
        var lemah = (utbk.subtes_lemah || []).map(function (x) { return x.nama; }).join(' & ');
        if (js.label !== 'Aman') at.push(aksi('Tambah ' + ang(Math.max(0, pel.estimasi.nilai - utbk.tertimbang), 0) + ' poin' + (js.butuh_per_minggu ? ' (±' + ang(js.butuh_per_minggu) + ' poin/minggu)' : '') + (lemah ? '; fokus ' + lemah : ''), '', js.label === 'Sangat Menantang' ? 'tinggi' : 'sedang'));
        if (utbk.turun2x) at.push(aksi('Skor TO turun 2 kali berturut-turut — jadwalkan konseling belajar', '', 'tinggi'));
        var pesanT = 'Skor tertimbang ' + ang(utbk.tertimbang, 0) + ' vs estimasi ' + ang(pel.estimasi.nilai, 0) + ' → ' + js.label + '.';
        if (utbk.proyeksi && utbk.proyeksi.nilai !== null && utbk.proyeksi.metode === 'regresi_tertimbang') pesanT += ' Proyeksi hari-H ' + ang(utbk.proyeksi.nilai, 0) + ' (' + (js.label_proyeksi || '-') + ').';
        dims.tes = st(js.label === 'Aman' ? 'siap' : js.label === 'Kompetitif' ? 'perhatian' : 'belum', sk, pesanT, at);
      }
    } else {
      var jk = pel.jalur[0] || {};
      if (!skd.n) dims.tes = st('belum', 0, 'Belum ada hasil TO SKD (TWK, TIU, TKP).', [aksi('Ikuti TO SKD dan masukkan hasilnya', '', 'tinggi')]);
      else {
        var ab = jk.skd && jk.skd.di_bawah && jk.skd.di_bawah.length ? jk.skd.di_bawah : [];
        dims.tes = st(ab.length ? 'belum' : (LABEL_VALID.indexOf(jk.label) >= 0 && URUT_LABEL[jk.label] >= 3 ? 'siap' : 'perhatian'),
          jk.rasio ? Math.min(100, jk.rasio * 100) : (ab.length ? 40 : 70),
          'SKD tertimbang ' + ang(skd.tertimbang, 0) + (ab.length ? '; di bawah ambang: ' + ab.join(', ') : '; lolos ambang TWK/TIU/TKP') + '.',
          ab.length ? [aksi('Latihan intensif ' + ab.join(', ') + ' hingga melewati ambang', '', 'tinggi')] : []);
      }
    }
    // 3 Keselarasan
    if (ik.ik === null) dims.keselarasan = st('belum', null, ik.pesan || 'Data belum cukup.', [aksi('Lengkapi hasil psikotes/minat bersama guru BK', '', 'sedang')]);
    else dims.keselarasan = st(ik.ik >= S.ik_selaras ? 'siap' : ik.ik >= S.ik_cukup ? 'perhatian' : 'belum', ik.ik,
      'IK ' + ang(ik.ik) + ' (' + ik.kategori + ')' + (ik.sementara ? ' — sementara' : '') + '.',
      ik.ik < S.ik_selaras ? [aksi('Diskusikan kecocokan minat dengan prodi ini bersama guru BK', '', 'sedang')] : []);
    // 4 Syarat mutlak & fisik
    var tags = list(prodi.syarat_tags), ks = ctx.kesiapan || {};
    if (model === 'KEDINASAN' || model === 'TNI_POLRI') {
      var sy = (pel.jalur[0] || {}).syarat || { gagal: [], kurang: [], info: [], lolos: [] };
      var a4 = sy.kurang.map(function (k) { return aksi(k, '', 'tinggi'); });
      if (model === 'TNI_POLRI') a4.push(aksi('Periksa kesehatan (mata, gigi, postur) sebelum mendaftar', '', 'sedang'));
      dims.syarat = st(sy.gagal.length ? 'gagal' : sy.kurang.length ? 'belum' : 'siap', sy.gagal.length ? 0 : sy.kurang.length ? 50 : 100,
        sy.gagal.length ? 'Tidak memenuhi: ' + sy.gagal.join('; ') : sy.kurang.length ? 'Data syarat belum lengkap.' : 'Syarat yang tercatat terpenuhi.' + (sy.info.length ? ' ' + sy.info.join('; ') + '.' : ''), a4);
      dims.syarat.detail = sy;
    } else if (tags.indexOf('buta_warna') >= 0) {
      var bw = ks.buta_warna || 'belum_dicek';
      dims.syarat = st(bw === 'ya' ? 'gagal' : bw === 'tidak' ? 'siap' : 'perhatian', bw === 'ya' ? 0 : bw === 'tidak' ? 100 : 50,
        bw === 'ya' ? 'Prodi ini umumnya mensyaratkan tidak buta warna.' : bw === 'tidak' ? 'Tidak buta warna.' : 'Prodi ini umumnya mensyaratkan tidak buta warna; hasil tes belum dicatat.',
        bw === 'tidak' ? [] : [aksi(bw === 'ya' ? 'Konsultasikan pilihan prodi alternatif dengan guru BK' : 'Lakukan tes buta warna dan catat hasilnya', '', 'tinggi')]);
    } else if (tags.indexOf('tes_fisik') >= 0) {
      dims.syarat = st('perhatian', 60, 'Prodi keolahragaan mensyaratkan tes keterampilan/fisik.', [aksi('Siapkan tes fisik & portofolio olahraga', '', 'sedang')]);
    } else dims.syarat = st('na', null, 'Tidak ada syarat fisik khusus yang tercatat.', []);
    // 5 Prestasi & portofolio
    var butuhPorto = tags.indexOf('portofolio') >= 0, adaPorto = (ctx.prestasi || []).some(function (p) { return /portofolio/i.test(p.kategori); });
    if (butuhPorto && !adaPorto) dims.prestasi = st('belum', 20, 'Prodi ini meminta portofolio karya; belum ada portofolio tercatat.', [aksi('Susun dan unggah portofolio karya', '', 'tinggi')]);
    else if (ctx.poinPrestasi > 0) dims.prestasi = st('siap', Math.min(100, 40 + ctx.poinPrestasi), 'Total ' + ctx.poinPrestasi + ' poin prestasi terverifikasi.', []);
    else dims.prestasi = st(model === 'PTN' || model === 'POLTEK' ? 'perhatian' : 'na', model === 'PTN' || model === 'POLTEK' ? 30 : null,
      'Belum ada prestasi terverifikasi.' + (model === 'PTN' || model === 'POLTEK' ? ' Prestasi menambah nilai SNBP dan jalur prestasi mandiri.' : ' Tidak dinilai pada jalur ini, tetapi tetap berguna untuk portofolio.'), model === 'PTN' || model === 'POLTEK' ? [aksi('Catat prestasi/sertifikat yang dimiliki', '', 'rendah')] : []);
    // 6 Biaya & beasiswa
    var biaya = String((ctx.profil || {}).kesanggupan_biaya || '');
    var ukt = num(prodi.ukt_min), batas = num((ctx.profil || {}).batas_ukt);
    if (model === 'KEDINASAN' || model === 'TNI_POLRI') dims.biaya = st('siap', 100, 'Sekolah kedinasan/taruna umumnya tanpa biaya kuliah (ikatan dinas).', []);
    else if (!biaya) dims.biaya = st('belum', 30, 'Kesanggupan biaya belum diisi.', [aksi('Isi kesanggupan biaya bersama orang tua di menu Profil', '', 'sedang')]);
    else if (ukt !== null && batas !== null && ukt > batas) dims.biaya = st('perhatian', 40, 'UKT minimum ' + rp(ukt) + ' melebihi batas keluarga ' + rp(batas) + ' per semester.', [aksi('Siapkan beasiswa (lihat menu Beasiswa)', '', 'tinggi')]);
    else if (biaya === 'terbatas') dims.biaya = st('perhatian', 55, 'Kesanggupan biaya terbatas' + (model === 'PTS' ? ' — biaya PTS umumnya lebih tinggi.' : '.'), [aksi('Siapkan KIP Kuliah / beasiswa yang cocok', '', 'tinggi')]);
    else dims.biaya = st('siap', biaya === 'sangat_cukup' ? 100 : 80, 'Kesanggupan biaya: ' + biaya.replace('_', ' ') + '.', []);
    // 7 Dokumen & akun
    var jalurDok = {};
    pel.jalur.forEach(function (x) { jalurDok[kodeDokumen(ctx, x.kode)] = 1; });
    var docs = cl.filter(function (d) { return jalurDok[d.jalur]; });
    var wajib = docs.filter(function (d) { return d.wajib; }), done = wajib.filter(function (d) { return d.status === 'selesai'; });
    if (!wajib.length) dims.dokumen = st('na', null, 'Belum ada daftar dokumen untuk jalur ini.', []);
    else {
      var pct = done.length / wajib.length * 100;
      var next = wajib.filter(function (d) { return d.status !== 'selesai'; })[0];
      dims.dokumen = st(pct >= 100 ? 'siap' : pct >= 50 ? 'perhatian' : 'belum', pct, done.length + ' dari ' + wajib.length + ' dokumen wajib siap.',
        next ? [aksi(next.judul, next.tenggat, 'sedang')] : []);
    }
    // 8 Jadwal & dukungan
    var evs = Object.keys(jalurDok).map(function (k) { return eventJalur(ctx, k, today); }).filter(Boolean)
      .sort(function (a, b) { return (toDate(a.tgl_mulai) || toDate(a.tgl_selesai)) - (toDate(b.tgl_mulai) || toDate(b.tgl_selesai)); });
    var ev = evs[0], ortu = (ctx.profil || {}).kesesuaian_ortu || '', geo = (ctx.profil || {}).geografis || '';
    var a8 = [], stat8 = 'siap', skor8 = 100, p8 = [];
    if (ev) {
      // tanggal mulai kosong/salah format tidak boleh menggagalkan seluruh halaman siswa: pakai tanggal selesainya
      var mulaiEv = toDate(ev.tgl_mulai) || toDate(ev.tgl_selesai), hari = diffDays(mulaiEv, today);
      p8.push(hari > 0 ? ev.nama + ' dimulai ' + hari + ' hari lagi (' + tglId(mulaiEv) + (ev.status === 'estimasi' ? ', estimasi' : '') + ')' : ev.nama + ' sedang berlangsung s.d. ' + tglId(ev.tgl_selesai));
    }
    if (ortu === 'berbeda') { stat8 = 'perhatian'; skor8 -= 40; p8.push('Pilihan berbeda dengan harapan orang tua'); a8.push(aksi('Diskusikan pilihan bersama orang tua dan wali kelas', '', 'tinggi')); }
    else if (ortu !== 'sesuai') { stat8 = 'perhatian'; skor8 -= 25; p8.push('Kesesuaian dengan orang tua belum dicatat'); a8.push(aksi('Bicarakan target ini dengan orang tua, lalu catat di Profil', '', 'sedang')); }
    var diluar = (geo === 'pekanbaru' && pt.kota !== 'Pekanbaru') || (geo === 'sumatra' && pt.pulau !== 'Sumatra');
    if (diluar) { stat8 = 'perhatian'; skor8 -= 25; p8.push('Kampus di luar wilayah yang disepakati (' + geo + ')'); }
    dims.jadwal = st(stat8, Math.max(0, skor8), p8.join('. ') + (p8.length ? '.' : 'Tidak ada jadwal terdekat.'), a8);
    // skor kesiapan
    var bw0 = S.bobot_kesiapan_obj, tot = 0, wsum = 0, gagal = false;
    Object.keys(dims).forEach(function (k) {
      var d = dims[k];
      if (d.status === 'gagal') gagal = true;
      if (d.status === 'na' || d.skor === null) return;
      var w = bw0[k] || 0; tot += w * d.skor; wsum += w;
    });
    var kesiapan = wsum ? tot / wsum : null;
    if (gagal && kesiapan !== null) kesiapan = Math.min(kesiapan, 40);
    Object.keys(dims).forEach(function (k) { dims[k].aksi.forEach(function (a) { a.dimensi = k; todo.push(a); }); });
    return { dimensi: dims, skor_kesiapan: kesiapan === null ? null : Math.round(kesiapan), todo: todo, ada_gagal: gagal };
  }

  // ------------------------------------------------------------ analisis
  /**
   * ctx: { S(raw settings), today, siswa, profil, psiko, kesiapan, rapor[], tos[], prestasi[], checklist[],
   *        beasiswaStatus[], targets[], cohortMaxPoin, master:{pt,prodi,ketatan,syaratKed,ambangSkd,kalender,dokumen,struktur,jalur,beasiswa} }
   */
  function analisis(input) {
    var S = settings(input.S || {});
    var today = toDate(input.today) || new Date();
    var ctx = {
      S: S, master: input.master, siswa: input.siswa || {}, profil: input.profil || {}, psiko: input.psiko || {},
      kesiapan: input.kesiapan || {}, checklist: input.checklist || [], beasiswaStatus: input.beasiswaStatus || [],
      prestasi: (input.prestasi || []).filter(function (p) { return p.status_verif === 'terverifikasi'; }),
      cohortMaxPoin: num(input.cohortMaxPoin) || 0
    };
    ctx.pilihanTeks = [ctx.profil.pilihan_utama_teks, ctx.profil.cadangan_1_teks, ctx.profil.cadangan_2_teks, ctx.profil.minat, ctx.profil.cita_cita].filter(Boolean).join(' , ');
    ctx.poinPrestasi = prestasiPoin(ctx.prestasi);
    ctx.tahfidzJuz = ctx.prestasi.reduce(function (m, p) { var mm = /(\d+)\s*juz/i.exec(p.peringkat + ' ' + p.nama_kegiatan); return /tahfi|qur/i.test(p.kategori + p.nama_kegiatan) && mm ? Math.max(m, +mm[1]) : m; }, 0);
    ctx.akademik = akademik(input.rapor, S);
    var tglUtbk = tanggalTes(input.master, 'SNBT', /pelaksanaan utbk|^utbk/i, S.tanggal_utbk, today);
    var tglSkd = tanggalTes(input.master, 'SSCASN', /^skd|pelaksanaan skd/i, S.tanggal_skd, today);
    ctx.tes = {
      UTBK: ringkasTes(input.tos, 'UTBK', input.master.struktur, S, today, tglUtbk),
      SKD: ringkasTes(input.tos, 'SKD', input.master.struktur, S, today, tglSkd),
      TKA: ringkasTes(input.tos, 'TKA', input.master.struktur, S, today, null)
    };
    var targets = (input.targets || []).filter(function (t) { return t.status === 'aktif' || t.status === 'draf'; });
    var ptTarget = [], jalurSet = {};
    var hasil = targets.map(function (t) {
      var prodi = input.master.prodi[t.prodi_id], pt = prodi ? input.master.pt[prodi.pt_id] : null;
      if (!prodi || !pt) return { target: t, error: 'Prodi tidak ditemukan di MASTER_PRODI' };
      ptTarget.push(pt);
      var pel = peluangTarget(ctx, prodi, pt);
      pel.jalur.forEach(function (x) { jalurSet[kodeDokumen(ctx, x.kode)] = 1; });
      return { target: t, prodi: prodi, pt: pt, pel: pel };
    });
    var cl = checklist(ctx, jalurSet, today);
    var out = hasil.map(function (h) {
      if (h.error) return { target_id: h.target.target_id, prioritas: h.target.prioritas, status: h.target.status, error: h.error };
      var ik = hitungIK(ctx, h.prodi, h.pt);
      var best = h.pel.terbaik;
      var kd = kuadran(ik.ik, best ? best.label : null, S);
      var pk = petaKebutuhan(ctx, h.target, h.prodi, h.pt, ik, h.pel, cl, today);
      var jRencana = h.pel.jalur.filter(function (x) { return x.kode === h.target.jalur_rencana; })[0] || null;
      var peringatan = [];
      if (pk.ada_gagal) peringatan.push('Syarat tidak terpenuhi');
      if (h.pel.jalur.some(function (x) { return x.label === 'Belum eligible (estimasi)'; })) peringatan.push('Belum eligible SNBP');
      if (!best) peringatan.push('Prediksi belum dapat dihitung');
      return {
        target_id: h.target.target_id, prioritas: h.target.prioritas, status: h.target.status, jalur_rencana: h.target.jalur_rencana,
        sumber: h.target.sumber, prodi: { prodi_id: h.prodi.prodi_id, nama: h.prodi.nama_prodi, jenjang: h.prodi.jenjang, rumpun: h.prodi.rumpun },
        pt: { pt_id: h.pt.pt_id, nama: h.pt.nama, singkatan: h.pt.singkatan, kategori: h.pt.kategori, kota: h.pt.kota, provinsi: h.pt.provinsi },
        model: h.pel.model, ik: ik, jalur: h.pel.jalur, terbaik: best ? { kode: best.kode, nama: best.nama, label: best.label, ip: best.ip, label_proyeksi: best.label_proyeksi || '' } : null,
        rencana: jRencana ? { kode: jRencana.kode, label: jRencana.label, ip: jRencana.ip } : null,
        estimasi: h.pel.estimasi, kuadran: kd, peluang: best ? peluangLabel(best.label, S) : null,
        kebutuhan: pk, peringatan: peringatan
      };
    });
    var gab = gabungan(out, S);
    var strategi = cekStrategi(out, ctx, today, cl);
    var bea = beasiswaCocok(ctx, ptTarget);
    var todo = [];
    out.forEach(function (o) { if (o.kebutuhan) o.kebutuhan.todo.forEach(function (a) { todo.push({ teks: a.teks, tenggat: a.tenggat, prioritas: a.prioritas, dimensi: a.dimensi, target: o.prodi.nama + ' – ' + o.pt.singkatan }); }); });
    var sudahAda = {};
    todo.forEach(function (t) { sudahAda[t.teks] = 1; });
    cl.filter(function (c) { return c.wajib && c.status !== 'selesai' && c.tenggat && !sudahAda[c.judul]; }).slice(0, 5).forEach(function (c) {
      todo.push({ teks: c.judul + ' (' + c.jalur + ')', tenggat: c.tenggat, prioritas: 'sedang', dimensi: 'dokumen', target: '' });
    });
    var seen = {};
    todo = todo.filter(function (t) { var k = t.teks; if (seen[k]) return false; seen[k] = 1; return true; })
      .sort(function (a, b) { var p = { tinggi: 0, sedang: 1, rendah: 2 }; return (p[a.prioritas] - p[b.prioritas]) || ((a.tenggat || '9') < (b.tenggat || '9') ? -1 : 1); });
    var hariIni = iso(today);
    var terdekat = todo.filter(function (t) { return t.tenggat && t.tenggat >= hariIni; })
      .sort(function (a, b) { return a.tenggat < b.tenggat ? -1 : a.tenggat > b.tenggat ? 1 : 0; })[0];
    var utama = out.filter(function (o) { return o.prioritas === 'utama' && !o.error; })[0];
    var kes = out.filter(function (o) { return o.kebutuhan && o.kebutuhan.skor_kesiapan !== null; });
    return {
      versi_skor: '1.0', dihitung_at: iso(today), akademik: ctx.akademik, tes: ctx.tes, poin_prestasi: ctx.poinPrestasi,
      targets: out, gabungan: gab, strategi: strategi, beasiswa: bea, checklist: cl, todo: todo.slice(0, 12),
      ringkasan: {
        rata_kumulatif: ctx.akademik ? ctx.akademik.rata_kumulatif : '', rank_angkatan: ctx.akademik ? ctx.akademik.rank_angkatan : '',
        n_angkatan: ctx.akademik ? ctx.akademik.n_angkatan : '', persentil: ctx.akademik ? ctx.akademik.persentil : '',
        eligible: ctx.akademik && ctx.akademik.eligible !== null ? (ctx.akademik.eligible ? 'ya' : 'tidak') : '',
        n_to: ctx.tes.UTBK.n, to_terakhir: ctx.tes.UTBK.terakhir || '', to_tertimbang: ctx.tes.UTBK.tertimbang || '',
        proyeksi_utbk: ctx.tes.UTBK.proyeksi ? ctx.tes.UTBK.proyeksi.nilai : '', jumlah_target: out.length,
        target_utama: utama ? utama.prodi.nama + ' – ' + utama.pt.singkatan : '',
        label_utama: utama ? (utama.terbaik ? utama.terbaik.label : (utama.jalur && utama.jalur[0] && utama.jalur[0].label) || '') : '',
        kuadran_utama: utama && utama.kuadran ? utama.kuadran.kode : '',
        kesiapan_rata: kes.length ? Math.round(kes.reduce(function (s, o) { return s + o.kebutuhan.skor_kesiapan; }, 0) / kes.length) : '',
        peluang_gabungan: gab.nilai === null ? '' : gab.nilai,
        peringatan: strategi.filter(function (x) { return x.tingkat !== 'info'; }).map(function (x) { return x.pesan; }).join('; '),
        tenggat_terdekat: terdekat ? terdekat.tenggat + '|' + String(terdekat.teks).slice(0, 120) : ''
      }
    };
  }

  function tanggalTes(master, jalur, pola, fallback, today) {
    var ev = (master.kalender || []).filter(function (e) { return String(e.jalur).toUpperCase() === jalur && pola.test(e.nama) && toDate(e.tgl_mulai) && toDate(e.tgl_mulai) >= today; })
      .sort(function (a, b) { return toDate(a.tgl_mulai) - toDate(b.tgl_mulai); })[0];
    return ev ? ev.tgl_mulai : fallback;
  }

  function prestasiPoin(prestasi) {
    var best = {};
    prestasi.forEach(function (p) {
      var key = String(p.nama_kegiatan || '').toLowerCase().trim() + '|' + p.tahun;
      var v = num(p.poin) || 0;
      if (!best[key] || v > best[key]) best[key] = v;
    });
    return Object.keys(best).reduce(function (s, k) { return s + best[k]; }, 0);
  }

  function gabungan(out, S) {
    var ps = out.filter(function (o) { return o.peluang !== null && o.peluang !== undefined; });
    if (!ps.length) return { nilai: null, n: 0, catatan: 'Belum ada target dengan label peluang valid' };
    // Rumus 1 − Π(1 − p) menganggap hasil antar-target saling lepas; kenyataannya berkaitan (skor yang sama dipakai),
    // jadi nilai dibatasi agar tidak memberi kesan pasti diterima.
    var q = ps.reduce(function (acc, o) { return acc * (1 - o.peluang); }, 1);
    var batas = S.peluang_gabungan_maks || 0.95, mentah = 1 - q;
    return { nilai: r2(Math.min(batas, mentah)), dibatasi: mentah > batas, n: ps.length,
      catatan: 'Peluang indikatif (berdasarkan label), bukan jaminan' + (mentah > batas ? '; dibatasi ' + Math.round(batas * 100) + '% karena hasil antar-target saling berkaitan' : '') };
  }

  function cekStrategi(out, ctx, today, cl) {
    var S = ctx.S, w = [];
    var by = {};
    out.forEach(function (o) { if (!o.error) by[o.prioritas] = o; });
    var kelas = (ctx.siswa || {}).kelas;
    var batas = toDate(S.batas_target);
    if (!out.length) {
      if (kelas === 'XII' && batas && today > batas) w.push({ tingkat: 'merah', pesan: 'Kelas XII belum menetapkan target (lewat batas ' + tglId(iso(batas)) + ')' });
      else w.push({ tingkat: kelas === 'XII' ? 'kuning' : 'info', pesan: 'Belum ada target kampus' });
      return w;
    }
    if (out.some(function (o) { return o.status === 'draf'; })) w.push({ tingkat: 'info', pesan: 'Ada target draf hasil impor data BK — konfirmasi atau ganti' });
    if (by.aman && (!by.aman.terbaik || by.aman.terbaik.label !== 'Aman')) w.push({ tingkat: 'kuning', pesan: 'Target Aman belum berlabel Aman pada jalur terbaiknya' });
    if (!by.aman) w.push({ tingkat: 'info', pesan: 'Slot target Aman belum diisi' });
    if (by.alternatif && by.alternatif.terbaik && URUT_LABEL[by.alternatif.terbaik.label] < 3) w.push({ tingkat: 'info', pesan: 'Pertimbangkan alternatif dengan peluang lebih baik' });
    if (by.utama && by.utama.terbaik && by.utama.terbaik.label === 'Sangat Menantang') w.push({ tingkat: 'info', pesan: 'Target Utama Sangat Menantang — boleh dipertahankan, disarankan konseling' });
    var tiga = ['utama', 'alternatif', 'aman'].map(function (k) { return by[k]; }).filter(Boolean);
    var selaras = tiga.filter(function (o) { return o.ik && o.ik.ik !== null && o.ik.ik >= S.ik_selaras; }).length;
    if (tiga.length >= 2 && selaras < 2 && tiga.some(function (o) { return o.ik && o.ik.ik !== null; })) w.push({ tingkat: 'info', pesan: 'Sebagian target kurang selaras dengan profilmu' });
    if (!out.some(function (o) { return o.terbaik && o.terbaik.label === 'Aman'; })) w.push({ tingkat: 'kuning', pesan: 'Belum ada target berlabel Aman' });
    if (!by.cadangan) w.push({ tingkat: 'info', pesan: 'Cadangan PTS belum diisi' });
    if (out.some(function (o) { return o.kebutuhan && o.kebutuhan.ada_gagal; })) w.push({ tingkat: 'merah', pesan: 'Ada target yang syaratnya tidak terpenuhi' });
    if (out.some(function (o) { return o.kuadran && o.kuadran.kode === 'D'; })) w.push({ tingkat: 'merah', pesan: 'Ada target di kuadran D (evaluasi ulang) — konseling dalam 14 hari' });
    if (ctx.akademik && ctx.akademik.turun) w.push({ tingkat: 'kuning', pesan: 'Rata rapor semester terakhir turun ' + ang(Math.abs(ctx.akademik.tren), 2) + ' poin' });
    if (ctx.tes.UTBK && ctx.tes.UTBK.turun2x) w.push({ tingkat: 'kuning', pesan: 'Skor TO UTBK turun 2 kali berturut-turut' });
    // biaya: UKT minimum target melebihi batas yang disepakati keluarga
    var batasUkt = num((ctx.profil || {}).batas_ukt);
    if (batasUkt !== null && batasUkt > 0) {
      var mahal = out.filter(function (o) {
        if (o.error || o.model === 'KEDINASAN' || o.model === 'TNI_POLRI') return false;
        var pr = (ctx.master.prodi || {})[o.prodi.prodi_id], u = pr ? num(pr.ukt_min) : null;
        return u !== null && u > batasUkt;
      });
      if (mahal.length) w.push({ tingkat: 'kuning', pesan: (mahal.length === out.length ? 'Semua' : mahal.length) + ' target ber-UKT minimum di atas batas biaya keluarga (' + rp(batasUkt) + ') — siapkan beasiswa atau pilihan lebih terjangkau' });
    }
    // dokumen wajib yang tenggatnya dekat (≤30 hari) atau sudah lewat tenggat sekolah
    var dekat = (cl || []).filter(function (c) { return c.wajib && c.status !== 'selesai' && toDate(c.tenggat); })
      .map(function (c) { return { c: c, hari: diffDays(toDate(c.tenggat), today) }; })
      .filter(function (x) { return x.hari <= 30; })
      .sort(function (a, b) { return a.hari - b.hari; });
    if (dekat.length) {
      var d0 = dekat[0];
      w.push({ tingkat: d0.hari <= 7 ? 'merah' : 'kuning', pesan: dekat.length + ' dokumen wajib belum siap; ' +
        (d0.hari < 0 ? 'lewat tenggat sekolah ' + tglId(d0.c.tenggat) : 'tenggat terdekat ' + tglId(d0.c.tenggat) + (d0.hari === 0 ? ' (hari ini)' : ' (' + d0.hari + ' hari lagi)')) + ' — ' + d0.c.judul });
    }
    // proyeksi UTBK hari-H di bawah estimasi skor target yang direncanakan lewat SNBT / Mandiri
    var pj = ctx.tes.UTBK && ctx.tes.UTBK.proyeksi;
    if (pj && pj.metode === 'regresi_tertimbang' && pj.nilai !== null) {
      var kurang = out.filter(function (o) {
        return !o.error && ['SNBT', 'MANDIRI'].indexOf(o.jalur_rencana) >= 0 && o.estimasi && num(o.estimasi.nilai) !== null && pj.nilai < num(o.estimasi.nilai);
      });
      if (kurang.length) {
        var k0 = kurang.slice().sort(function (a, b) { return (num(b.estimasi.nilai) - pj.nilai) - (num(a.estimasi.nilai) - pj.nilai); })[0];
        w.push({ tingkat: 'kuning', pesan: 'Proyeksi UTBK hari-H ' + ang(pj.nilai, 0) + ' di bawah estimasi ' + k0.prodi.nama + ' – ' + k0.pt.singkatan + ' (' + ang(k0.estimasi.nilai, 0) + ')' + (kurang.length > 1 ? ' dan ' + (kurang.length - 1) + ' target lain' : '') });
      }
    }
    return w;
  }

  // ------------------------------------------------------- rekomendasi
  /** Konteks perhitungan prodi di luar target siswa (rekomendasi sistem, rekomendasi guru BK), memakai hasil analisis siswa. */
  function ctxLanjutan(input, analisisHasil) {
    var S = settings(input.S || {});
    var ctx = {
      S: S, master: input.master, siswa: input.siswa || {}, profil: input.profil || {}, psiko: input.psiko || {},
      kesiapan: input.kesiapan || {}, prestasi: (input.prestasi || []).filter(function (p) { return p.status_verif === 'terverifikasi'; }),
      cohortMaxPoin: num(input.cohortMaxPoin) || 0, akademik: analisisHasil.akademik, tes: analisisHasil.tes
    };
    ctx.pilihanTeks = [ctx.profil.pilihan_utama_teks, ctx.profil.cadangan_1_teks, ctx.profil.cadangan_2_teks, ctx.profil.minat, ctx.profil.cita_cita].filter(Boolean).join(' , ');
    ctx.poinPrestasi = prestasiPoin(ctx.prestasi);
    return ctx;
  }
  /** Prediksi prodi tertentu (mis. rekomendasi guru BK) dengan perhitungan yang sama seperti target, tanpa menyimpan target. */
  function prediksiProdi(input, analisisHasil, ids) {
    var ctx = ctxLanjutan(input, analisisHasil), S = ctx.S;
    return (ids || []).map(function (id) {
      var p = input.master.prodi[id], pt = p ? input.master.pt[p.pt_id] : null;
      if (!p || !pt) return null;
      var ik = hitungIK(ctx, p, pt), pel = peluangTarget(ctx, p, pt), best = pel.terbaik;
      return {
        prodi_id: id, prodi: { nama: p.nama_prodi, jenjang: p.jenjang, rumpun: p.rumpun },
        pt: { pt_id: pt.pt_id, nama: pt.nama, singkatan: pt.singkatan, kategori: pt.kategori, kota: pt.kota },
        model: pel.model, ik: { ik: ik.ik, kategori: ik.kategori || '' },
        terbaik: best ? { kode: best.kode, nama: best.nama, label: best.label, ip: best.ip, label_proyeksi: best.label_proyeksi || '' } : null,
        label: best ? best.label : ((pel.jalur[0] || {}).label || ''),
        peluang: best ? peluangLabel(best.label, S) : null,
        kuadran: kuadran(ik.ik, best ? best.label : null, S),
        jalur: pel.jalur.map(function (j) { return { kode: j.kode, nama: j.nama, label: j.label, ip: j.ip }; })
      };
    });
  }
  function rekomendasi(input, analisisHasil, opsi) {
    opsi = opsi || {};
    var ctx = ctxLanjutan(input, analisisHasil), S = ctx.S;
    var aktif = {};
    (input.targets || []).forEach(function (t) { if (t.status === 'aktif' || t.status === 'draf') aktif[t.prodi_id] = 1; });
    var utama = (analisisHasil.targets || []).filter(function (o) { return o.prioritas === 'utama' && !o.error; })[0];
    var rumpunUtama = utama ? utama.prodi.rumpun : '';
    var pem = ctx.psiko.peminatan || '';
    var geo = ctx.profil.geografis || '';
    var byKat = {}, semua = [];
    Object.keys(input.master.prodi).forEach(function (id) {
      var p = input.master.prodi[id];
      if (aktif[id] || String(p.status || 'final') !== 'final') return;
      var pt = input.master.pt[p.pt_id];
      if (!pt || String(pt.status || 'final') !== 'final') return;
      if (geo === 'pekanbaru' && pt.kota !== 'Pekanbaru') return;
      if (geo === 'sumatra' && pt.pulau !== 'Sumatra') return;
      var relevan = (rumpunUtama && p.rumpun === rumpunUtama) || (pem && p.peminatan === pem) || (!rumpunUtama && !pem);
      if (!relevan && opsi.kategori !== 'semua') return;
      if (opsi.kategori && opsi.kategori !== 'semua' && pt.kategori !== opsi.kategori) return;
      var ik = hitungIK(ctx, p, pt);
      var pel = peluangTarget(ctx, p, pt);
      if (pel.model === 'KEDINASAN' || pel.model === 'TNI_POLRI') {
        var sy = (pel.jalur[0] || {}).syarat;
        if (sy && sy.gagal.length) return;
      }
      var ip = pel.terbaik ? pel.terbaik.ip : null;
      // kecocokan peluang: aman tapi terlalu jauh di atas kebutuhan prodi (rasio > 1,12) diberi nilai lebih rendah,
      // supaya rekomendasi tidak hanya berisi prodi yang "terlalu mudah"
      var ipm = pel.terbaik ? (pel.terbaik.ip_mentah !== undefined ? pel.terbaik.ip_mentah : pel.terbaik.ip) : null;
      var fit = ipm === null ? null : (ipm <= 112 ? Math.min(100, ipm) : Math.max(60, 100 - (ipm - 112) * 0.8));
      var skor = ik.ik !== null && fit !== null ? 0.5 * ik.ik + 0.5 * fit : fit !== null ? fit * 0.8 : ik.ik !== null ? ik.ik * 0.5 : 0;
      var item = { prodi_id: id, nama_prodi: p.nama_prodi, pt: pt.singkatan, pt_nama: pt.nama, kategori: pt.kategori, kota: pt.kota,
        ik: ik.ik, ik_kategori: ik.kategori || '', jalur_terbaik: pel.terbaik ? pel.terbaik.nama : '', label: pel.terbaik ? pel.terbaik.label : (pel.jalur[0] || {}).label,
        ip: ip, skor: r1(skor), _pg: num(p.pg_min) || 0 };
      semua.push(item);
      (byKat[pt.kategori] = byKat[pt.kategori] || []).push(item);
    });
    function top(arr, n) {
      arr.sort(function (a, b) { return (b.skor - a.skor) || (b._pg - a._pg); });
      var t = arr.slice(0, n);
      if (!t.some(function (x) { return x.label === 'Aman'; })) {
        var aman = arr.filter(function (x) { return x.label === 'Aman'; })[0];
        if (aman && t.length) t[t.length - 1] = aman;
      }
      return t;
    }
    var res = {};
    Object.keys(byKat).forEach(function (k) { res[k] = top(byKat[k], 5); });
    // "semua": campuran lintas kategori (bergiliran dari kategori dengan skor terbaik)
    var urut = Object.keys(res).sort(function (a, b) { return (res[b][0] ? res[b][0].skor : 0) - (res[a][0] ? res[a][0].skor : 0); });
    var valid = {}, cadangan = [];
    urut.forEach(function (k) { valid[k] = res[k].filter(function (x) { return LABEL_VALID.indexOf(x.label) >= 0; }); cadangan = cadangan.concat(res[k].filter(function (x) { return LABEL_VALID.indexOf(x.label) < 0; })); });
    var mix = [], i = 0;
    while (mix.length < 6 && urut.some(function (k) { return valid[k][i]; })) {
      urut.forEach(function (k) { if (valid[k][i] && mix.length < 6) mix.push(valid[k][i]); });
      i++;
    }
    for (i = 0; mix.length < 6 && i < cadangan.length; i++) mix.push(cadangan[i]);
    res.semua = mix;
    Object.keys(res).forEach(function (k) { res[k].forEach(function (x) { delete x._pg; }); });
    return res;
  }

  return {
    settings: settings, analisis: analisis, rekomendasi: rekomendasi, prediksiProdi: prediksiProdi, hitungIK: hitungIK, peluangTarget: peluangTarget,
    akademik: akademik, ringkasTes: ringkasTes, proyeksi: proyeksi, modelPT: modelPT, skorEstimasi: skorEstimasi,
    kuadran: kuadran, kategoriIK: kategoriIK, prestasiPoin: prestasiPoin, labelRasio: labelRasio, norm: norm, num: num,
    NAMA_JALUR: NAMA_JALUR, JALUR_MODEL: JALUR_MODEL,
    VERSI: '1.8.0'   // harus sama dengan CD_VERSION di Code.gs (diperiksa di Admin › Pemeriksaan)
  };
})();
