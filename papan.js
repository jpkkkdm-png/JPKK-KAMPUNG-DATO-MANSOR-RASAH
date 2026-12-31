/* Paparan papan pemuka: kad, ringkasan kewangan, carta SVG, aktiviti dan makluman.
   Semua angka datang daripada pelayan; tiada data rekaan. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var kurangGerak = window.matchMedia('(prefers-reduced-motion: reduce)');

  function el(tag, sifat, anak) {
    var e = document.createElement(tag);
    Object.keys(sifat || {}).forEach(function (k) { if (k === 'teks') e.textContent = sifat[k]; else e.setAttribute(k, sifat[k]); });
    (anak || []).forEach(function (a) { if (a) e.appendChild(a); });
    return e;
  }
  function svg(tag, sifat, anak) {
    var e = document.createElementNS(NS, tag);
    Object.keys(sifat || {}).forEach(function (k) { if (k === 'teks') e.textContent = sifat[k]; else e.setAttribute(k, sifat[k]); });
    (anak || []).forEach(function (a) { e.appendChild(a); });
    return e;
  }
  function tombol(teks, klik, kelas) {
    var b = el('button', { type: 'button', teks: teks, class: kelas || '' });
    b.onclick = klik;
    return b;
  }

  var IKON = {
    dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    isiRumah: 'M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6',
    keluarga: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M17 11a3 3 0 100-6M18 14a6 6 0 014 6',
    penduduk: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
    kesihatan: 'M12 21S3 15 3 8.5A4.5 4.5 0 0112 6a4.5 4.5 0 019 2.500C21 15 12 21 12 21z',
    bantuan: 'M3 17l5-3h5a2 2 0 010 4h-3M13 16l6-3a2 2 0 012 3l-7 5-6-1-5 3M15 9a3 3 0 100-6 3 3 0 000 6z',
    kewangan: 'M3 7h16a2 2 0 012 2v10H5a2 2 0 01-2-2zM3 7l13-4v4M17 14h1',
    pengguna: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M19 8v6M16 11h6',
    akaun: 'M8 19a4 4 0 110-8 4 4 0 010 8zM11 12l9-9M16 7l3 3',
    keluar: 'M9 4H4v16h5M15 8l4 4-4 4M19 12H9',
    loceng: 'M6 16V10a6 6 0 0112 0v6l2 2H4zM10 21h4',
    lelaki: 'M10 20a6 6 0 100-12 6 6 0 000 12zM14.5 9.5L20 4M15 4h5v5',
    perempuan: 'M12 15a6 6 0 100-12 6 6 0 000 12zM12 15v7M8.5 19h7',
    kanak: 'M12 9a3 3 0 100-6 3 3 0 000 6zM8 21v-4l-2-2 3-3h6l3 3-2 2v4M12 17v4',
    remaja: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6',
    wargaEmas: 'M10 6a2 2 0 100-4 2 2 0 000 4zM11 8c-3 0-4 2-4 5v2M8 22l2-7 3 3v4M11 10l3 3h2M18 22V13a2 2 0 00-4 0',
    oku: 'M10 5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM10 7v7h6l3 6h2M10 10h5M8 11a6 6 0 106 9',
    terlantar: 'M3 6v14M3 16h18v4M21 16v-3a3 3 0 00-3-3h-7v6M7 12.500a2 2 0 100-4 2 2 0 000 4z',
    b40: 'M12 8c4 0 8-1.300 8-3s-4-3-8-3-8 1.300-8 3 4 3 8 3zM4 5v7c0 1.700 4 3 8 3s8-1.300 8-3V5M4 12v7c0 1.700 4 3 8 3s8-1.300 8-3v-7',
    sandaran: 'M4 7c0-2 4-3 8-3s8 1 8 3-4 3-8 3-8-1-8-3zM4 7v10c0 2 4 3 8 3s8-1 8-3V7M12 12v5M9.500 14.500L12 17l2.500-2.500',
    jawatan: 'M12 10a3 3 0 100-6 3 3 0 000 6zM7 20a5 5 0 0110 0M5 12a2 2 0 100-4 2 2 0 000 4zM2 18a3.500 3.500 0 015-3M19 12a2 2 0 100-4 2 2 0 000 4zM22 18a3.500 3.500 0 00-5-3',
    tambah: 'M12 5v14M5 12h14',
    ubah: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
    batal: 'M12 21a9 9 0 100-18 9 9 0 000 18zM6 6l12 12',
    jam: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l4 2',
    awas: 'M12 3L2 20h20zM12 10v4M12 17v.5',
    info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 7.500v.5',
    tarikh: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
    semak: 'M4 12l5 5L20 6'
  };
  function ikon(nama) {
    return svg('svg', { viewBox: '0 0 24 24', width: '19', height: '19', class: 'ik', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      [svg('path', { d: IKON[nama] || IKON.dashboard })]);
  }

  var WARNA_KAD = { perempuan: 'merah', lelaki: 'biru', oku: 'biru', terlantar: 'biru' };

  function kad(k, pilihan) {
    var nombor = el('b', { teks: k.nilai === null ? '—' : String(k.nilai) });
    if (typeof k.nilai === 'number') nombor.dataset.kira = k.nilai;
    var b = el('button', { type: 'button', class: 'kad ' + (WARNA_KAD[k.kunci] || '') }, [
      el('span', { class: 'ikon' }, [ikon(k.kunci)]), el('span', { teks: k.label }), nombor,
      el('small', { teks: k.baharu ? '↗ ' + k.baharu + ' baharu bulan ini' : '' })]);
    b.disabled = !k.boleh;
    b.onclick = function () { pilihan.senarai(k); };
    return b;
  }

  function cartaBatang(data, tajuk) {
    var maks = Math.max.apply(null, [1].concat(data.map(function (d) { return d.nilai; })));
    var L = 320, T = 170, lajur = L / Math.max(data.length, 1);
    var anak = [svg('line', { x1: 0, y1: 140, x2: L, y2: 140, stroke: '#e2e5ed' })];
    data.forEach(function (d, i) {
      var h = d.nilai / maks * 112, x = i * lajur + lajur * 0.22, w = lajur * 0.56;
      var batang = svg('rect', { x: x, y: 140 - h, width: w, height: h, rx: 4, fill: 'url(#hijau)', class: 'batang' }, [svg('title', { teks: d.label + ': ' + d.nilai })]);
      anak.push(batang,
        svg('text', { x: x + w / 2, y: 134 - h, 'text-anchor': 'middle', class: 'nilai', teks: d.nilai }),
        svg('text', { x: x + w / 2, y: 156, 'text-anchor': 'middle', teks: d.label.length > 10 ? d.label.slice(0, 9) + '…' : d.label }));
    });
    anak.unshift(svg('defs', {}, [svg('linearGradient', { id: 'hijau', x1: 0, y1: 0, x2: 0, y2: 1 }, [
      svg('stop', { offset: '0', 'stop-color': '#3d66c7' }), svg('stop', { offset: '1', 'stop-color': '#0f1d78' })])]));
    return el('div', { class: 'panel' }, [el('h3', { teks: tajuk }), data.length
      ? svg('svg', { viewBox: '0 0 ' + L + ' ' + T, class: 'carta', role: 'img', 'aria-label': tajuk }, anak)
      : el('p', { class: 'nota', teks: 'Belum ada rekod.' })]);
  }

  function cartaDonat(j) {
    var jumlah = j.lelaki + j.perempuan, bahagian = jumlah ? j.lelaki / jumlah * 100 : 0;
    var bulat = function (warna, panjang, mula) {
      return svg('circle', { cx: 21, cy: 21, r: 15.915, fill: 'none', stroke: warna, 'stroke-width': 6, 'stroke-dasharray': panjang + ' ' + (100 - panjang), 'stroke-dashoffset': 25 - mula });
    };
    var cincin = [bulat('#e8ebf0', 100, 0)];
    if (jumlah) cincin.push(bulat('#1d4f91', bahagian, 0), bulat('#e0607e', 100 - bahagian, bahagian));
    cincin.push(svg('text', { x: 21, y: 23.500, 'text-anchor': 'middle', class: 'nilai', 'font-size': '7', teks: jumlah }));
    return el('div', { class: 'panel' }, [el('h3', { teks: 'Jantina penduduk' }), el('div', { class: 'donat' }, [
      svg('svg', { viewBox: '0 0 42 42', class: 'carta', role: 'img', 'aria-label': 'Nisbah jantina' }, cincin),
      el('div', {}, [el('p', { class: 'titik', teks: 'Lelaki: ' + j.lelaki }), el('p', { class: 'titik merah', teks: 'Perempuan: ' + j.perempuan })])])]);
  }

  function cartaTunai(bulanan) {
    var maks = Math.max.apply(null, [1].concat(bulanan.map(function (b) { return Math.max(b.masuk, b.keluar); })));
    var anak = [svg('line', { x1: 0, y1: 140, x2: 320, y2: 140, stroke: '#e2e5ed' })];
    bulanan.forEach(function (b, i) {
      var x = i * 53.3 + 9;
      [[b.masuk, '#2e3d9f', 0, 'Masuk'], [b.keluar, '#e0607e', 18, 'Keluar']].forEach(function (s) {
        var h = s[0] / maks * 120;
        anak.push(svg('rect', { x: x + s[2], y: 140 - h, width: 16, height: h, rx: 3, fill: s[1], class: 'batang' }, [svg('title', { teks: s[3] + ' ' + b.label + ': RM ' + s[0] })]));
      });
      anak.push(svg('text', { x: x + 17, y: 156, 'text-anchor': 'middle', teks: b.label.slice(0, 3) }));
    });
    return el('div', { class: 'panel' }, [el('h3', { teks: 'Aliran tunai 6 bulan' }), bulanan.length
      ? svg('svg', { viewBox: '0 0 320 170', class: 'carta', role: 'img', 'aria-label': 'Aliran tunai' }, anak)
      : el('p', { class: 'nota', teks: 'Belum ada transaksi.' }),
      el('div', { class: 'pantas nota' }, [el('span', { class: 'titik hijau', teks: 'Masuk' }), el('span', { class: 'titik merah', teks: 'Keluar' })])]);
  }

  var TINDAKAN = { INSERT: ['tambah', 'Rekod ditambah'], UPDATE: ['ubah', 'Rekod dikemas kini'], BATAL: ['batal', 'Transaksi dibatalkan'], PADAM: ['batal', 'Rekod dipadam'], SANDARAN: ['semak', 'Sandaran dibuat'], DAFTAR: ['pengguna', 'Pendaftaran AJK'], 'URUS PENGGUNA': ['penduduk', 'Akaun diurus'], 'URUS JAWATAN': ['jawatan', 'Jawatan diurus'], 'BORANG PENDUA': ['awas', 'Borang berganda, perlu disemak'], 'BORANG DITOLAK': ['awas', 'Jawapan borang tidak disimpan'] };

  function tajukPanel(nama, teks) { return el('h3', { class: 'tajuk' }, [ikon(nama), el('span', { teks: teks })]); }

  function senaraiAktiviti(senarai) {
    return el('div', { class: 'panel' }, [tajukPanel('jam', 'Aktiviti terkini'), senarai.length
      ? el('ul', { class: 'senarai' }, senarai.map(function (a) {
        var t = TINDAKAN[a.tindakan] || ['info', a.tindakan];
        return el('li', {}, [el('span', {}, [ikon(t[0])]), el('div', {}, [el('strong', { teks: t[1] }),
          el('small', { teks: a.butiran }), el('small', { teks: a.pengguna + ' · ' + a.masa.slice(0, 16) })])]);
      }))
      : el('p', { class: 'nota', teks: 'Belum ada aktiviti.' })]);
  }

  var TAHAP = { penting: ['loceng', 'penting'], amaran: ['awas', 'amaran-baris'], info: ['info', ''] };
  function senaraiMakluman(senarai, pergi) {
    if (!senarai.length) return el('p', { class: 'nota', teks: 'Tiada perkara yang perlu tindakan.' });
    return el('ul', { class: 'senarai' }, senarai.map(function (m) {
      var t = TAHAP[m.tahap] || TAHAP.info;
      return el('li', { class: t[1] }, [el('span', {}, [ikon(t[0])]), el('div', { teks: m.teks }),
        m.menu === 'dashboard' ? null : tombol('Buka', function () { pergi(m.menu); })]);
    }));
  }

  function lukis(d, pilihan) {
    var p = pilihan.pengguna, jam = new Date().getHours();
    var sapa = jam < 12 ? 'Selamat pagi' : jam < 14 ? 'Selamat tengah hari' : jam < 19 ? 'Selamat petang' : 'Selamat malam';
    var boleh = function (senarai) { return senarai.indexOf(p.peranan) !== -1; };
    var pantas = [
      boleh(['ADMIN', 'SETIAUSAHA']) && ['Kediaman', 'isiRumah'], boleh(['ADMIN', 'SETIAUSAHA']) && ['Penduduk', 'penduduk'],
      boleh(['ADMIN', 'AJK_KEBAJIKAN']) && ['Bantuan', 'bantuan'], boleh(['ADMIN', 'BENDAHARI']) && ['Buku tunai', 'kewangan']
    ].filter(Boolean).map(function (x) {
      var btn = tombol('', function () { pilihan.pergi(x[1]); });
      btn.append(ikon(x[1]), el('span', { teks: x[0] }));
      return btn;
    });
    var hasil = [el('div', { class: 'sapa' }, [el('div', {}, [el('h2', { teks: 'Dashboard' }), el('div', { class: 'nota', teks: sapa + ', ' + p.nama })]),
      el('div', { class: 'pantas' }, pantas)])];
    if (d.amaran.length) {
      hasil.push(el('details', { class: 'amaran' }, [el('summary', { teks: d.amaran.length + ' masalah data perlu dibetulkan' })]
        .concat(d.amaran.slice(0, 100).map(function (a) { return el('div', { teks: a }); }))));
    }
    if (!d.statistik) hasil.push(el('div', { class: 'amaran', teks: 'Carta belum tersedia: kemas kini Code.gs dan deploy versi baharu.' }));
    // Peranan tanpa akses data penduduk tidak perlu melihat deretan kad kosong
    var nampak = d.kad.filter(function (k) { return k.nilai !== null; });
    if (nampak.length) hasil.push(el('section', { class: 'grid' }, nampak.map(function (k) { return kad(k, pilihan); })));
    var w = d.kewangan;
    if (w) {
      hasil.push(el('section', { class: 'emas' }, [el('h3', { teks: 'Ringkasan Kewangan' }), el('div', { class: 'baris' },
        [['Jumlah masuk', w.masuk], ['Jumlah keluar', w.keluar, 'merah'], ['Baki tunai', w.tunai], ['Baki bank', w.bank], ['Baki semasa', w.baki]].map(function (x) {
          return el('div', { class: 'wang ' + (x[2] || (x[1] < 0 ? 'merah' : '')) }, [el('span', { teks: x[0] }), el('b', { teks: pilihan.rm(x[1]), title: pilihan.rm(x[1]) })]);
        }))]));
    }
    var s = d.statistik || {};
    hasil.push(el('section', { class: 'tiga' }, [
      s.umur && cartaBatang(s.umur, 'Penduduk mengikut umur'),
      s.jantina && cartaDonat(s.jantina),
      s.bantuan && cartaBatang(s.bantuan, 'Bantuan mengikut kategori'),
      w && cartaTunai(w.bulanan),
      d.aktiviti && senaraiAktiviti(d.aktiviti),
      d.makluman && el('div', { class: 'panel' }, [tajukPanel('loceng', 'Perlu tindakan'), senaraiMakluman(d.makluman, pilihan.pergi)])
    ].filter(Boolean)));
    return hasil;
  }

  // Animasi masuk, nombor mengira naik dan kesan 3D pada kad
  function hidupkan(akar) {
    akar.classList.remove('muncul');
    if (kurangGerak.matches) return;
    void akar.offsetWidth;
    akar.querySelectorAll('.grid').forEach(function (g) { g.classList.add('muncul'); });
    akar.querySelectorAll('[data-kira]').forEach(function (b) {
      var sasaran = Number(b.dataset.kira), mula = null;
      function langkah(t) {
        if (mula === null) mula = t;
        var f = Math.min((t - mula) / 900, 1);
        b.textContent = Math.round(sasaran * (1 - Math.pow(1 - f, 3))).toLocaleString('en-MY');
        if (f < 1 && b.isConnected) requestAnimationFrame(langkah);
      }
      requestAnimationFrame(langkah);
    });
    akar.querySelectorAll('.kad:enabled').forEach(function (k) {
      k.onpointermove = function (e) {
        var r = k.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        k.style.transform = 'perspective(600px) rotateY(' + x * 12 + 'deg) rotateX(' + -y * 12 + 'deg) translateY(-4px)';
      };
      k.onpointerleave = function () { k.style.transform = ''; };
    });
  }

  window.Papan = { ikon: ikon, lukis: lukis, hidupkan: hidupkan, senaraiMakluman: senaraiMakluman };
})();
