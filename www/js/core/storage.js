// Modul penyimpanan terpusat (satu sumber data untuk seluruh halaman) + penjaga anti-rollback per garis data
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  const STORAGE_KEY = 'sistem_upgrade_diri_data';
  const GUARD_KEY = 'sistem_upgrade_diri_guard';
  const MAX_GUARD_LINEAGES = 20;
  const SCHEMA_VERSION = 4;

  function createDefaultState() {
    const todayKey = SUD.DateUtil.getLocalDateKey();
    const weekKey = SUD.DateUtil.getLocalWeekKey();
    return {
      schemaVersion: SCHEMA_VERSION,
      profile: {
        onboarded: false,
        name: '',
        goal: '',
        avatarBase64: '',
        createdAt: '',
        updatedAt: ''
      },
      points: {
        balance: 0
      },
      missions: [],
      rewards: [],
      myRewards: [],
      transactions: [],
      stats: {
        totalMissionsCompleted: 0,
        totalRewardsRedeemed: 0,
        activeDates: []
      },
      meta: {
        lastDailyCheck: todayKey,
        lastWeeklyCheck: weekKey,
        highWaterMark: 0
      },
      streak: {
        current: 0,
        best: 0,
        lastDate: null,
        milestonesClaimed: []
      },
      exp: {
        total: 0,
        dailyMissionExp: 0,
        dailyMissionExpDate: todayKey
      },
      targets: [],
      miniMissions: [],
      settings: {
        soundEnabled: true,
        reminderEnabled: false,
        reminderTime: '20:00',
        lastReminderDate: null,
        miniLimitPerItem: 10,
        miniLimitPerDay: 50,
        pendingMiniLimits: null
      },
      history: {
        streakDays: []
      },
      discounts: [],
      achievements: {
        unlocked: {}
      }
    };
  }

  function normalizeGuardEntry(entry) {
    if (!entry || typeof entry !== 'object') {
      return { txCount: 0, expTotal: 0, missionsCompleted: 0, rewardsRedeemed: 0 };
    }
    return {
      txCount: Math.max(0, parseInt(entry.txCount, 10) || 0),
      expTotal: Math.max(0, parseInt(entry.expTotal, 10) || 0),
      missionsCompleted: Math.max(0, parseInt(entry.missionsCompleted, 10) || 0),
      rewardsRedeemed: Math.max(0, parseInt(entry.rewardsRedeemed, 10) || 0)
    };
  }

  function getSavedProfileCreatedAt() {
    try {
      const text = global.localStorage.getItem(STORAGE_KEY);
      if (!text) return '';
      const parsed = JSON.parse(text);
      return parsed && parsed.profile && typeof parsed.profile.createdAt === 'string'
        ? parsed.profile.createdAt.trim()
        : '';
    } catch (err) {
      return '';
    }
  }

  // Membaca penjaga dan memigrasikan format 3.1 (datar) ke format 3.2 (per garis data) secara aman
  function readAndMigrateGuardStore(fallbackCreatedAt) {
    try {
      const raw = global.localStorage.getItem(GUARD_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

      if (
        parsed.version === 2 &&
        parsed.lineages &&
        typeof parsed.lineages === 'object' &&
        !Array.isArray(parsed.lineages)
      ) {
        return { version: 2, lineages: parsed.lineages };
      }

      // Migrasi format lama 3.1: tempatkan angka lama ke garis data yang sedang tersimpan (jika ada)
      const migrated = { version: 2, lineages: {} };
      const ownerCreatedAt =
        typeof fallbackCreatedAt === 'string' && fallbackCreatedAt.trim()
          ? fallbackCreatedAt.trim()
          : getSavedProfileCreatedAt();

      if (ownerCreatedAt) {
        migrated.lineages[ownerCreatedAt] = normalizeGuardEntry(parsed);
      }

      try {
        global.localStorage.setItem(GUARD_KEY, JSON.stringify(migrated));
      } catch (err) {
        // Kegagalan tulis migrasi guard tidak menghentikan aplikasi
      }
      return migrated;
    } catch (err) {
      return null;
    }
  }

  // Mengembalikan entri penjaga untuk garis data tertentu, atau null jika belum ada
  function getGuard(lineageKey) {
    if (typeof lineageKey !== 'string' || !lineageKey.trim()) return null;
    const store = readAndMigrateGuardStore();
    if (!store || !store.lineages) return null;
    const entry = store.lineages[lineageKey.trim()];
    return entry ? normalizeGuardEntry(entry) : null;
  }

  // Memperbarui hanya entri garis data milik state ini (maks 20 entri, gagal tulis tidak menggagalkan penyimpanan utama)
  function updateGuardFromState(state) {
    const lineageKey =
      state && state.profile && typeof state.profile.createdAt === 'string'
        ? state.profile.createdAt.trim()
        : '';
    if (!lineageKey) return;

    try {
      const store = readAndMigrateGuardStore(lineageKey) || { version: 2, lineages: {} };
      const prev = normalizeGuardEntry(store.lineages[lineageKey]);
      store.lineages[lineageKey] = {
        txCount: Math.max(
          prev.txCount,
          Array.isArray(state.transactions) ? state.transactions.length : 0
        ),
        expTotal: Math.max(prev.expTotal, (state.exp && parseInt(state.exp.total, 10)) || 0),
        missionsCompleted: Math.max(
          prev.missionsCompleted,
          (state.stats && parseInt(state.stats.totalMissionsCompleted, 10)) || 0
        ),
        rewardsRedeemed: Math.max(
          prev.rewardsRedeemed,
          (state.stats && parseInt(state.stats.totalRewardsRedeemed, 10)) || 0
        )
      };

      // Batasi jumlah entri maksimum 20 (buang yang paling lama dimasukkan)
      const keys = Object.keys(store.lineages);
      while (keys.length > MAX_GUARD_LINEAGES) {
        const oldestKey = keys.shift();
        delete store.lineages[oldestKey];
      }

      global.localStorage.setItem(GUARD_KEY, JSON.stringify(store));
    } catch (err) {
      // Sengaja diabaikan agar kegagalan tulis guard tidak menggagalkan penyimpanan utama
    }
  }

  /**
   * Migrasi aman dari skema versi 1, 2, dan 3 ke versi 4:
   * melengkapi field baru tanpa menghapus atau menghitung ulang data lama.
   */
  function migrate(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object') return base;

    const rawMissions = Array.isArray(raw.missions) ? raw.missions : [];
    const migratedMissions = rawMissions.map((m) =>
      Object.assign({}, m, {
        pendingDeleteOn: m && m.pendingDeleteOn ? m.pendingDeleteOn : null,
        pendingChanges: m && m.pendingChanges ? m.pendingChanges : null
      })
    );

    const rawRewards = Array.isArray(raw.rewards) ? raw.rewards : [];
    const migratedRewards = rawRewards.map((r) =>
      Object.assign({}, r, {
        pendingDeleteOn: r && r.pendingDeleteOn ? r.pendingDeleteOn : null,
        pendingChanges: r && r.pendingChanges ? r.pendingChanges : null
      })
    );

    const rawMeta = raw.meta && typeof raw.meta === 'object' ? raw.meta : {};
    const rawStreak = raw.streak && typeof raw.streak === 'object' ? raw.streak : {};
    const rawExp = raw.exp && typeof raw.exp === 'object' ? raw.exp : {};
    const rawSettings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    const rawHistory = raw.history && typeof raw.history === 'object' ? raw.history : {};
    const rawAchievements =
      raw.achievements && typeof raw.achievements === 'object' ? raw.achievements : {};

    const merged = {
      schemaVersion: SCHEMA_VERSION,
      profile: Object.assign({}, base.profile, raw.profile || {}),
      points: Object.assign({}, base.points, raw.points || {}),
      missions: migratedMissions,
      rewards: migratedRewards,
      myRewards: Array.isArray(raw.myRewards) ? raw.myRewards : [],
      transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
      stats: Object.assign({}, base.stats, raw.stats || {}),
      meta: Object.assign({}, base.meta, rawMeta, {
        highWaterMark: typeof rawMeta.highWaterMark === 'number' ? rawMeta.highWaterMark : 0
      }),
      streak: Object.assign({}, base.streak, rawStreak, {
        milestonesClaimed: Array.isArray(rawStreak.milestonesClaimed)
          ? rawStreak.milestonesClaimed
          : []
      }),
      exp: Object.assign({}, base.exp, rawExp, {
        total: Math.max(0, parseInt(rawExp.total, 10) || 0),
        dailyMissionExp: Math.max(0, parseInt(rawExp.dailyMissionExp, 10) || 0)
      }),
      targets: Array.isArray(raw.targets) ? raw.targets : [],
      miniMissions: Array.isArray(raw.miniMissions) ? raw.miniMissions : [],
      settings: Object.assign({}, base.settings, rawSettings),
      history: {
        streakDays: Array.isArray(rawHistory.streakDays) ? rawHistory.streakDays : []
      },
      discounts: Array.isArray(raw.discounts) ? raw.discounts : [],
      achievements: {
        unlocked:
          rawAchievements.unlocked && typeof rawAchievements.unlocked === 'object'
            ? rawAchievements.unlocked
            : {}
      }
    };

    if (!Array.isArray(merged.stats.activeDates)) {
      merged.stats.activeDates = [];
    }
    merged.points.balance = Math.max(0, parseInt(merged.points.balance, 10) || 0);
    return merged;
  }

  function load() {
    try {
      const text = global.localStorage.getItem(STORAGE_KEY);
      if (!text) return createDefaultState();
      const parsed = JSON.parse(text);
      const migrated = migrate(parsed);
      if (parsed && parsed.schemaVersion !== SCHEMA_VERSION) {
        save(migrated);
      }
      return migrated;
    } catch (err) {
      return createDefaultState();
    }
  }

  function save(state) {
    try {
      state.schemaVersion = SCHEMA_VERSION;
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      // Perbarui penjaga anti-rollback setelah penyimpanan utama berhasil
      updateGuardFromState(state);
      return true;
    } catch (err) {
      return false;
    }
  }

  function update(mutator) {
    const state = load();
    const result = mutator(state);
    const ok = save(state);
    return { ok, state, result };
  }

  // Reset Data TIDAK menghapus kunci guard agar semua entri garis data lama tetap terlindungi
  function resetAll() {
    const fresh = createDefaultState();
    return save(fresh);
  }

  SUD.Storage = {
    SCHEMA_VERSION,
    migrate,
    load,
    save,
    update,
    resetAll,
    getGuard
  };
})(window);
