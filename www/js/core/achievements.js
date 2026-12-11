// Modul Pencapaian: 12 lencana ikon SVG tanpa poin atau EXP tambahan
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  const BADGES = [
    {
      id: 'mission_1',
      title: 'Langkah Pertama',
      desc: 'Selesaikan 1 misi utama',
      icon: 'missionCheck',
      target: 1,
      getValue: (s) => (s.stats && s.stats.totalMissionsCompleted) || 0
    },
    {
      id: 'mission_50',
      title: 'Pekerja Tekun',
      desc: 'Selesaikan 50 misi utama',
      icon: 'missionCheck',
      target: 50,
      getValue: (s) => (s.stats && s.stats.totalMissionsCompleted) || 0
    },
    {
      id: 'mission_200',
      title: 'Legenda Misi',
      desc: 'Selesaikan 200 misi utama',
      icon: 'trophy',
      target: 200,
      getValue: (s) => (s.stats && s.stats.totalMissionsCompleted) || 0
    },
    {
      id: 'streak_3',
      title: 'Api Mulai Menyala',
      desc: 'Capai streak terbaik 3 hari',
      icon: 'flame',
      target: 3,
      getValue: (s) => (s.streak && s.streak.best) || 0
    },
    {
      id: 'streak_7',
      title: 'Konsisten Seminggu',
      desc: 'Capai streak terbaik 7 hari',
      icon: 'flame',
      target: 7,
      getValue: (s) => (s.streak && s.streak.best) || 0
    },
    {
      id: 'streak_30',
      title: 'Tak Terhentikan',
      desc: 'Capai streak terbaik 30 hari',
      icon: 'flame',
      target: 30,
      getValue: (s) => (s.streak && s.streak.best) || 0
    },
    {
      id: 'target_1',
      title: 'Penembak Jitu',
      desc: 'Selesaikan 1 target',
      icon: 'target',
      target: 1,
      getValue: (s) => (s.targets || []).filter((t) => t.status === 'completed').length
    },
    {
      id: 'target_5',
      title: 'Penakluk Target',
      desc: 'Selesaikan 5 target',
      icon: 'target',
      target: 5,
      getValue: (s) => (s.targets || []).filter((t) => t.status === 'completed').length
    },
    {
      id: 'level_5',
      title: 'Menuju Pejuang',
      desc: 'Capai Level 5',
      icon: 'levelStar',
      target: 5,
      getValue: (s) => SUD.Exp.getLevelInfo(s.exp ? s.exp.total : 0).level
    },
    {
      id: 'level_10',
      title: 'Jiwa Disiplin',
      desc: 'Capai Level 10',
      icon: 'levelStar',
      target: 10,
      getValue: (s) => SUD.Exp.getLevelInfo(s.exp ? s.exp.total : 0).level
    },
    {
      id: 'reward_1',
      title: 'Apresiasi Diri',
      desc: 'Tukar 1 hadiah di toko',
      icon: 'shopBag',
      target: 1,
      getValue: (s) => (s.stats && s.stats.totalRewardsRedeemed) || 0
    },
    {
      id: 'mini_20',
      title: 'Ekstra Produktif',
      desc: 'Catat 20 misi kecil',
      icon: 'bolt',
      target: 20,
      getValue: (s) => (s.miniMissions || []).length
    }
  ];

  /**
   * Mengevaluasi pencapaian pada state yang diberikan.
   * Sekali terbuka tidak pernah hilang. Mengembalikan daftar judul pencapaian yang baru terbuka.
   */
  function evaluate(state, nowMs) {
    const now = nowMs || Date.now();
    state.achievements = state.achievements || { unlocked: {} };
    state.achievements.unlocked = state.achievements.unlocked || {};

    const newlyUnlocked = [];
    BADGES.forEach((b) => {
      if (state.achievements.unlocked[b.id]) return;
      const val = b.getValue(state);
      if (val >= b.target) {
        state.achievements.unlocked[b.id] = { unlockedAt: now };
        newlyUnlocked.push(b.title);
      }
    });

    return newlyUnlocked;
  }

  function getAllWithProgress(state) {
    const s = state || SUD.Storage.load();
    const unlockedMap = (s.achievements && s.achievements.unlocked) || {};

    return BADGES.map((b) => {
      const entry = unlockedMap[b.id];
      const val = b.getValue(s);
      return {
        id: b.id,
        title: b.title,
        desc: b.desc,
        icon: b.icon,
        target: b.target,
        current: Math.min(b.target, val),
        unlocked: Boolean(entry),
        unlockedAt: entry ? entry.unlockedAt : null
      };
    });
  }

  SUD.Achievements = {
    BADGES,
    evaluate,
    getAllWithProgress
  };
})(window);
