/*
 * Pecah PDF
 *
 * Bagian 1 (PecahPDF) berisi mesinnya: aturan nama file, membaca PDF, memecah PDF.
 * Bagian 2 mengatur tampilan di index.html.
 * tests.html memakai Bagian 1 yang sama, jadi yang diuji adalah kode yang dipakai aplikasi.
 */

/* ===================== BAGIAN 1: MESIN ===================== */

const PecahPDF = (() => {
  'use strict';

  const MB = 1024 * 1024;

  const PESAN = {
    terkunci: 'PDF ini terkunci. Buka kuncinya dulu (misalnya dengan fitur Unlock PDF), lalu coba lagi.',
    bukanPdf: 'File ini bukan PDF. Pilih file yang berakhiran .pdf.',
    kosong: 'File ini kosong (0 byte). Coba unduh ulang filenya, lalu pilih lagi.',
    rusak: 'PDF ini tidak bisa dibaca, kemungkinan filenya rusak atau belum selesai diunduh. Coba unduh ulang, lalu pilih lagi.',
    tidakTerbaca: 'File tidak bisa dibaca dari perangkat ini. Kalau file ada di Google Drive atau iCloud, unduh dulu ke perangkat, lalu pilih lagi.',
    memori: 'Memori perangkat tidak cukup untuk file ini. Tutup aplikasi atau tab lain lalu coba lagi, atau pakai laptop.',
  };

  /** Galat yang pesannya aman dan jelas untuk ditampilkan ke pengguna. */
  class GalatRamah extends Error {
    constructor(kode) {
      super(PESAN[kode]);
      this.kode = kode;
    }
  }

  /** Mengubah galat apa pun menjadi GalatRamah. */
  function jadikanRamah(e) {
    if (e instanceof GalatRamah) return e;
    const teks = `${e && e.name} ${e && e.message}`;
    console.error(e);
    if (/PasswordException|encrypted/i.test(teks)) return new GalatRamah('terkunci');
    if (/NotReadableError|NotFoundError/.test(teks)) return new GalatRamah('tidakTerbaca');
    if (/allocation|out of memory|Invalid (typed )?array( buffer)? length/i.test(teks)) return new GalatRamah('memori');
    return new GalatRamah('rusak');
  }

  /* ---------- Aturan nama file ---------- */

  function bersihkanJudul(judul) {
    const bersih = String(judul)
      .normalize('NFC')
      .replace(/\s+/g, ' ')
      .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '')
      .replace(/ {2,}/g, ' ')
      .trim();
    return Array.from(bersih).slice(0, 120).join('').trim() || 'dokumen';
  }

  function judulDariNamaFile(namaFile) {
    return namaFile.replace(/\.pdf$/i, '');
  }

  function buatRencana(totalHalaman, ukuran, judul) {
    const judulBersih = bersihkanJudul(judul);
    const digit = Math.max(3, String(totalHalaman).length);
    const nol = (n) => String(n).padStart(digit, '0');
    const rencana = [];
    for (let dari = 1; dari <= totalHalaman; dari += ukuran) {
      const sampai = Math.min(dari + ukuran - 1, totalHalaman);
      rencana.push({
        dari,
        sampai,
        jumlah: sampai - dari + 1,
        nama: `hlm ${nol(dari)}-${nol(sampai)} ${judulBersih}.pdf`,
      });
    }
    return rencana;
  }

  function namaZip(judul, ukuran) {
    return `${bersihkanJudul(judul)} (dipecah per ${ukuran} hlm).zip`;
  }

  /** Mengembalikan { ukuran } kalau sah, atau { galat } kalau tidak. */
  function periksaUkuran(teks) {
    const t = String(teks).trim();
    if (t === '') return { galat: 'Isi dulu jumlah halaman per potongan, misalnya 50.' };
    if (/^-\s*\d/.test(t)) return { galat: 'Angka tidak boleh negatif. Isi 1 atau lebih.' };
    if (/^\d*[.,]\d+$/.test(t)) return { galat: 'Pakai angka bulat tanpa koma atau titik, misalnya 50.' };
    if (!/^\d+$/.test(t)) return { galat: 'Isi dengan angka saja, misalnya 50.' };
    if (Number(t) === 0) return { galat: 'Angka tidak boleh 0. Isi 1 atau lebih.' };
    return { ukuran: Math.min(Number(t), Number.MAX_SAFE_INTEGER) };
  }

  function formatUkuran(byte) {
    const angka = (n) => n.toLocaleString('id-ID', { maximumFractionDigits: 1 });
    return byte >= 0.1 * MB ? `${angka(byte / MB)} MB` : `${angka(Math.max(byte / 1024, 0.1))} KB`;
  }

  /* ---------- Membaca PDF (pdf.js) ---------- */

  let pdfjsSiap;

  /**
   * Saat index.html dibuka dengan klik dua kali (alamat file://), browser melarang
   * "worker" (pekerja latar belakang). Kodenya dimuat langsung sebagai gantinya.
   */
  function siapkanPdfjs() {
    if (!pdfjsSiap) {
      const alamat = 'vendor/pdf.worker.min.js';
      pdfjsLib.GlobalWorkerOptions.workerSrc = alamat;
      pdfjsSiap = location.protocol !== 'file:' ? Promise.resolve() : new Promise((selesai, gagal) => {
        const skrip = document.createElement('script');
        skrip.src = alamat;
        skrip.onload = () => selesai();
        skrip.onerror = () => gagal(new Error('Folder vendor tidak ditemukan'));
        document.head.appendChild(skrip);
      });
    }
    return pdfjsSiap;
  }

  /** Membuka PDF dengan pdf.js. Hanya bagian file yang diperlukan yang dibaca, jadi hemat memori. */
  async function pakaiPdfjs(file, kerjakan) {
    await siapkanPdfjs();
    const sumber = new pdfjsLib.PDFDataRangeTransport(file.size, null);
    let tugas;
    try {
      return await new Promise((selesai, gagal) => {
        sumber.requestDataRange = (awal, akhir) => {
          file.slice(awal, akhir).arrayBuffer()
            .then((data) => sumber.onDataRange(awal, new Uint8Array(data)))
            .catch(gagal);
        };
        tugas = pdfjsLib.getDocument({
          range: sumber,
          rangeChunkSize: 256 * 1024,
          disableAutoFetch: true,
          disableStream: true,
          isEvalSupported: false, // keamanan: PDF tidak boleh menjalankan kode
          verbosity: 0,
        });
        tugas.promise.then(kerjakan).then(selesai, gagal);
      });
    } finally {
      if (tugas) tugas.destroy().catch(() => {});
    }
  }

  /** Teks satu halaman (nomor mulai dari 1). */
  async function teksHalaman(pdf, nomor) {
    const halaman = await pdf.getPage(nomor);
    const isi = await halaman.getTextContent();
    halaman.cleanup();
    return isi.items.map((i) => i.str || '').join(' ').trim();
  }

  /** Hasil scan = hampir tidak ada teks, tetapi ukuran per halamannya besar karena berisi gambar. */
  async function sepertiHasilScan(pdf, ukuranFile) {
    if (ukuranFile / pdf.numPages < 3 * 1024) return false;
    const banyakSampel = Math.min(10, pdf.numPages);
    let huruf = 0;
    for (let i = 0; i < banyakSampel; i++) {
      const nomor = Math.floor(((i + 0.5) * pdf.numPages) / banyakSampel) + 1;
      try {
        huruf += (await teksHalaman(pdf, nomor)).length;
      } catch (e) {
        console.warn('Halaman sampel dilewati', nomor, e);
      }
    }
    return huruf / banyakSampel < 20;
  }

  /** Memeriksa file. Hasil: { totalHalaman, hasilScan }. Melempar GalatRamah kalau tidak bisa dipakai. */
  async function periksaFile(file) {
    try {
      if (file.size === 0) throw new GalatRamah('kosong');
      const awal = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
      if (!String.fromCharCode(...awal).includes('%PDF-')) throw new GalatRamah('bukanPdf');
      return await pakaiPdfjs(file, async (pdf) => {
        // Bukan null berarti terenkripsi, termasuk PDF yang bisa dibuka tetapi dibatasi izinnya.
        if ((await pdf.getPermissions()) !== null) throw new GalatRamah('terkunci');
        if (!pdf.numPages) throw new GalatRamah('rusak');
        return { totalHalaman: pdf.numPages, hasilScan: await sepertiHasilScan(pdf, file.size) };
      });
    } catch (e) {
      throw jadikanRamah(e);
    }
  }

  /* ---------- Memecah PDF (pdf-lib) ---------- */

  /**
   * Memutus hubungan antarhalaman di salinan yang ada di memori (file asli tidak berubah).
   * Tanpa ini, satu tautan daftar isi saja membuat pdf-lib ikut menyalin seluruh buku ke
   * dalam potongan, sehingga setiap potongan sebesar file aslinya.
   */
  function putuskanHubunganHalaman(dokumen) {
    const { PDFName, PDFDict, PDFArray } = PDFLib;
    const N = (s) => PDFName.of(s);
    const daftar = dokumen.getPages();

    for (const { node } of daftar) {
      // Sifat yang diwarisi dari induk disalin dulu ke halamannya sendiri.
      for (const nama of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) {
        const nilai = node.getInheritableAttribute(N(nama));
        if (nilai && !node.get(N(nama))) node.set(N(nama), nilai);
      }
      node.delete(N('B'));

      const anotasi = node.lookup(N('Annots'));
      if (!(anotasi instanceof PDFArray)) continue;
      for (let i = 0; i < anotasi.size(); i++) {
        const satu = anotasi.lookup(i);
        if (!(satu instanceof PDFDict)) continue;
        satu.delete(N('P'));
        satu.delete(N('Dest'));
        const aksi = satu.lookup(N('A'));
        if (aksi instanceof PDFDict && aksi.lookup(N('S')) === N('GoTo')) satu.delete(N('A'));
      }
    }
    for (const { node, ref } of daftar) {
      node.delete(N('Parent'));
      dokumen.context.delete(ref);
    }
  }

  /** Memberi browser kesempatan menggambar layar, supaya progres terlihat dan tidak macet. */
  const beriJeda = () => new Promise((lanjut) => setTimeout(lanjut, 30));

  /**
   * Memecah file sesuai rencana, satu per satu.
   * saatProgres(nomor, total) dipanggil sebelum tiap potongan dibuat.
   * masihJalan() dicek berkala; kalau false, proses berhenti dan hasilnya null.
   */
  async function pecah(file, rencana, saatProgres = () => {}, masihJalan = () => true) {
    try {
      let sumber = await PDFLib.PDFDocument.load(await file.arrayBuffer(), {
        updateMetadata: false,
        parseSpeed: PDFLib.ParseSpeeds.Fast,
      });
      if (sumber.getPageCount() !== rencana[rencana.length - 1].sampai) throw new GalatRamah('rusak');
      putuskanHubunganHalaman(sumber);

      const hasil = [];
      for (let i = 0; i < rencana.length; i++) {
        saatProgres(i + 1, rencana.length);
        await beriJeda();
        if (!masihJalan()) return null;

        const { dari, jumlah, nama } = rencana[i];
        const potongan = await PDFLib.PDFDocument.create();
        const nomorHalaman = Array.from({ length: jumlah }, (_, k) => dari - 1 + k);
        for (const halaman of await potongan.copyPages(sumber, nomorHalaman)) potongan.addPage(halaman);
        potongan.setTitle(nama.replace(/\.pdf$/, ''));
        const isi = await potongan.save({ objectsPerTick: 500 });
        hasil.push({ ...rencana[i], blob: new Blob([isi], { type: 'application/pdf' }) });
      }
      return masihJalan() ? hasil : null;
    } catch (e) {
      throw jadikanRamah(e);
    }
  }

  async function buatZip(hasil, saatProgres = () => {}) {
    try {
      const zip = new JSZip();
      for (const h of hasil) zip.file(h.nama, h.blob);
      // STORE = tanpa kompresi. Isi PDF sudah terkompresi, jadi ini lebih cepat dan hemat memori.
      return await zip.generateAsync({ type: 'blob', compression: 'STORE' }, (m) => saatProgres(m.percent));
    } catch (e) {
      console.error(e);
      throw new GalatRamah('memori');
    }
  }

  return {
    MB, PESAN, GalatRamah, bersihkanJudul, judulDariNamaFile, buatRencana, namaZip, periksaUkuran,
    formatUkuran, pakaiPdfjs, teksHalaman, periksaFile, pecah, buatZip,
  };
})();

