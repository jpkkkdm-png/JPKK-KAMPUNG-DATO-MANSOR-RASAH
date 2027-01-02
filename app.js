(function () {
  'use strict';
  var sesi = null; // token disimpan dalam ingatan sahaja: muat semula halaman = log masuk semula
  var nombor = 0;  // abaikan jawapan lewat daripada paparan terdahulu
  var $ = function (id) { return document.getElementById(id); };

  // Semua teks dimasukkan dengan textContent supaya data tidak dilaksanakan sebagai HTML
  function el(tag, sifat, anak) {
    var e = document.createElement(tag);
    Object.keys(sifat || {}).forEach(function (k) {
      if (k === 'teks') e.textContent = sifat[k];
      else if (k.indexOf('on') === 0) e[k] = sifat[k];
      else e.setAttribute(k, sifat[k]);
    });
    (anak || []).forEach(function (a) { if (a) e.appendChild(a); });
    return e;
  }
  function butang(teks, klik, kelas) { return el('button', { type: 'button', teks: teks, onclick: klik, class: kelas || '' }); }

  function ralat(mesej) {
    $('ralat').textContent = mesej;
    $('ralat').hidden = false;
    clearTimeout(ralat.t);
    ralat.t = setTimeout(function () { $('ralat').hidden = true; }, 8000);
    if ($('modal').open) $('isiModal').prepend($('ralat')); else document.body.prepend($('ralat'));
  }

  function panggil(fn) {
    var args = [].slice.call(arguments, 1);
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(window.API_URL || '')) {
      return Promise.reject(new Error('Sistem belum dikonfigurasi: isi API_URL dalam config.js.'));
    }
    sibuk(1);
    return fetch(window.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // elak preflight CORS
      body: JSON.stringify({ fn: fn, args: args })
    }).then(function (r) {
      if (!r.ok) throw new Error('Pelayan tidak dapat dihubungi (' + r.status + ').');
      return r.json();
    }).then(function (j) {
      if (j.error) throw new Error(j.error);
      return j.result;
    }).finally(function () { sibuk(-1); });
  }
  // Penunjuk memuatkan: kekal selagi ada permintaan yang belum selesai
  var tertunggu = 0;
  function sibuk(n) {
    tertunggu += n;
    document.documentElement.classList.toggle('sibuk', tertunggu > 0);
    $('muat').setAttribute('aria-hidden', String(tertunggu === 0));
  }
  function api(tindakan, p) {
    return panggil('api', sesi.token, tindakan, p).catch(function (e) {
      if (/^Sesi tamat/.test(e.message)) keluar(e.message);
      throw e;
    });
  }
  function gagal(e) { ralat(e.message); }

  function rm(n) {
    return n === null ? 'TIDAK SAH' : 'RM ' + n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /* ---------- Borang umum ---------- */
  function medan(m, nilai) {
    var input;
    if (m.jenis === 'banyak') return medanBanyak(m, nilai);
    if (m.pilihan) {
      input = el('select', { name: m.k }, [el('option', { value: '', teks: '— pilih —' })].concat(m.pilihan.map(function (o) {
        var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
        return el('option', { value: v, teks: t });
      })));
      input.value = nilai || '';
      if (m.jenis === 'rujuk' && m.pilihan.length > 20) return medanCari(m, input);
    } else if (m.jenis === 'setuju' || m.jenis === 'semak') {
      input = el('input', { type: 'checkbox', name: m.k });
      input.checked = !!nilai;
      return el('label', { class: 'semak' }, [input, el('span', { teks: m.l })]);
    } else {
      input = el('input', { name: m.k, type: { tarikh: 'date', kata: 'password', fail: 'file', bulan: 'month' }[m.jenis] || 'text', maxlength: '200' });
      if (m.jenis === 'fail') input.setAttribute('accept', 'application/pdf,image/jpeg,image/png');
      else input.value = nilai || '';
    }
    if (m.wajib) input.required = true;
    if (m.auto) input.setAttribute('autocomplete', m.auto);
    if (m.tanpaIsi) { // halang pelayar mengisi sendiri: medan hanya boleh ditaip selepas disentuh
      input.readOnly = true;
      ['pointerdown', 'touchstart', 'focus'].forEach(function (ev) { input.addEventListener(ev, function () { input.readOnly = false; }, { passive: true }); });
    }
    var label = el('span', { teks: m.l + (m.wajib ? ' *' : '') });
    if (m.jenis !== 'kata') return el('label', {}, [label, input]);
    var lihat = butang('Lihat', function () {
      var tunjuk = input.type === 'password';
      input.type = tunjuk ? 'text' : 'password';
      lihat.textContent = tunjuk ? 'Sorok' : 'Lihat';
    });
    return el('label', {}, [label, el('span', { class: 'sandi' }, [input, lihat])]);
  }

  // Taip sebahagian nama atau ID untuk menapis senarai yang panjang
  function medanCari(m, pilih) {
    pilih.required = !!m.wajib;
    var semua = [].slice.call(pilih.options);
    var cari = el('input', { type: 'search', placeholder: 'Taip nama atau ID untuk menapis…', 'aria-label': 'Cari ' + m.l });
    cari.oninput = function () {
      var q = cari.value.trim().toLowerCase(), dipilih = pilih.value;
      pilih.replaceChildren.apply(pilih, semua.filter(function (o) { return !o.value || o.value === dipilih || o.text.toLowerCase().indexOf(q) !== -1; }));
      pilih.value = dipilih;
    };
    cari.onkeydown = function (ev) { if (ev.key === 'Enter') ev.preventDefault(); };
    return el('div', { class: 'cari-pilih' }, [el('label', {}, [el('span', { teks: m.l + (m.wajib ? ' *' : '') }), pilih]), cari]);
  }

  // Kotak semak berbilang; "Lain" membuka kotak untuk dinyatakan
  function medanBanyak(m, nilai) {
    var dipilih = String(nilai || '').split('; ');
    var lainAsal = dipilih.filter(function (x) { return x.indexOf('Lain: ') === 0; })[0];
    var teks = el('input', { name: 'lain_' + m.k, maxlength: '80', value: lainAsal ? lainAsal.slice(6) : '' });
    var kotak = el('label', {}, [el('span', { teks: 'Nyatakan lain-lain *' }), teks]);
    kotak.hidden = teks.disabled = !lainAsal;
    var pilihan = m.pilihan.map(function (v) {
      var c = el('input', { type: 'checkbox', value: v, 'data-banyak': m.k });
      c.checked = v === 'Lain' ? !!lainAsal : dipilih.indexOf(v) !== -1;
      if (v === 'Lain') c.onchange = function () { kotak.hidden = teks.disabled = !c.checked; teks.required = c.checked; if (c.checked) teks.focus(); };
      return el('label', { class: 'semak' }, [c, el('span', { teks: v })]);
    });
    teks.required = !!lainAsal;
    return el('fieldset', {}, [el('legend', { teks: m.l + (m.wajib ? ' *' : '') })].concat(pilihan, [kotak]));
  }

  function borang(senaraiMedan, nilai, teksButang, hantar) {
    var butangHantar = el('button', { type: 'submit', class: 'utama', teks: teksButang });
    var isi = [];
    senaraiMedan.forEach(function (m) {
      if (m.bah) isi.push(el('h5', { class: 'bahagian', teks: m.bah }));
      isi.push(medan(m, (nilai || {})[m.k]));
    });
    var f = el('form', {}, isi.concat([butangHantar]));
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var data = {};
      senaraiMedan.forEach(function (m) {
        if (m.jenis === 'banyak') {
          data[m.k] = [].slice.call(f.querySelectorAll('[data-banyak="' + m.k + '"]:checked')).map(function (c) {
            var lain = c.value === 'Lain' && f.elements['lain_' + m.k].value.trim().replace(/;/g, ',');
            return lain ? 'Lain: ' + lain : c.value;
          }).join('; ');
          return;
        }
        var i = f.elements[m.k];
        data[m.k] = i.type === 'checkbox' ? i.checked : i.type === 'file' ? i.files[0] : i.value;
      });
      butangHantar.disabled = true; // elak hantar dua kali
      butangHantar.textContent = 'Sila tunggu…';
      $('ralat').hidden = true;
      Promise.resolve(hantar(data)).catch(gagal).then(function () {
        butangHantar.disabled = false;
        butangHantar.textContent = teksButang;
      });
    };
    return f;
  }

  function buka(tajuk, isi) {
    $('tajukModal').textContent = tajuk;
    $('isiModal').replaceChildren(isi);
    if (!$('modal').open) $('modal').showModal();
  }
  function tutup() { if ($('modal').open) $('modal').close(); document.body.prepend($('ralat')); }

  // Nombor Malaysia (01x, 03...) ditukar ke format antarabangsa untuk pautan wa.me
  function nomborWa(v) {
    var n = String(v || '').trim();
    if (!/^\+?[0-9][0-9 ()-]{6,19}$/.test(n)) return '';
    var d = n.replace(/\D/g, '');
    if (n.charAt(0) !== '+') {
      if (d.charAt(0) === '0') d = '6' + d;
      else if (d.charAt(0) === '1') d = '60' + d; // sifar depan hilang dalam Sheet
    }
    return d.length >= 10 && d.length <= 15 ? d : '';
  }
  function pautanWa(v, nama) {
    var d = nomborWa(v);
    return d ? el('a', { class: 'wa', href: 'https://wa.me/' + d, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'WhatsApp ' + (nama || v), teks: 'WhatsApp' }) : null;
  }

  function jadual(lajur, baris, kelasBaris) {
    if (!baris.length) return el('p', { teks: 'Tiada rekod.' });
    var badan = el('tbody'), dipapar = 0;
    var lagi = butang('Papar lagi', function () { tambah(); });
    function tambah() {
      baris.slice(dipapar, dipapar + 200).forEach(function (b, i) {
        badan.appendChild(el('tr', { class: kelasBaris ? kelasBaris(dipapar + i) : '' }, b.map(function (v, k) {
          var td = v instanceof Node ? el('td', { class: v.classList.contains('jan') ? '' : 'tindakan' }, [v]) : el('td', { teks: String(v) });
          var wa = /telefon/i.test(lajur[k] || '') && !(v instanceof Node) ? pautanWa(v) : null;
          if (wa) td.replaceChildren(el('span', {}, [el('span', { teks: String(v) }), wa]));
          td.setAttribute('data-label', lajur[k] || ''); // tajuk lajur untuk paparan kad di telefon
          return td;
        })));
      });
      dipapar += 200;
      lagi.hidden = dipapar >= baris.length;
    }
    tambah();
    return el('div', {}, [el('p', { class: 'nota', teks: baris.length + ' rekod' }),
      el('table', {}, [el('thead', {}, [el('tr', {}, lajur.map(function (l) { return el('th', { teks: l }); }))]), badan]), lagi]);
  }

  /* ---------- Log masuk, daftar, lupa kata laluan ---------- */
  function paparMasuk(tajuk, isi, pautan) {
    document.body.classList.add('tetamu');
    var modul = [['kewangan', 'Kewangan'], ['penduduk', 'Rekod Penduduk'], ['kesihatan', 'Kesihatan'], ['bantuan', 'Bantuan']];
    var hero = el('section', { class: 'hero' }, [
      el('img', { src: 'logo.webp', width: '150', height: '150', alt: '' }),
      el('p', { class: 'kicker', teks: 'Portal Rasmi' }),
      el('h1', { teks: 'Sistem JPKK Kampung Dato’ Mansor Rasah' }),
      el('ul', {}, modul.map(function (m) { return el('li', {}, [window.Papan.ikon(m[0]), el('span', { teks: m[1] })]); }))
    ]);
    $('app').replaceChildren(el('div', { class: 'gerbang' }, [hero, el('div', { class: 'masukbox' }, [
      el('h2', { teks: tajuk }), isi].concat(pautan, [el('p', { class: 'sulit', teks: 'Akses terhad kepada AJK yang dibenarkan.' })]))]));
  }

  function skrinLogMasuk() {
    paparMasuk('Log masuk AJK', borang([
      { k: 'id', l: 'ID pengguna', wajib: true, auto: 'off', tanpaIsi: true }, { k: 'pw', l: 'Kata laluan', jenis: 'kata', wajib: true, auto: 'new-password', tanpaIsi: true }
    ], null, 'Log masuk', function (d) {
      return panggil('login', d.id, d.pw).then(function (r) { if (r.kod) skrinKod(r); else masuk(r); });
    }), [butang('Daftar akaun AJK', skrinDaftar, 'pautan'), butang('Lupa kata laluan', skrinLupa, 'pautan')]);
  }

  function skrinKod(r) {
    paparMasuk('Kod pengesahan', el('div', {}, [
      el('p', { class: 'nota', teks: r.kunci ? 'Akaun dikunci sementara. Jika kata laluan betul, kod telah dihantar ke e-mel berdaftar.' : 'Kod 6 digit dihantar ke e-mel anda.' }),
      borang([{ k: 'kod', l: 'Kod', wajib: true }], null, 'Sahkan', function (d) { return panggil('login2', r.id, d.kod).then(masuk); })
    ]), [butang('Kembali', skrinLogMasuk, 'pautan')]);
  }

  function skrinDaftar() {
    var jawatan = ['PENGERUSI', 'SETIAUSAHA', 'BENDAHARI', 'AJK_KEBAJIKAN'];
    paparMasuk('Daftar akaun AJK', borang([
      { k: 'id', l: 'ID pengguna', wajib: true },
      { k: 'nama', l: 'Nama penuh', wajib: true },
      { k: 'email', l: 'E-mel', wajib: true },
      { k: 'telefon', l: 'No. telefon' },
      { k: 'peranan', l: 'Jawatan', pilihan: jawatan, wajib: true },
      { k: 'kataLaluan', l: 'Kata laluan (min. 8, huruf & nombor)', jenis: 'kata', wajib: true },
      { k: 'setuju', l: 'Saya bersetuju maklumat saya disimpan untuk urusan sistem, dan akan merahsiakan data penduduk yang saya akses.', jenis: 'semak' }
    ], null, 'Daftar', function (d) {
      return panggil('daftar', d).then(function () {
        skrinLogMasuk();
        ralat('Pendaftaran diterima. Tunggu kelulusan pentadbir.');
      });
    }), [butang('Kembali', skrinLogMasuk, 'pautan')]);
    var pilih = document.querySelector('select[name=peranan]');
    panggil('senaraiJawatan').then(function (senarai) {
      var dipilih = pilih.value;
      pilih.replaceChildren.apply(pilih, [el('option', { value: '', teks: '— pilih —' })].concat(senarai.map(function (j) { return el('option', { value: j, teks: j }); })));
      pilih.value = senarai.indexOf(dipilih) === -1 ? '' : dipilih;
    }).catch(gagal);
  }

  function skrinLupa() {
    paparMasuk('Lupa kata laluan', borang([{ k: 'id', l: 'ID pengguna', wajib: true }], null, 'Hantar kod', function (d) {
      return panggil('lupaKataLaluan', d.id).then(function () {
        paparMasuk('Set kata laluan baharu', borang([
          { k: 'kod', l: 'Kod daripada e-mel', wajib: true }, { k: 'baharu', l: 'Kata laluan baharu', jenis: 'kata', wajib: true }
        ], null, 'Simpan', function (x) {
          return panggil('setKataLaluan', d.id, x.kod, x.baharu).then(function () { skrinLogMasuk(); ralat('Kata laluan ditukar. Sila log masuk.'); });
        }), [butang('Kembali', skrinLogMasuk, 'pautan')]);
      });
    }), [butang('Kembali', skrinLogMasuk, 'pautan')]);
  }

  /* ---------- Rangka utama ---------- */
  var MENU = [
    ['dashboard', 'Dashboard', null],
    ['isiRumah', 'Kediaman', ['ADMIN', 'SETIAUSAHA']],
    ['keluarga', 'Keluarga', ['ADMIN', 'SETIAUSAHA', 'AJK_KEBAJIKAN']],
    ['penduduk', 'Penduduk', ['ADMIN', 'SETIAUSAHA', 'AJK_KEBAJIKAN']],
    ['kesihatan', 'Kesihatan', ['ADMIN', 'AJK_KEBAJIKAN']],
    ['bantuan', 'Bantuan', ['ADMIN', 'AJK_KEBAJIKAN']],
    ['kewangan', 'Kewangan', ['ADMIN', 'PENGERUSI', 'BENDAHARI']],
    ['pengguna', 'Pengguna', ['ADMIN']],
    ['panduan', 'Panduan', null],
    ['jawatan', 'Jawatankuasa', null],
    ['sandaran', 'Sandaran', ['ADMIN']],
    ['akaun', 'Tukar kata laluan', null]
  ];

  function masuk(r) {
    sesi = r;
    akhirAktif = Date.now();
    document.body.classList.remove('tetamu');
    var menuButang = function (id, teks, klik) {
      var b = butang('', klik);
      b.append(window.Papan.ikon(id), el('span', { teks: teks }));
      return b;
    };
    var nav = el('nav', {}, MENU.filter(function (m) { return !m[2] || m[2].indexOf(r.pengguna.peranan) !== -1; }).map(function (m) {
      var b = menuButang(m[0], m[1], function () { pergi(m[0]); });
      b.dataset.menu = m[0];
      return b;
    }).concat([menuButang('keluar', 'Log keluar', function () { keluar(); })]));
    var bolehCari = ['ADMIN', 'SETIAUSAHA', 'AJK_KEBAJIKAN'].indexOf(r.pengguna.peranan) !== -1;
    var cariInput = el('input', { type: 'search', placeholder: 'Cari nama / ID...', maxlength: '100', 'aria-label': 'Cari nama atau ID' });
    var cariBorang = el('form', { class: 'cari' }, [cariInput, el('button', { class: 'utama', teks: 'Cari' })]);
    cariBorang.onsubmit = function (ev) {
      ev.preventDefault();
      senaraiModal('Carian', 'cari', { teks: cariInput.value });
    };
    var loceng = el('button', { type: 'button', class: 'loceng', 'aria-label': 'Makluman', id: 'loceng' }, [window.Papan.ikon('loceng'), el('b', { id: 'bilMakluman', hidden: '' })]);
    loceng.onclick = function () { buka('Makluman', window.Papan.senaraiMakluman(makluman, function (m) { tutup(); pergi(m); })); };
    var atas = el('header', { class: 'atas' }, [
      bolehCari ? cariBorang : el('span'),
      el('div', { class: 'tarikh' }, [window.Papan.ikon('tarikh'), el('span', { teks: new Date().toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' }) })]),
      el('div', { class: 'saya' }, [el('i', { teks: r.pengguna.nama.slice(0, 1).toUpperCase() }),
        el('div', {}, [el('strong', { teks: r.pengguna.nama }), el('small', { teks: r.pengguna.jawatan || r.pengguna.peranan })])]),
      loceng
    ]);
    var hamburger = butang('☰ Menu', function () {
      var buka = hamburger.parentNode.classList.toggle('buka');
      hamburger.setAttribute('aria-expanded', String(buka));
    }, 'hamburger');
    hamburger.setAttribute('aria-expanded', 'false');
    $('app').replaceChildren(el('div', { class: 'susun' }, [
      el('aside', {}, [el('img', { src: 'logo.webp', width: '64', height: '64', alt: '' }),
        el('h1', { teks: 'SISTEM JPKK KAMPUNG DATO’ MANSOR RASAH' }), el('p', { teks: r.pengguna.nama + ' · ' + (r.pengguna.jawatan || r.pengguna.peranan) }), hamburger, nav]),
      el('div', { class: 'kanan' }, [atas, el('main', { id: 'utama' })])
    ]));
    pergi('dashboard');
  }

  var makluman = [];
  function setMakluman(senarai) {
    makluman = senarai || [];
    $('bilMakluman').textContent = String(makluman.length);
    $('bilMakluman').hidden = !makluman.length;
  }

  /* Cara sistem KAFA: batalkan sesi di pelayan, buang semua data daripada paparan, kembali ke log masuk */
  function keluar(sebab) {
    if (sesi) panggil('logout', sesi.token).catch(function () {});
    sesi = null;
    nombor++;
    bulanDipilih = '';
    makluman = [];
    tutup();
    tutupCetak();
    $('tajukModal').textContent = '';
    $('isiModal').replaceChildren();
    $('ralat').hidden = true;
    skrinLogMasuk();
    if (sebab) ralat(sebab);
  }

  // Log keluar automatik selepas 30 minit tanpa aktiviti
  var HAD_REHAT = 30 * 60 * 1000, akhirAktif = Date.now();
  function semakRehat() {
    if (sesi && Date.now() - akhirAktif > HAD_REHAT) keluar('Anda dilog keluar kerana tiada aktiviti selama 30 minit.');
  }
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(function (n) {
    addEventListener(n, function () { semakRehat(); akhirAktif = Date.now(); }, { capture: true, passive: true });
  });
  setInterval(semakRehat, 30000);
  document.addEventListener('visibilitychange', semakRehat);

  function pergi(nama) {
    var n = ++nombor;
    var sisi = document.querySelector('aside');
    if (sisi) { sisi.classList.remove('buka'); sisi.querySelector('.hamburger').setAttribute('aria-expanded', 'false'); }
    document.querySelectorAll('nav button').forEach(function (b) { b.classList.toggle('aktif', b.dataset.menu === nama); });
    $('utama').replaceChildren(el('p', { teks: 'Memuatkan…' }));
    var papar = function () {
      var anak = [].slice.call(arguments);
      if (n === nombor) $('utama').replaceChildren.apply($('utama'), anak);
    };
    var halaman = { dashboard: dashboard, kewangan: kewangan, pengguna: pengguna, jawatan: halamanJawatan, akaun: akaun, sandaran: sandaran, panduan: panduan }[nama];
    (halaman ? halaman(papar) : data(nama, papar)).catch(function (e) { if (sesi && n === nombor) { papar(); gagal(e); } });
  }

  function dashboard(papar) {
    return api('dashboard').then(function (d) {
      if (!sesi) return;
      setMakluman(d.makluman);
      var n = nombor;
      papar.apply(null, window.Papan.lukis(d, {
        pengguna: sesi.pengguna,
        rm: rm,
        pergi: pergi,
        senarai: function (k) { senaraiModal(k.label, 'senarai', { kunci: k.kunci }, function () { cetakSenarai(k); }); }
      }));
      if (n === nombor) window.Papan.hidupkan($('utama'));
    });
  }

  function senaraiModal(tajuk, tindakan, p, cetak) {
    var n = ++nombor;
    buka(tajuk, el('p', { teks: 'Memuatkan…' }));
    api(tindakan, p).then(function (d) {
      if (n === nombor) buka(tajuk, el('div', {}, [cetak ? butang('Cetak senarai (A4)', cetak, 'utama') : null, jadual(d.lajur, d.baris)].filter(Boolean)));
    }).catch(function (e) { if (sesi && n === nombor) { tutup(); gagal(e); } });
  }

  /* ---------- Pengumpulan data ---------- */
  var TAJUK = { isiRumah: 'Kediaman', keluarga: 'Keluarga', penduduk: 'Penduduk', kesihatan: 'Kesihatan', bantuan: 'Bantuan' };

  var tapis = { jenis: '', cari: '', halaman: 1, jantina: '' };
  function data(jenis, papar) {
    if (tapis.jenis !== jenis) tapis = { jenis: jenis, cari: '', halaman: 1, jantina: '' };
    return api('rekod', { jenis: jenis, cari: tapis.cari, halaman: tapis.halaman, jantina: tapis.jantina }).then(function (d) {
      var sediakan = d.medan.map(function (m) { return Object.assign({ pilihan: d.pilihan[m.k] }, m); });
      var sunting = function (r) {
        var nota = jenis === 'isiRumah' ? el('p', { class: 'nota', teks: 'Notis privasi: data dikumpul untuk pengurusan penduduk dan kebajikan kampung, dilihat oleh AJK yang diberi kuasa, dan boleh diminta untuk disemak, dibetulkan atau dipadam melalui AJK.' }) : null;
        buka((r ? 'Ubah ' + r.id : 'Tambah') + ' — ' + TAJUK[jenis], el('div', {}, [nota, borang(sediakan, r, 'Simpan', function (nilai) {
          return api('simpan', { jenis: jenis, id: r && r.id, data: nilai }).then(function () { tutup(); pergi(jenis); });
        })].filter(Boolean)));
      };
      var label = function (m, v) {
        var p = d.pilihan[m.k], o = m.jenis === 'rujuk' && p && p.filter(function (x) { return x[0] === v; })[0];
        return o ? o[1] : v;
      };
      var tajukMedan = function (m) { return m.jenis === 'setuju' ? 'Tarikh persetujuan' : m.l; };
      var lihat = function (r) {
        var isi = [], bah = '';
        sediakan.forEach(function (m) {
          if (m.bah) bah = m.bah;
          if (!r[m.k]) return;
          if (bah) { isi.push(el('h5', { class: 'bahagian', teks: bah })); bah = ''; } // tajuk hanya jika bahagian berisi
          var wa = /telefon/i.test(m.l) ? pautanWa(r[m.k]) : null;
          isi.push(el('p', { class: 'butir' }, [el('b', { teks: tajukMedan(m) }), el('span', { teks: label(m, r[m.k]) }), wa].filter(Boolean)));
        });
        buka(r.id + ' — ' + TAJUK[jenis], el('div', {}, isi));
      };
      var ringkas = sediakan.filter(function (m) { return m.senarai; }).concat(d.tambahan || []);
      var warnaJantina = function (m, v) {
        var k = m.k === 'bil_lelaki' || v === 'Lelaki' ? 'l' : m.k === 'bil_perempuan' || v === 'Perempuan' ? 'p' : '';
        return k && /jantina|^bil_/.test(m.k) ? el('span', { class: 'jan jan-' + k, teks: (k === 'l' ? '♂ ' : '♀ ') + v }) : label(m, v);
      };
      // Penduduk & Keluarga boleh ditapis; Kediaman memaparkan bilangan
      var pecahan = null;
      if (d.jantina) {
        var bolehTapis = jenis !== 'isiRumah';
        var butirJantina = [['', 'Semua', d.jantina.semua, ''], ['Lelaki', '♂ Lelaki', d.jantina.Lelaki, 'jan-l'], ['Perempuan', '♀ Perempuan', d.jantina.Perempuan, 'jan-p']];
        pecahan = el('div', { class: 'pecahan', role: 'group', 'aria-label': 'Pecahan lelaki dan perempuan' }, butirJantina.filter(function (x) { return bolehTapis || x[0]; }).map(function (x) {
          var teks = x[1] + ': ' + x[2];
          if (!bolehTapis) return el('span', { class: 'jan ' + x[3], teks: teks + ' orang' });
          var b = butang(teks, function () { tapis.jantina = x[0]; tapis.halaman = 1; pergi(jenis); }, 'jan ' + x[3] + (tapis.jantina === x[0] ? ' dipilih' : ''));
          b.setAttribute('aria-pressed', String(tapis.jantina === x[0]));
          return b;
        }).concat(jenis === 'keluarga' ? [el('small', { teks: 'mengikut jantina ketua keluarga' })] : []));
      }
      var lajur = ['ID'].concat(ringkas.map(tajukMedan), ['']);
      var kotak = el('input', { type: 'search', value: tapis.cari, placeholder: 'Cari dalam ' + TAJUK[jenis] + '…', maxlength: '100', 'aria-label': 'Cari rekod' });
      var borangCari = el('form', { class: 'cari' }, [kotak, el('button', { class: 'utama', teks: 'Cari' })]);
      borangCari.onsubmit = function (ev) { ev.preventDefault(); tapis.cari = kotak.value; tapis.halaman = 1; pergi(jenis); };
      var ke = function (n) { tapis.halaman = n; pergi(jenis); };
      var sebelum = butang('‹ Sebelum', function () { ke(d.halaman - 1); }), seterus = butang('Seterusnya ›', function () { ke(d.halaman + 1); });
      sebelum.disabled = d.halaman <= 1;
      seterus.disabled = d.halaman >= d.bilHalaman;
      var halaman = el('div', { class: 'halaman' }, [sebelum, el('span', { teks: 'Halaman ' + d.halaman + ' daripada ' + d.bilHalaman + ' · ' + d.jumlah + ' rekod' }), seterus]);
      papar(el('div', { class: 'bar' }, [el('h2', { teks: TAJUK[jenis] }), borangCari,
        jenis === 'kesihatan' || jenis === 'bantuan' ? butang('Cetak senarai (A4)', function () { cetakSenarai({ kunci: jenis }); }) : null,
        d.boleh ? butang('+ Tambah', function () { sunting(null); }, 'utama') : null]),
        el('div', { class: 'panel' }, [pecahan, jadual(lajur, d.rekod.map(function (r) {
          return [r.id].concat(ringkas.map(function (m) { return warnaJantina(m, r[m.k]); }), [el('span', {}, [
            butang('Lihat', function () { lihat(r); }),
            jenis === 'penduduk' ? butang('Cetak', function () { cetakPenduduk(r.id); }) : null,
            d.boleh ? butang('Ubah', function () { sunting(r); }) : null,
            d.boleh ? butang('Padam', function () {
              sahkanPadam('Padam ' + r.id, 'Padam rekod ' + r.id + ' daripada ' + TAJUK[jenis] + '?', function () {
                return api('padam', { jenis: jenis, id: r.id }).then(function () { tutup(); pergi(jenis); });
              });
            }) : null
          ].filter(Boolean))]);
        })), halaman].filter(Boolean)));
    });
  }

  /* ---------- Borang cetakan A4 ---------- */
  var tajukAsal = document.title;
  function tutupCetak() {
    var c = $('cetak');
    if (c) c.remove();
    document.body.classList.remove('mencetak');
    document.title = tajukAsal;
  }

  function cetakPenduduk(id) {
    var n = nombor;
    api('profil', { id: id }).then(function (d) {
      if (n !== nombor || !sesi) return;
      tutupCetak();
      var no = 0;
      var kotak = function (t) { return el('span', { class: 'petak' }, [el('i'), el('span', { teks: t })]); };
      var tanda = function (tajuk, butir) {
        return el('div', { class: 'tanda' }, [el('div', { class: 'garis' }), el('b', { teks: tajuk })].concat((butir || []).map(function (x) { return el('div', { teks: x }); })));
      };
      var bahagian = function (tajuk, isi) {
        var huruf = String.fromCharCode(65 + no++);
        return el('section', { class: 'bahagian-cetak' }, [el('h3', { teks: 'Bahagian ' + huruf + ': ' + tajuk })].concat(isi));
      };
      var nom = 0;
      var badan = d.bahagian.map(function (b) {
        return bahagian(b.tajuk, b.isi.map(function (x) {
          return el('div', { class: 'baris-cetak' }, [el('span', { teks: String(++nom) + '.' }), el('b', { teks: x[0] }), el('span', { teks: x[1] || '—' })]);
        }));
      });
      var borangA4 = el('article', { class: 'kertas' }, [
        el('header', {}, [
          el('img', { src: 'logo.webp', width: '80', height: '80', alt: '' }),
          el('div', {}, [el('small', { teks: 'Jawatankuasa Kampung Dato’ Mansor, Rasah' }), el('h2', { teks: 'Borang Maklumat Penduduk' }), el('small', { teks: 'Rekod profil individu, pekerjaan, keusahawanan dan kebajikan' })]),
          el('div', { class: 'rujukan' }, [el('small', { teks: 'No. ID penduduk' }), el('strong', { teks: d.id }), el('span', { class: 'sulit-cetak', teks: 'SULIT' })])
        ]),
        el('p', { class: 'arahan', teks: 'Sila semak semua butiran dengan teliti. Maklumat ini berdasarkan data semasa dalam rekod JPKK untuk tujuan rasmi dan pentadbiran.' })
      ].concat(badan, [
        bahagian('Pengakuan Pemohon', [el('div', { class: 'kotak-cetak' }, [
          el('p', { teks: 'Saya mengaku bahawa segala maklumat dalam borang ini adalah benar dan tepat sepanjang pengetahuan saya. Saya memahami bahawa maklumat palsu boleh menyebabkan rekod atau permohonan ditolak atau dibatalkan.' }),
          el('div', { class: 'dua' }, [tanda('Tandatangan pemohon / penduduk', ['Nama: ' + d.nama].concat(d.no_kp ? ['No. KP: ' + d.no_kp] : [])), tanda('Tarikh')])])]),
        bahagian('Untuk Kegunaan Pejabat Sahaja', [el('div', { class: 'kotak-cetak' }, [
          el('div', { class: 'status-semak' }, [el('b', { teks: 'Status semakan:' }), kotak('Disahkan'), kotak('Perlu kemas kini'), kotak('Ditolak')]),
          el('b', { teks: 'Catatan / ulasan pegawai:' }), el('div', { class: 'garis-tulis' }), el('div', { class: 'garis-tulis' }),
          el('div', { class: 'dua' }, [tanda('Tandatangan & cop pegawai pengesah'), tanda('Tarikh semakan')])])]),
        el('footer', { teks: 'Dokumen SULIT — ' + d.id + ' · Dicetak ' + d.dicetak + ' oleh ' + d.oleh })
      ]));
      document.body.appendChild(el('div', { id: 'cetak' }, [el('div', { class: 'alat-cetak' }, [
        butang('Cetak / Simpan PDF', function () { window.print(); }, 'utama'), butang('Tutup', tutupCetak)]), borangA4]));
      document.body.classList.add('mencetak');
      document.title = 'Borang Maklumat Penduduk - ' + d.id; // nama fail PDF
      window.scrollTo(0, 0);
    }).catch(gagal);
  }

  /* ---------- Senarai cetakan A4 melintang bagi kad dashboard ---------- */
  var TAJUK_SENARAI = {
    isiRumah: 'Senarai Kediaman', keluarga: 'Senarai Keluarga', penduduk: 'Senarai Penduduk', lelaki: 'Senarai Penduduk Lelaki',
    perempuan: 'Senarai Penduduk Perempuan', kanak: 'Senarai Kanak-kanak (7–12 tahun)', remaja: 'Senarai Remaja (13–17 tahun)',
    wargaEmas: 'Senarai Warga Emas (65 tahun ke atas)', oku: 'Senarai OKU', terlantar: 'Senarai Pesakit Terlantar',
    b40: 'Senarai Keluarga B40 & Asnaf', bantuan: 'Senarai Rekod Bantuan', kesihatan: 'Senarai Rekod Kesihatan'
  };

  function cetakSenarai(k) {
    var n = ++nombor;
    api('senaraiCetak', { kunci: k.kunci }).then(function (d) {
      if (n !== nombor || !sesi) return;
      tutup();
      tutupCetak();
      var tajuk = TAJUK_SENARAI[k.kunci] || k.label;
      var ringkasan = d.jantina ? [['Lelaki', d.jantina.Lelaki], ['Perempuan', d.jantina.Perempuan]] : [['Jumlah', d.baris.length + ' rekod']];
      var tanda = function (teks, butir) {
        return el('div', {}, [el('div', { class: 'garis' }), el('b', { teks: teks })].concat(butir.map(function (x) { return el('div', { teks: x }); })));
      };
      var kertas = el('article', { class: 'kertas melintang' }, [
        el('header', {}, [
          el('img', { src: 'logo.webp', width: '68', height: '68', alt: '' }),
          el('div', {}, [el('small', { teks: 'Sistem JPKK Kampung Dato’ Mansor Rasah' }), el('h2', { teks: tajuk }), el('small', { teks: 'Dicetak: ' + d.dicetak + ' · Oleh: ' + d.oleh })]),
          el('div', { class: 'rujukan' }, [el('small', { teks: 'Jumlah rekod' }), el('strong', { teks: String(d.baris.length) }), el('span', { class: 'sulit-cetak', teks: 'SULIT' })])
        ]),
        el('p', { class: 'arahan ringkasan' }, ringkasan.map(function (x) { return el('span', {}, [el('b', { teks: x[0] + ': ' }), el('span', { teks: String(x[1]) })]); })),
        el('table', { class: 'jadual-cetak' }, [
          el('thead', {}, [el('tr', {}, ['Bil.'].concat(d.lajur).map(function (l) { return el('th', { teks: l }); }))]),
          el('tbody', {}, d.baris.length ? d.baris.map(function (b, i) {
            return el('tr', {}, [String(i + 1)].concat(b).map(function (v) { return el('td', { teks: v || '—' }); }));
          }) : [el('tr', {}, [el('td', { teks: 'Tiada rekod.', colspan: String(d.lajur.length + 1) })])])
        ]),
        el('div', { class: 'dua' }, [tanda('Disediakan oleh', ['Nama:', 'Tarikh:']), tanda('Disahkan oleh', ['Nama & cop:', 'Tarikh:'])])
      ]);
      document.body.appendChild(el('div', { id: 'cetak' }, [el('div', { class: 'alat-cetak' }, [
        butang('Cetak / Simpan PDF', function () { window.print(); }, 'utama'), butang('Tutup', tutupCetak),
        el('small', { teks: 'Pilih orientasi Landscape (melintang) semasa mencetak.' })]), kertas]));
      document.body.classList.add('mencetak');
      document.title = tajuk; // nama fail PDF
      window.scrollTo(0, 0);
    }).catch(gagal);
  }

  /* ---------- Panduan penggunaan (kandungan dalam panduan.js) ---------- */
  function panduan(papar) {
    var langkah = window.PANDUAN || [];
    var pdf = function (teks, sifat) { return el('a', Object.assign({ href: 'panduan.pdf', class: 'pautan-pdf', teks: teks }, sifat)); };
    var isi = el('div', { class: 'panduan' });
    var kotakPautan = el('div', { class: 'panel pautan-borang' }, [el('h3', { teks: 'Pautan Google Form' }), el('p', { class: 'nota', teks: 'Memuatkan…' })]);
    isi.append(kotakPautan);
    var baris = function (tajuk, url, kongsi) {
      return el('p', {}, [el('b', { teks: tajuk }), el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', teks: url }),
        kongsi ? el('a', { class: 'wa', href: 'https://wa.me/?text=' + encodeURIComponent('Borang data penduduk Kampung Dato’ Mansor: ' + url), target: '_blank', rel: 'noopener noreferrer', teks: 'Kongsi melalui WhatsApp' }) : null]);
    };
    api('pautanBorang').then(function (d) {
      kotakPautan.replaceChildren.apply(kotakPautan, [el('h3', { teks: 'Pautan Google Form' }),
        d.isi ? baris('Untuk penduduk (isi borang): ', d.isi, true) : el('p', { class: 'nota', teks: 'Borang belum dibina.' }),
        d.sunting ? baris('Untuk sunting borang (SULIT, jangan kongsi): ', d.sunting) : null].filter(Boolean));
    }).catch(function () {
      if (sesi) kotakPautan.replaceChildren(el('h3', { teks: 'Pautan Google Form' }), el('p', { class: 'nota', teks: 'Pautan tidak dapat dimuatkan. Pastikan Apps Script versi terkini sudah di-deploy.' }));
    });
    var senarai = el('ol', { class: 'kandungan' }, langkah.map(function (s, i) {
      return el('li', {}, [butang(s.tajuk, function () { $('langkah' + i).scrollIntoView({ behavior: 'smooth' }); }, 'pautan')]);
    }));
    isi.append(el('div', { class: 'panel' }, [el('h3', { teks: 'Isi kandungan' }), senarai]));
    langkah.forEach(function (s, i) {
      var teks = el('div', {}, [
        s.titik.length ? el('ol', { class: 'senarai-langkah' }, s.titik.map(function (t) { return el('li', { teks: t }); })) : null
      ].concat(s.nota.map(function (t) { return el('p', { class: 'nota-panduan', teks: t }); })));
      var gambar = s.gambar ? el('a', { href: s.gambar, target: '_blank', rel: 'noopener', title: 'Besarkan gambar' },
        [el('img', { src: s.gambar, alt: s.tajuk, loading: 'lazy', width: String(s.w), height: String(s.h) })]) : null;
      isi.append(el('section', { class: 'panel', id: 'langkah' + i }, [
        el('h3', { teks: (i + 1) + '. ' + s.tajuk }), el('p', { class: 'nota', teks: 'Untuk: ' + s.untuk }),
        el('div', { class: gambar ? 'langkah' : '' }, [gambar, teks])]));
    });
    papar(el('div', { class: 'bar' }, [el('h2', { teks: 'Panduan' }),
      pdf('Buka PDF', { target: '_blank', rel: 'noopener' }), pdf('Muat turun PDF', { download: 'Panduan-Sistem-JPKK.pdf' })]), isi);
    return Promise.resolve();
  }

  /* ---------- Kewangan ---------- */
  var bulanDipilih = '';

  function failBase64(f) {
    if (!f) return Promise.resolve(null);
    if (f.size > 3e6) return Promise.reject(new Error('Fail melebihi 3MB.'));
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok({ mime: f.type, data: r.result.split(',')[1] }); };
      r.onerror = no;
      r.readAsDataURL(f);
    });
  }

  function lampiran(id) {
    api('lampiran', { id: id }).then(function (x) {
      var b = Uint8Array.from(atob(x.data), function (c) { return c.charCodeAt(0); });
      var url = URL.createObjectURL(new Blob([b], { type: x.mime }));
      var a = el('a', { href: url, download: id + (x.mime === 'application/pdf' ? '.pdf' : x.mime === 'image/png' ? '.png' : '.jpg'), teks: 'Muat turun resit ' + id });
      buka('Resit', el('div', {}, [a]));
    }).catch(gagal);
  }

  function csv(nama, baris) {
    var sel = function (v) {
      var s = String(v === null || v === undefined ? '' : v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // elak formula dalam Excel
      return '"' + s.replace(/"/g, '""') + '"';
    };
    var teks = '\ufeff' + baris.map(function (b) { return b.map(sel).join(','); }).join('\r\n');
    el('a', { href: URL.createObjectURL(new Blob([teks], { type: 'text/csv' })), download: nama }).click();
  }

  function borangTransaksi(kategori, jenis, lama) {
    var akaunPilihan = ['Tunai', 'Bank'];
    var medanT = [{ k: 'tarikh', l: 'Tarikh', jenis: 'tarikh', wajib: true },
      { k: 'akaun', l: jenis === 'PINDAHAN' ? 'Daripada akaun' : 'Akaun', pilihan: akaunPilihan, wajib: true }];
    if (jenis === 'PINDAHAN') medanT.push({ k: 'ke', l: 'Ke akaun', pilihan: akaunPilihan, wajib: true });
    else medanT.push({ k: 'kategori', l: 'Kategori', pilihan: kategori[jenis], wajib: true },
      { k: 'pihak', l: jenis === 'MASUK' ? 'Penyumbang' : 'Penerima' });
    medanT.push({ k: 'jumlah', l: 'Jumlah (RM)', wajib: true }, { k: 'butiran', l: 'Butiran', wajib: jenis !== 'PINDAHAN' },
      { k: 'rujukan', l: 'No. rujukan / resit' }, { k: 'fail', l: 'Lampiran resit (PDF/JPG/PNG, maks 3MB)', jenis: 'fail' });
    buka((lama ? 'Ubah ' + lama.id + ' — ' : '') + { MASUK: 'Wang masuk', KELUAR: 'Wang keluar', PINDAHAN: 'Pindahan' }[jenis], borang(medanT, lama, 'Simpan', function (d) {
      return failBase64(d.fail).then(function (fail) {
        d.jenis = jenis;
        d.fail = fail;
        if (lama) d.id = lama.id;
        return api(lama ? 'ubahTransaksi' : 'tambahTransaksi', d);
      }).then(function () { bulanDipilih = d.tarikh.slice(0, 7); tutup(); pergi('kewangan'); });
    }));
  }

  function kewangan(papar) {
    return api('kewangan', { bulan: bulanDipilih }).then(function (d) {
      var bulan = el('input', { type: 'month', value: d.bulan });
      bulan.onchange = function () { bulanDipilih = bulan.value; pergi('kewangan'); };
      var batal = function (x) {
        buka('Batal ' + x.id, borang([{ k: 'sebab', l: 'Sebab pembatalan (direkod)', wajib: true }], null, 'Batalkan transaksi', function (v) {
          return api('batalTransaksi', { id: x.id, sebab: v.sebab }).then(function () { tutup(); pergi('kewangan'); });
        }));
      };
      var lajur = ['ID', 'Tarikh', 'Jenis', 'Akaun', 'Kategori', 'Butiran', 'Jumlah', 'Status', 'Resit'].concat(d.boleh ? [''] : []);
      var baris = d.baris.map(function (x) {
        return [x.id, x.tarikh || 'TIDAK SAH', x.jenis, x.jenis === 'PINDAHAN' ? x.akaun + ' → ' + x.ke : x.akaun, x.kategori,
          x.butiran + (x.pihak ? ' (' + x.pihak + ')' : ''), rm(x.jumlah), x.status === 'Batal' ? 'Batal: ' + x.sebab : x.status,
          x.lampiran ? butang('Lihat', function () { lampiran(x.id); }) : '-']
          .concat(d.boleh ? [el('span', {}, [
            x.status === 'Batal' ? null : butang('Ubah', function () { borangTransaksi(d.kategori, x.jenis, x); }),
            x.status === 'Batal' ? null : butang('Batal', function () { batal(x); }),
            butang('Padam', function () {
              sahkanPadam('Padam ' + x.id, 'Padam transaksi ' + x.id + '? Baki akan berubah. Untuk mengekalkan rekod, guna "Batal".', function () {
                return api('padamTransaksi', { id: x.id }).then(function () { tutup(); pergi('kewangan'); });
              });
            })
          ].filter(Boolean))] : []);
      });
      var eksport = butang('Muat turun CSV', function () {
        csv('buku-tunai-' + d.bulan + '.csv', [['ID', 'Tarikh', 'Jenis', 'Akaun', 'Ke', 'Kategori', 'Butiran', 'Pihak', 'Rujukan', 'Jumlah', 'Status']]
          .concat(d.baris.map(function (x) { return [x.id, x.tarikh, x.jenis, x.akaun, x.ke, x.kategori, x.butiran, x.pihak, x.rujukan, x.jumlah, x.status]; })));
      });
      var bar = el('div', { class: 'bar' }, [el('h2', { teks: 'Buku tunai' }), bulan,
        d.boleh ? butang('+ Masuk', function () { borangTransaksi(d.kategori, 'MASUK'); }, 'utama') : null,
        d.boleh ? butang('+ Keluar', function () { borangTransaksi(d.kategori, 'KELUAR'); }) : null,
        d.boleh ? butang('Pindahan', function () { borangTransaksi(d.kategori, 'PINDAHAN'); }) : null,
        eksport, butang('Cetak', function () { window.print(); })]);
      var w = d.ringkasan;
      var ringkas = el('p', { teks: 'Baki dibawa ke hadapan: ' + rm(d.dibawa) + ' · Baki semasa: Tunai ' + rm(w.tunai) + ', Bank ' + rm(w.bank) + ', Jumlah ' + rm(w.baki) });
      var amaran = w.diabaikan ? el('div', { class: 'amaran', teks: w.diabaikan + ' transaksi tidak sah tidak dikira. Baki belum lengkap.' }) : null;
      papar.apply(null, [bar, ringkas, amaran, el('div', { class: 'panel' }, [jadual(lajur, baris, function (i) { return d.baris[i].status === 'Batal' ? 'batal' : ''; })])].filter(Boolean));
    });
  }

  /* ---------- Pengguna & akaun ---------- */
  function pengguna(papar) {
    return api('pengguna').then(function (d) {
      var urus = function (r) {
        buka('Urus ' + r.id, borang([{ k: 'peranan', l: 'Jawatan', pilihan: d.peranan, wajib: true },
          { k: 'status', l: 'Status', pilihan: ['Menunggu', 'Aktif', 'Tidak'], wajib: true }], r, 'Simpan', function (v) {
          return api('urusPengguna', { id: r.id, peranan: v.peranan, status: v.status }).then(function () { tutup(); pergi('pengguna'); });
        }));
      };
      var butiran = function (r) {
        buka('Ubah ' + r.id, borang([{ k: 'nama', l: 'Nama penuh', wajib: true }, { k: 'email', l: 'E-mel', wajib: true }, { k: 'telefon', l: 'No. telefon' }], r, 'Simpan', function (v) {
          return api('ubahPengguna', { id: r.id, nama: v.nama, email: v.email, telefon: v.telefon }).then(function () { tutup(); pergi('pengguna'); });
        }));
      };
      papar(el('div', { class: 'bar' }, [el('h2', { teks: 'Pengguna' })]),
        el('div', { class: 'panel' }, [jadual(['ID', 'Nama', 'E-mel', 'No. telefon', 'Jawatan', 'Status', ''], d.rekod.map(function (r) {
          return [r.id, r.nama, r.email, r.telefon || '', r.peranan, r.status, el('span', {}, [
            butang('Ubah', function () { butiran(r); }),
            r.id === sesi.pengguna.id ? null : butang('Urus', function () { urus(r); }),
            r.id === sesi.pengguna.id || r.id === 'admin' ? null : butang('Padam', function () {
              sahkanPadam('Padam akaun', 'Padam akaun "' + r.id + '" (' + r.nama + ')?', function () {
                return api('padamPengguna', { id: r.id }).then(function () { tutup(); pergi('pengguna'); });
              });
            })
          ].filter(Boolean))];
        }))]));
    });
  }

  function sahkanPadam(tajuk, soalan, buat) {
    var ya = butang('Ya, padam', function () {
      ya.disabled = true; // elak hantar dua kali
      buat().catch(function (e) { ya.disabled = false; gagal(e); });
    }, 'utama');
    buka(tajuk, el('div', {}, [el('p', { teks: soalan }), ya]));
  }

  function halamanJawatan(papar) {
    var admin = sesi.pengguna.peranan === 'ADMIN';
    return Promise.all([api('carta'), admin ? api('jawatan') : null]).then(function (h) {
      var c = h[0];
      var siap = function () { tutup(); pergi('jawatan'); };
      var atas = [el('div', { class: 'bar' }, [el('h2', { teks: 'Jawatankuasa' }), admin ? butang('+ Tambah ahli', function () { urusAhli(null); }, 'utama') : null].filter(Boolean)),
        cartaOrganisasi(c.rekod)];
      function urusAhli(a) {
        buka(a ? 'Sunting ahli' : 'Tambah ahli', borang([
          { k: 'nama', l: 'Nama penuh', wajib: true },
          { k: 'jawatan', l: 'Jawatan', pilihan: c.jawatan, wajib: true },
          { k: 'telefon', l: 'No. telefon (untuk butang WhatsApp; kelihatan kepada semua AJK)' },
          { k: 'susunan', l: 'Susunan (1 = paling atas; kosongkan untuk di hujung)' }
        ], a, 'Simpan', function (v) {
          return api('simpanAjk', { id: a ? a.id : '', nama: v.nama, jawatan: v.jawatan, susunan: v.susunan, telefon: v.telefon }).then(siap);
        }));
      }
      // Jawatan bermula "AJK" disusun sebaris di bawah; yang lain menurun dari atas
      function cartaOrganisasi(rekod) {
        var no = 0;
        function kad(a) {
          no++;
          return el('div', { class: 'ahli' }, [el('b', { teks: String(no) }), el('small', { teks: a.jawatan.replace(/_/g, ' ') }), el('strong', { teks: a.nama }), pautanWa(a.telefon, a.nama),
            admin ? el('div', { class: 'tindakan' }, [butang('Sunting', function () { urusAhli(a); }),
              butang('Padam', function () { sahkanPadam('Padam ahli', 'Padam "' + a.nama + '" daripada carta?', function () { return api('padamAjk', { id: a.id }).then(siap); }); })]) : null].filter(Boolean));
        }
        var rantai = rekod.filter(function (a) { return a.jawatan.indexOf('AJK') !== 0; }).map(kad);
        var cawangan = rekod.filter(function (a) { return a.jawatan.indexOf('AJK') === 0; }).map(function (a) { return el('li', {}, [kad(a)]); });
        return el('div', { class: 'carta-org' }, [
          el('img', { src: 'logo.webp', width: '90', height: '90', alt: '' }),
          el('h3', { teks: 'Carta Organisasi Jawatankuasa' }),
          el('p', { teks: 'Sistem JPKK Kampung Dato’ Mansor Rasah' }),
          rekod.length ? null : el('p', { class: 'nota', teks: 'Belum ada ahli jawatankuasa.' }),
          rantai.length ? el('div', { class: 'rantai' }, rantai) : null,
          cawangan.length ? el('ul', { class: 'cawangan' + (rantai.length ? ' sambung' : '') + (cawangan.length > 6 ? ' banyak' : '') }, cawangan) : null
        ].filter(Boolean));
      }
      if (admin) atas = atas.concat(senaraiJawatanAdmin(h[1], siap));
      papar.apply(null, atas);
    });
  }

  function senaraiJawatanAdmin(d, siap) {
    var urus = function (j) {
      buka(j ? 'Ubah jawatan' : 'Tambah jawatan', borang([
        { k: 'nama', l: 'Nama jawatan', wajib: true },
        { k: 'akses', l: 'Tahap akses', pilihan: d.tahap, wajib: true }
      ], j, 'Simpan', function (v) {
        return api('simpanJawatan', { asal: j ? j.nama : '', nama: v.nama, akses: v.akses }).then(siap);
      }));
    };
    var tahap = {};
    d.tahap.forEach(function (t) { tahap[t[0]] = t[1]; });
    return [el('div', { class: 'bar' }, [el('h2', { teks: 'Jawatan & akses sistem' }), butang('+ Tambah jawatan', function () { urus(null); })]),
      el('p', { class: 'nota', teks: 'Hanya pentadbir nampak bahagian ini. Akses ADMIN tetap dan tidak disenaraikan.' }),
      el('div', { class: 'panel' }, [jadual(['Jawatan', 'Tahap akses', 'Pengguna', ''], d.rekod.map(function (j) {
        return [j.nama, tahap[j.akses] || j.akses, j.bilangan, el('span', {}, [butang('Ubah', function () { urus(j); }),
          j.bilangan ? null : butang('Padam', function () {
            sahkanPadam('Padam jawatan', 'Padam jawatan "' + j.nama + '"?', function () { return api('padamJawatan', { nama: j.nama }).then(siap); });
          })].filter(Boolean))];
      }))])];
  }

  function sandaran(papar) {
    return api('sandaranInfo').then(function (d) {
      var buat = function (ringankan) {
        var ya = butang('Ya, teruskan', function () {
          ya.disabled = true;
          api('sandaran', { ringankan: ringankan }).then(function (r) {
            tutup(); pergi('sandaran');
            ralat('Sandaran siap: ' + r.nama);
          }).catch(function (e) { ya.disabled = false; gagal(e); });
        }, 'utama');
        buka(ringankan ? 'Sandaran dan ringankan' : 'Buat sandaran', el('div', {}, [el('p', { teks: ringankan
          ? 'Salinan penuh dibuat dahulu. Kemudian log lama dan salinan rekod dipadam dibuang daripada sistem. Data penduduk dan kewangan tidak disentuh.'
          : 'Salinan penuh semua data akan disimpan dalam Google Drive pemilik sistem.' }), ya]));
      };
      papar(el('div', { class: 'bar' }, [el('h2', { teks: 'Sandaran' }), butang('Buat sandaran', function () { buat(false); }, 'utama'), butang('Sandaran & ringankan', function () { buat(true); })]),
        el('p', { class: 'nota', teks: 'Disimpan dalam folder Google Drive "JPKK Dato Mansor - Sandaran". Ia mengandungi data sulit, jadi jangan kongsikannya.' }),
        el('div', { class: 'panel' }, [el('h3', { teks: 'Saiz data' }), jadual(['Helaian', 'Bilangan baris'], d.saiz)]),
        el('div', { class: 'panel' }, [el('h3', { teks: 'Sandaran terdahulu' }), jadual(['Nama sandaran', 'Oleh', 'Baris log dibuang'], d.senarai.map(function (s) { return [s.nama, s.oleh, s.dibuang]; }))]));
    });
  }

  function akaun(papar) {
    papar(el('div', { class: 'bar' }, [el('h2', { teks: 'Tukar kata laluan' })]), el('div', { class: 'panel' }, [borang([
      { k: 'lama', l: 'Kata laluan lama', jenis: 'kata', wajib: true }, { k: 'baharu', l: 'Kata laluan baharu', jenis: 'kata', wajib: true }
    ], null, 'Tukar', function (d) {
      return api('tukarKataLaluan', d).then(function () { pergi('dashboard'); ralat('Kata laluan ditukar.'); });
    })]));
    return Promise.resolve();
  }

  // Tolak paparan di dalam bingkai laman lain (elak clickjacking)
  if (window.top !== window.self) { document.documentElement.textContent = ''; return; }
  $('tutup').onclick = tutup;
  $('modal').addEventListener('close', function () { document.body.prepend($('ralat')); });
  skrinLogMasuk();
})();
