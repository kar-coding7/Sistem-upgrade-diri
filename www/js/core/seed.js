// Mengisi data awal: misi utama harian dan isi toko (berjalan satu kali saja)
(function (global) {
  'use strict';

  const SUD = global.SUD;
  if (!SUD || !SUD.Storage) return;

  const SEED_FLAG = 'sud_seed_awal_v1';

  try {
    if (global.localStorage.getItem(SEED_FLAG)) return;
  } catch (err) {
    return;
  }

  const MISI_HARIAN = [
    { title: 'Bangun jam 4 pagi', points: 30 },
    { title: 'Membersihkan tempat tidur', points: 15 },
    { title: 'Baca buku 15 menit', points: 30 },
    { title: 'Push up 30', points: 20 },
    { title: 'Belajar bahasa Inggris 20 menit', points: 40 },
    { title: 'Belajar coding 1 jam', points: 40 },
    { title: 'Upload clip video', points: 35 },
    { title: 'Belajar AI', points: 35 }
  ];

  const ISI_TOKO = [
    { name: 'TikTok 30 menit', price: 40, dailyStock: 4 },
    { name: 'YouTube 1 video', price: 35, dailyStock: 3 },
    { name: 'YouTube Short 30 menit', price: 40, dailyStock: 3 },
    { name: 'Drama 1 jam', price: 45, dailyStock: 2 },
    { name: 'Beli mie ayam', price: 300, dailyStock: 1 }
  ];

  function buatId(prefix) {
    return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  }

  function normal(teks) {
    return String(teks || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  const hasil = SUD.Storage.update(function (state) {
    const hariIni = SUD.DateUtil.getLocalDateKey();
    const namaMisi = state.missions.map(function (m) { return normal(m.title); });
    const namaToko = state.rewards.map(function (r) { return normal(r.name); });

    MISI_HARIAN.forEach(function (m) {
      if (namaMisi.indexOf(normal(m.title)) !== -1) return;
      state.missions.push({
        id: buatId('m'),
        title: m.title,
        points: m.points,
        type: 'daily',
        completed: false,
        completedAt: null,
        lastCompletedPeriod: null,
        pendingDeleteOn: null,
        pendingChanges: null,
        createdAt: new Date().toISOString()
      });
    });

    ISI_TOKO.forEach(function (r) {
      if (namaToko.indexOf(normal(r.name)) !== -1) return;
      state.rewards.push({
        id: buatId('r'),
        name: r.name,
        price: r.price,
        dailyStock: r.dailyStock,
        usedToday: 0,
        lastResetDate: hariIni,
        pendingDeleteOn: null,
        pendingChanges: null,
        createdAt: new Date().toISOString()
      });
    });
  });

  if (hasil.ok) {
    try {
      global.localStorage.setItem(SEED_FLAG, '1');
    } catch (err) {
      // abaikan
    }
  }
})(window);