/* ===================== BAGIAN 2: TAMPILAN ===================== */

if (document.getElementById('aplikasi')) (() => {
  'use strict';

  const P = PecahPDF;
  const el = (id) => document.getElementById(id);
  const LAYAR = ['layar-pilih', 'layar-baca', 'layar-atur', 'layar-proses', 'layar-hasil'];

  let sesi = 0; // bertambah setiap ganti file; pekerjaan dari sesi lama diabaikan
  let layarAktif = 'layar-pilih';
  let buku = null; // { file, totalHalaman }
  let rencana = null;
  let alamatBlob = [];

  function tampilkan(layar) {
    layarAktif = layar;
    for (const id of LAYAR) el(id).hidden = id !== layar;
    el('info-file').hidden = !buku;
    el('tombol-ulang').hidden = layar === 'layar-pilih';
  }

  function tampilkanGalat(pesan) {
    el('galat').hidden = !pesan;
    el('galat').querySelector('p').textContent = pesan || '';
  }

  function ikon(nama) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ikon');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#ikon-${nama}`);
    svg.append(use);
    return svg;
  }

  function buat(tag, kelas, ...isi) {
    const e = document.createElement(tag);
    if (kelas) e.className = kelas;
    e.append(...isi);
    return e;
  }

  function alamatUntuk(blob) {
    const alamat = URL.createObjectURL(blob);
    alamatBlob.push(alamat);
    return alamat;
  }

  function mulaiLagi(pesan) {
    sesi++;
    buku = rencana = null;
    alamatBlob.forEach((a) => URL.revokeObjectURL(a));
    alamatBlob = [];
    el('daftar-hasil').replaceChildren();
    el('peringatan').replaceChildren();
    el('input-file').value = '';
    tampilkanGalat(pesan);
    tampilkan('layar-pilih');
  }

  /* ---------- Memilih file ---------- */

  async function pilihFile(file) {
    mulaiLagi();
    const sesiIni = sesi;
    tampilkan('layar-baca');
    let info;
    try {
      info = await P.periksaFile(file);
    } catch (e) {
      if (sesiIni === sesi) mulaiLagi(e.message);
      return;
    }
    if (sesiIni !== sesi) return;

    buku = { file, totalHalaman: info.totalHalaman };
    el('nama-file').textContent = file.name;
    el('rincian-file').textContent = `${info.totalHalaman.toLocaleString('id-ID')} halaman, ${P.formatUkuran(file.size)}`;

    const peringatan = [];
    if (info.hasilScan) {
      peringatan.push('PDF ini sepertinya hasil scan: isinya berupa gambar, bukan teks. Disarankan memakai potongan 50 halaman supaya ukuran tiap file tidak terlalu besar.');
    }
    if (file.size > 150 * P.MB || info.totalHalaman > 800) {
      peringatan.push('File ini sangat besar. Di HP prosesnya bisa lambat. Kalau bisa, pakai laptop.');
    }
    el('peringatan').replaceChildren(...peringatan.map((teks) => buat('div', 'pesan pesan-awas', ikon('awas'), buat('p', '', teks))));

    el('input-judul').value = P.judulDariNamaFile(file.name);
    el('input-ukuran').value = '50';
    perbaruiPratinjau();
    tampilkan('layar-atur');
  }

  el('input-file').addEventListener('change', (e) => {
    if (e.target.files[0]) pilihFile(e.target.files[0]);
  });

  // Tarik dan lepas berlaku di seluruh halaman, supaya PDF yang meleset tidak malah dibuka browser.
  const membawaFile = (e) => e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
  addEventListener('dragover', (e) => {
    if (!membawaFile(e)) return;
    e.preventDefault();
    if (layarAktif === 'layar-pilih') document.body.classList.add('sedang-tarik');
    else e.dataTransfer.dropEffect = 'none';
  });
  addEventListener('dragleave', (e) => {
    if (!e.relatedTarget) document.body.classList.remove('sedang-tarik');
  });
  addEventListener('drop', (e) => {
    if (!membawaFile(e)) return;
    e.preventDefault();
    document.body.classList.remove('sedang-tarik');
    if (layarAktif !== 'layar-pilih') return;
    if (e.dataTransfer.files.length !== 1) tampilkanGalat('Pilih satu file PDF saja.');
    else pilihFile(e.dataTransfer.files[0]);
  });

  /* ---------- Pengaturan dan pratinjau ---------- */

  function perbaruiPratinjau() {
    const teksUkuran = el('input-ukuran').value;
    const { ukuran, galat } = P.periksaUkuran(teksUkuran);

    document.querySelectorAll('.pilihan').forEach((t) => t.setAttribute('aria-pressed', String(Number(t.dataset.ukuran) === ukuran)));
    el('galat-ukuran').hidden = !galat;
    el('galat-ukuran').textContent = galat || '';
    el('input-ukuran').setAttribute('aria-invalid', String(Boolean(galat)));
    el('tombol-proses').disabled = Boolean(galat);

    const total = buku.totalHalaman;
    rencana = galat ? null : P.buatRencana(total, ukuran, el('input-judul').value);
    const tunggal = Boolean(rencana) && rencana.length === 1;

    el('ringkasan').textContent = rencana ? `${rencana.length} file akan dibuat.` : 'Perbaiki dulu angka halaman per potongan.';
    el('info-tunggal').hidden = !tunggal;
    el('info-tunggal').querySelector('p').textContent = tunggal
      ? `File ini tidak perlu dipecah, karena ${total} halaman sudah muat dalam satu potongan. Kalau tetap diproses, hasilnya satu file.` : '';
    el('tabel').tBodies[0].replaceChildren(...(rencana || []).map((r, i) => buat('tr', '',
      buat('td', '', String(i + 1)),
      buat('td', '', `${r.dari}–${r.sampai}`),
      buat('td', '', `${r.jumlah} hlm`),
      buat('td', '', r.nama))));
    document.querySelector('.gulir').hidden = !rencana;
  }

  el('input-ukuran').addEventListener('input', perbaruiPratinjau);
  el('input-judul').addEventListener('input', perbaruiPratinjau);
  document.querySelectorAll('.pilihan').forEach((t) => t.addEventListener('click', () => {
    el('input-ukuran').value = t.dataset.ukuran;
    perbaruiPratinjau();
  }));

  /* ---------- Memproses ---------- */

  el('layar-atur').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!rencana || layarAktif !== 'layar-atur') return;
    const sesiIni = sesi;
    const judulZip = P.namaZip(el('input-judul').value, P.periksaUkuran(el('input-ukuran').value).ukuran);

    tampilkanGalat('');
    el('teks-progres').textContent = 'Menyiapkan file…';
    el('batang-progres').value = 0;
    tampilkan('layar-proses');
    scrollTo(0, 0);
    try {
      const hasil = await P.pecah(buku.file, rencana, (nomor, total) => {
        if (sesiIni !== sesi) return;
        el('teks-progres').textContent = `Membuat potongan ${nomor} dari ${total}`;
        el('batang-progres').value = (nomor - 1) / total;
      }, () => sesiIni === sesi);
      if (hasil) tampilkanHasil(hasil, judulZip);
    } catch (galat) {
      if (sesiIni !== sesi) return;
      tampilkanGalat(galat.message);
      tampilkan('layar-atur');
    }
  });

  /* ---------- Hasil ---------- */

  const pakaiLayarSentuh = matchMedia('(pointer: coarse)').matches;

  // iPhone/iPad tidak andal menerima banyak unduhan berturut-turut, jadi tombolnya tidak ditampilkan di sana.
  const perangkatApple = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  function unduhLewat(alamat, nama) {
    const a = document.createElement('a');
    a.href = alamat;
    a.download = nama;
    document.body.append(a);
    a.click();
    a.remove();
  }

  /** Mengunduh semua potongan sebagai PDF terpisah, bergiliran supaya tidak ada yang dilewati browser. */
  function siapkanTombolPdf(hasil) {
    const sesiIni = sesi;
    const tombol = el('tombol-pdf');
    const label = tombol.querySelector('span');
    const tautan = Array.from(document.querySelectorAll('#daftar-hasil a[download]'));
    tombol.hidden = perangkatApple || hasil.length < 2;
    tombol.disabled = false;
    label.textContent = 'Unduh semua (PDF)';
    el('info-pdf').hidden = true;
    tombol.onclick = async () => {
      tombol.disabled = true;
      el('info-pdf').hidden = false;
      el('info-pdf').textContent = 'Kalau browser meminta izin mengunduh beberapa file, pilih Izinkan.';
      for (let i = 0; i < tautan.length; i++) {
        label.textContent = `Mengunduh ${i + 1} dari ${tautan.length}`;
        unduhLewat(tautan[i].href, tautan[i].download);
        await new Promise((lanjut) => setTimeout(lanjut, 700));
        if (sesiIni !== sesi) return;
      }
      tombol.disabled = false;
      label.textContent = 'Unduh semua (PDF)';
      el('info-pdf').textContent = `${tautan.length} PDF dikirim ke folder unduhan. Kalau ada yang kurang, izinkan unduhan beberapa file di browser, lalu tekan tombolnya lagi.`;
    };
  }

  function bisaDibagikan(file) {
    return pakaiLayarSentuh && Boolean(navigator.share && navigator.canShare) && navigator.canShare({ files: [file] });
  }

  function pesanHasil(teks) {
    el('pesan-hasil').hidden = !teks;
    el('pesan-hasil').textContent = teks || '';
  }

  function barisHasil(h) {
    const unduh = buat('a', 'tombol tombol-garis', ikon('unduh'), 'Unduh');
    unduh.href = alamatUntuk(h.blob);
    unduh.download = h.nama;
    unduh.setAttribute('aria-label', `Unduh ${h.nama}`);
    const aksi = buat('div', 'aksi', unduh);

    const file = new File([h.blob], h.nama, { type: 'application/pdf' });
    if (bisaDibagikan(file)) {
      const bagikan = buat('button', 'tombol tombol-garis', ikon('bagikan'), 'Bagikan');
      bagikan.type = 'button';
      bagikan.setAttribute('aria-label', `Bagikan ${h.nama}`);
      bagikan.addEventListener('click', async () => {
        pesanHasil('');
        try {
          await navigator.share({ files: [file] });
        } catch (e) {
          if (e.name !== 'AbortError') pesanHasil('File ini tidak bisa dibagikan langsung, mungkin karena terlalu besar. Pakai tombol Unduh.');
        }
      });
      aksi.append(bagikan);
    }
    return buat('li', '',
      buat('div', 'teks',
        buat('p', 'nama-file', h.nama),
        buat('p', 'redup kecil', `${h.jumlah} halaman, ${P.formatUkuran(h.blob.size)}`)),
      aksi);
  }

  function tampilkanHasil(hasil, judulZip) {
    const sesiIni = sesi;
    const totalByte = hasil.reduce((n, h) => n + h.blob.size, 0);
    el('judul-hasil').querySelector('span').textContent = `Selesai: ${hasil.length} file siap diunduh`;
    el('rincian-hasil').textContent = `Total ${P.formatUkuran(totalByte)}`;
    el('daftar-hasil').replaceChildren(...hasil.map(barisHasil));
    pesanHasil('');
    siapkanTombolPdf(hasil);

    const tombol = el('tombol-zip');
    const label = tombol.querySelector('span');
    let alamatZip = null;
    tombol.disabled = false;
    label.textContent = 'Unduh semua (ZIP)';
    tombol.onclick = async () => {
      pesanHasil('');
      if (!alamatZip) {
        tombol.disabled = true;
        try {
          const zip = await P.buatZip(hasil, (persen) => {
            if (sesiIni === sesi) label.textContent = `Menyiapkan ZIP ${Math.round(persen)}%`;
          });
          if (sesiIni !== sesi) return;
          alamatZip = alamatUntuk(zip);
        } catch (e) {
          if (sesiIni === sesi) pesanHasil('ZIP gagal dibuat karena memori perangkat tidak cukup. Unduh filenya satu per satu lewat tombol di bawah.');
          return;
        } finally {
          if (sesiIni === sesi) {
            tombol.disabled = false;
            label.textContent = 'Unduh semua (ZIP)';
          }
        }
      }
      unduhLewat(alamatZip, judulZip);
    };

    tampilkan('layar-hasil');
    scrollTo(0, 0);
    el('judul-hasil').focus({ preventScroll: true });
  }

  el('tombol-ulang').addEventListener('click', () => mulaiLagi());
})();
