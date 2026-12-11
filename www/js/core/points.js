// Modul logika poin, EXP, streak, target, misi kecil, diskon, dan aturan anti-curang
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  const CLOCK_BACKWARD_LIMIT_MS = 5 * 60 * 1000; // 5 menit
  const STORAGE_FAIL_MSG = 'Penyimpanan penuh atau gagal. Perubahan tidak tersimpan.';
  const CLOCK_TAMPER_MSG =
    'Jam perangkat tampak mundur. Aksi poin ditunda sampai waktu kembali normal.';
  const DUPLICATE_NAME_MSG =
    'Nama ini sudah dipakai (atau masih menunggu dihapus sampai besok).';
  const TARGET_NO_DAILY_MSG =
    'Buat minimal 1 misi harian dan tunggu sampai besok sebelum membuat target.';

  const MISSION_TYPE_LABELS = {
    daily: 'Misi Harian',
    weekly: 'Misi Mingguan',
    once: 'Misi Sekali Saja'
  };

  function generateId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function normalizeName(name) {
    return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function isDuplicateName(items, candidateName, excludeId) {
    const target = normalizeName(candidateName);
    if (!target || !Array.isArray(items)) return false;
    return items.some((item) => {
      if (excludeId && item.id === excludeId) return false;
      const itemName = item.title !== undefined ? item.title : item.name;
      return normalizeName(itemName) === target;
    });
  }

  function isClockTampered(state) {
    const s = state || SUD.Storage.load();
    const hwm = s && s.meta ? Number(s.meta.highWaterMark || 0) : 0;
    if (!hwm) return false;
    return hwm - Date.now() > CLOCK_BACKWARD_LIMIT_MS;
  }

  function syncPeriodResets() {
    const state = SUD.Storage.load();
    if (isClockTampered(state)) {
      return false;
    }

    const now = Date.now();
    const todayKey = SUD.DateUtil.getLocalDateKey(now);
    const weekKey = SUD.DateUtil.getLocalWeekKey(now);
    let needsSave = false;
    let visibleChange = false;

    state.meta = state.meta || {};
    if (now > (state.meta.highWaterMark || 0)) {
      state.meta.highWaterMark = now;
      needsSave = true;
    }

    if (Array.isArray(state.missions)) {
      const beforeLen = state.missions.length;
      state.missions = state.missions.filter(
        (m) => !(m.pendingDeleteOn && todayKey >= m.pendingDeleteOn)
      );
      if (state.missions.length !== beforeLen) {
        needsSave = true;
        visibleChange = true;
      }

      state.missions.forEach((m) => {
        if (m.pendingChanges && m.pendingChanges.applyOn && todayKey >= m.pendingChanges.applyOn) {
          if (typeof m.pendingChanges.points === 'number') {
            m.points = m.pendingChanges.points;
          }
          if (m.pendingChanges.type) {
            const newType = m.pendingChanges.type;
            m.type = newType;
            if (newType === 'daily') {
              const completedDay = m.completedAt
                ? SUD.DateUtil.getLocalDateKey(m.completedAt)
                : null;
              m.lastCompletedPeriod = completedDay === todayKey ? todayKey : null;
              m.completed = false;
            } else if (newType === 'weekly') {
              const completedWeek = m.completedAt
                ? SUD.DateUtil.getLocalWeekKey(m.completedAt)
                : null;
              m.lastCompletedPeriod = completedWeek === weekKey ? weekKey : null;
              m.completed = false;
            } else {
              const completedDay = m.completedAt
                ? SUD.DateUtil.getLocalDateKey(m.completedAt)
                : null;
              m.completed = completedDay === todayKey;
              m.lastCompletedPeriod = m.completed ? 'once' : null;
            }
          }
          m.pendingChanges = null;
          needsSave = true;
          visibleChange = true;
        }
      });
    }

    if (Array.isArray(state.rewards)) {
      const removedRewardIds = new Set();
      const remainingRewards = [];
      state.rewards.forEach((r) => {
        if (r.pendingDeleteOn && todayKey >= r.pendingDeleteOn) {
          removedRewardIds.add(r.id);
        } else {
          remainingRewards.push(r);
        }
      });

      if (removedRewardIds.size > 0) {
        state.rewards = remainingRewards;
        needsSave = true;
        visibleChange = true;

        // Keluarkan hadiah yang terhapus dari daftar diskon
        if (Array.isArray(state.discounts)) {
          state.discounts.forEach((d) => {
            if (Array.isArray(d.rewardIds)) {
              d.rewardIds = d.rewardIds.filter((rid) => !removedRewardIds.has(rid));
            }
          });
          // Hapus diskon masa depan yang tidak memiliki hadiah lagi
          state.discounts = state.discounts.filter(
            (d) => d.date <= todayKey || (d.rewardIds && d.rewardIds.length > 0)
          );
        }
      }

      state.rewards.forEach((reward) => {
        if (
          reward.pendingChanges &&
          reward.pendingChanges.applyOn &&
          todayKey >= reward.pendingChanges.applyOn
        ) {
          if (typeof reward.pendingChanges.price === 'number') {
            reward.price = reward.pendingChanges.price;
          }
          if (typeof reward.pendingChanges.dailyStock === 'number') {
            reward.dailyStock = reward.pendingChanges.dailyStock;
          }
          reward.pendingChanges = null;
          needsSave = true;
          visibleChange = true;
        }

        if (reward.lastResetDate !== todayKey) {
          reward.usedToday = 0;
          reward.lastResetDate = todayKey;
          needsSave = true;
          visibleChange = true;
        }
      });
    }

    if (Array.isArray(state.targets)) {
      const beforeLen = state.targets.length;
      state.targets = state.targets.filter(
        (t) => !(t.pendingDeleteOn && todayKey >= t.pendingDeleteOn)
      );
      if (state.targets.length !== beforeLen) {
        needsSave = true;
        visibleChange = true;
      }

      state.targets.forEach((t) => {
        if (t.status === 'active' && t.endDate && todayKey > t.endDate) {
          t.status = 'failed';
          t.failedAt = now;
          needsSave = true;
          visibleChange = true;
        }
      });
    }

    if (
      state.settings &&
      state.settings.pendingMiniLimits &&
      state.settings.pendingMiniLimits.applyOn &&
      todayKey >= state.settings.pendingMiniLimits.applyOn
    ) {
      state.settings.miniLimitPerItem = state.settings.pendingMiniLimits.perItem;
      state.settings.miniLimitPerDay = state.settings.pendingMiniLimits.perDay;
      state.settings.pendingMiniLimits = null;
      needsSave = true;
      visibleChange = true;
    }

    if (state.meta.lastDailyCheck !== todayKey) {
      state.meta.lastDailyCheck = todayKey;
      needsSave = true;
      visibleChange = true;
    }

    if (state.meta.lastWeeklyCheck !== weekKey) {
      state.meta.lastWeeklyCheck = weekKey;
      needsSave = true;
      visibleChange = true;
    }

    if (needsSave) {
      SUD.Storage.save(state);
    }
    return visibleChange;
  }

  function isMissionCompleted(mission) {
    if (!mission) return false;
    if (mission.type === 'daily') {
      return mission.lastCompletedPeriod === SUD.DateUtil.getLocalDateKey();
    }
    if (mission.type === 'weekly') {
      return mission.lastCompletedPeriod === SUD.DateUtil.getLocalWeekKey();
    }
    if (mission.type === 'once') {
      return Boolean(mission.completed);
    }
    return false;
  }

  function getRemainingStock(reward) {
    const todayKey = SUD.DateUtil.getLocalDateKey();
    const used = reward.lastResetDate === todayKey ? reward.usedToday || 0 : 0;
    return Math.max(0, (reward.dailyStock || 0) - used);
  }

  function getEffectiveStreak(state) {
    const s = state || SUD.Storage.load();
    const streak = s.streak || { current: 0, best: 0, lastDate: null };
    const todayKey = SUD.DateUtil.getLocalDateKey();
    const yesterdayKey = SUD.DateUtil.getYesterdayDateKey();
    if (streak.lastDate === todayKey || streak.lastDate === yesterdayKey) {
      return streak.current || 0;
    }
    return 0;
  }

  function getNextMilestone(effectiveStreak) {
    if (effectiveStreak < 3) return 3;
    if (effectiveStreak < 7) return 7;
    if (effectiveStreak < 14) return 14;
    if (effectiveStreak < 30) return 30;
    return Math.floor(effectiveStreak / 30) * 30 + 30;
  }

  function isMilestoneDay(streakCount) {
    if (streakCount === 3 || streakCount === 7 || streakCount === 14) return true;
    return streakCount >= 30 && streakCount % 30 === 0;
  }

  function completeMission(missionId) {
    syncPeriodResets();
    const state = SUD.Storage.load();

    if (isClockTampered(state)) {
      return { ok: false, error: CLOCK_TAMPER_MSG };
    }

    const mission = state.missions.find((m) => m.id === missionId);
    if (!mission) {
      return { ok: false, error: 'Misi tidak ditemukan.' };
    }

    if (mission.pendingDeleteOn) {
      return { ok: false, error: 'Misi ini sedang menunggu dihapus.' };
    }

    if (isMissionCompleted(mission)) {
      return { ok: false, error: 'Misi ini sudah diselesaikan pada periode ini.' };
    }

    const now = Date.now();
    const todayKey = SUD.DateUtil.getLocalDateKey(now);
    const yesterdayKey = SUD.DateUtil.getYesterdayDateKey(now);
    const weekKey = SUD.DateUtil.getLocalWeekKey(now);

    const oldLevel = SUD.Exp.getLevelInfo(state.exp ? state.exp.total : 0).level;

    if (mission.type === 'daily') {
      mission.lastCompletedPeriod = todayKey;
    } else if (mission.type === 'weekly') {
      mission.lastCompletedPeriod = weekKey;
    } else {
      mission.completed = true;
      mission.lastCompletedPeriod = 'once';
    }
    mission.completedAt = new Date(now).toISOString();

    const earned = Math.max(1, parseInt(mission.points, 10) || 1);
    state.points.balance = Math.max(0, (state.points.balance || 0) + earned);
    state.stats.totalMissionsCompleted = (state.stats.totalMissionsCompleted || 0) + 1;

    if (!state.stats.activeDates.includes(todayKey)) {
      state.stats.activeDates.push(todayKey);
    }

    state.meta = state.meta || {};
    if (now > (state.meta.highWaterMark || 0)) {
      state.meta.highWaterMark = now;
    }

    state.transactions.unshift({
      id: generateId('tx'),
      direction: 'in',
      category: MISSION_TYPE_LABELS[mission.type] || 'Misi',
      title: mission.title,
      amount: earned,
      timestamp: now
    });

    const expAdded = SUD.Exp.addMissionExp(state, mission.type, todayKey);

    let streakAchieved = false;
    let streakCurrent = state.streak ? state.streak.current : 0;
    let milestoneReached = null;
    let milestoneBonusPoints = 0;
    let milestoneExp = 0;

    if (mission.type === 'daily') {
      const allDailyToday = state.missions.filter((m) => m.type === 'daily');
      const allDone =
        allDailyToday.length >= 1 && allDailyToday.every((m) => isMissionCompleted(m));

      if (allDone && state.streak.lastDate !== todayKey) {
        streakAchieved = true;
        if (state.streak.lastDate === yesterdayKey) {
          state.streak.current = (state.streak.current || 0) + 1;
        } else {
          state.streak.current = 1;
          state.streak.milestonesClaimed = [];
        }
        state.streak.best = Math.max(state.streak.best || 0, state.streak.current);
        state.streak.lastDate = todayKey;
        streakCurrent = state.streak.current;

        // Catat riwayat hari streak tercapai mulai versi 3.0
        state.history = state.history || { streakDays: [] };
        state.history.streakDays = Array.isArray(state.history.streakDays)
          ? state.history.streakDays
          : [];
        if (!state.history.streakDays.includes(todayKey)) {
          state.history.streakDays.push(todayKey);
        }

        SUD.Exp.addUncappedExp(state, 5);

        if (
          isMilestoneDay(streakCurrent) &&
          !state.streak.milestonesClaimed.includes(streakCurrent)
        ) {
          milestoneReached = streakCurrent;
          state.streak.milestonesClaimed.push(streakCurrent);

          const totalDailyPoints = allDailyToday.reduce(
            (sum, m) => sum + (parseInt(m.points, 10) || 0),
            0
          );
          const mult =
            streakCurrent === 3
              ? 0.5
              : streakCurrent === 7
              ? 1
              : streakCurrent === 14
              ? 2
              : 4;
          milestoneBonusPoints = Math.round(totalDailyPoints * mult);

          if (milestoneBonusPoints > 0) {
            state.points.balance += milestoneBonusPoints;
            state.transactions.unshift({
              id: generateId('tx'),
              direction: 'in',
              category: 'Bonus Streak',
              title: `Milestone Streak ${streakCurrent} Hari`,
              amount: milestoneBonusPoints,
              timestamp: now
            });
          }

          milestoneExp =
            streakCurrent === 3
              ? 20
              : streakCurrent === 7
              ? 50
              : streakCurrent === 14
              ? 100
              : 200;
          SUD.Exp.addUncappedExp(state, milestoneExp);
        }
      }
    }

    const levelInfo = SUD.Exp.getLevelInfo(state.exp.total);
    const leveledUp = levelInfo.level > oldLevel;
    const newlyUnlocked = SUD.Achievements ? SUD.Achievements.evaluate(state, now) : [];

    const saved = SUD.Storage.save(state);
    if (!saved) {
      return { ok: false, error: STORAGE_FAIL_MSG };
    }

    return {
      ok: true,
      pointsAdded: earned,
      expAdded,
      balance: state.points.balance,
      oldLevel,
      newLevel: levelInfo.level,
      leveledUp,
      levelInfo,
      streakAchieved,
      streakCurrent,
      milestoneReached,
      milestoneBonusPoints,
      milestoneExp,
      newlyUnlocked
    };
  }

  // --- Logika Diskon (Tahap 3) ---
  function getDiscountedPrice(originalPrice, percent) {
    const p = Math.max(1, parseInt(originalPrice, 10) || 1);
    const pct = Math.min(75, Math.max(1, parseInt(percent, 10) || 1));
    return Math.max(1, Math.ceil((p * (100 - pct)) / 100));
  }

  function getDiscountForDate(state, dateKey) {
    const s = state || SUD.Storage.load();
    return (s.discounts || []).find((d) => d && d.date === dateKey) || null;
  }

  function getDiscountsInWeek(state, weekKey) {
    const s = state || SUD.Storage.load();
    return (s.discounts || []).filter((d) => {
      if (!d || !d.date) return false;
      const parts = d.date.split('-');
      if (parts.length !== 3) return false;
      const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return SUD.DateUtil.getLocalWeekKey(dt) === weekKey;
    });
  }

  function getRewardPricingToday(state, reward) {
    const s = state || SUD.Storage.load();
    const todayKey = SUD.DateUtil.getLocalDateKey();
    const originalPrice = Math.max(1, parseInt(reward.price, 10) || 1);
    const discount = getDiscountForDate(s, todayKey);
    if (
      discount &&
      Array.isArray(discount.rewardIds) &&
      discount.rewardIds.includes(reward.id)
    ) {
      const finalPrice = getDiscountedPrice(originalPrice, discount.percent);
      return {
        originalPrice,
        finalPrice,
        percent: discount.percent,
        hasDiscount: true
      };
    }
    return {
      originalPrice,
      finalPrice: originalPrice,
      percent: 0,
      hasDiscount: false
    };
  }

  function createDiscount({ date, percent, rewardIds }) {
    syncPeriodResets();
    const state = SUD.Storage.load();

    if (isClockTampered(state)) {
      return { ok: false, error: CLOCK_TAMPER_MSG };
    }

    const todayKey = SUD.DateUtil.getLocalDateKey();
    const tomorrowKey = SUD.DateUtil.getTomorrowDateKey();
    const maxDateKey = SUD.DateUtil.addDaysToDateKey(todayKey, 90);

    if (!date || date < tomorrowKey || date > maxDateKey) {
      return {
        ok: false,
        error: 'Tanggal diskon harus besok hingga maksimal 90 hari ke depan.'
      };
    }

    const pct = Number(percent);
    if (!Number.isInteger(pct) || pct < 1 || pct > 75) {
      return { ok: false, error: 'Potongan diskon harus bilangan bulat 1–75%.' };
    }

    if (!Array.isArray(rewardIds) || rewardIds.length === 0) {
      return { ok: false, error: 'Pilih minimal 1 hadiah untuk didiskon.' };
    }

    const validRewardIds = rewardIds.filter((id) =>
      (state.rewards || []).some((r) => r.id === id && !r.pendingDeleteOn)
    );
    if (validRewardIds.length === 0) {
      return { ok: false, error: 'Hadiah yang dipilih tidak valid atau menunggu dihapus.' };
    }

    if (getDiscountForDate(state, date)) {
      return { ok: false, error: 'Sudah ada diskon pada tanggal tersebut.' };
    }

    const parts = date.split('-');
    const targetDt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    const weekKey = SUD.DateUtil.getLocalWeekKey(targetDt);
    if (getDiscountsInWeek(state, weekKey).length >= 2) {
      return {
        ok: false,
        error: 'Maksimal 2 hari diskon per minggu (Senin–Minggu).'
      };
    }

    state.discounts = Array.isArray(state.discounts) ? state.discounts : [];
    state.discounts.push({
      id: generateId('dc'),
      date,
      percent: pct,
      rewardIds: validRewardIds,
      createdAt: Date.now()
    });

    const saved = SUD.Storage.save(state);
    if (!saved) return { ok: false, error: STORAGE_FAIL_MSG };
    return { ok: true };
  }

  function cancelDiscount(discountId) {
    syncPeriodResets();
    const state = SUD.Storage.load();

    if (isClockTampered(state)) {
      return { ok: false, error: CLOCK_TAMPER_MSG };
    }

    const tomorrowKey = SUD.DateUtil.getTomorrowDateKey();
    const disc = (state.discounts || []).find((d) => d.id === discountId);
    if (!disc) {
      return { ok: false, error: 'Diskon tidak ditemukan.' };
    }

    if (disc.date < tomorrowKey) {
      return {
        ok: false,
        error: 'Diskon hari ini atau yang sudah lewat tidak dapat dibatalkan.'
      };
    }

    state.discounts = state.discounts.filter((d) => d.id !== discountId);
    const saved = SUD.Storage.save(state);
    if (!saved) return { ok: false, error: STORAGE_FAIL_MSG };
    return { ok: true };
  }

  function redeemReward(rewardId, expectedPrice) {
    syncPeriodResets();
    const state = SUD.Storage.load();

    if (isClockTampered(state)) {
      return { ok: false, error: CLOCK_TAMPER_MSG };
    }

    const reward = state.rewards.find((r) => r.id === rewardId);
    if (!reward) {
      return { ok: false, error: 'Hadiah tidak ditemukan.' };
    }

    if (reward.pendingDeleteOn) {
      return { ok: false, error: 'Hadiah ini sedang menunggu dihapus.' };
    }

    const pricing = getRewardPricingToday(state, reward);
    if (typeof expectedPrice === 'number' && pricing.finalPrice !== expectedPrice) {
      return {
        ok: false,
        error: 'Harga hadiah baru saja berubah. Silakan ulangi penukaran.'
      };
    }

    const remaining = getRemainingStock(reward);
    if (remaining <= 0) {
      return { ok: false, error: 'Stok hadiah hari ini sudah habis.' };
    }

    const price = pricing.finalPrice;
    const currentBalance = Math.max(0, state.points.balance || 0);
    if (currentBalance < price) {
      return { ok: false, error: 'Poin tidak cukup untuk menukar hadiah ini.' };
    }

    const now = Date.now();
    const todayKey = SUD.DateUtil.getLocalDateKey(now);
    state.points.balance = currentBalance - price;
    reward.lastResetDate = todayKey;
    reward.usedToday = (reward.usedToday || 0) + 1;
    state.stats.totalRewardsRedeemed = (state.stats.totalRewardsRedeemed || 0) + 1;

    state.meta = state.meta || {};
    if (now > (state.meta.highWaterMark || 0)) {
      state.meta.highWaterMark = now;
    }

    state.myRewards.unshift({
      id: generateId('mr'),
      rewardId: reward.id,
      name: reward.name,
      price: price,
      redeemedAt: now,
      used: false,
      usedAt: null
    });

    state.transactions.unshift({
      id: generateId('tx'),
      direction: 'out',
      category: 'Tukar Hadiah',
      title: reward.name,
      amount: price,
      timestamp: now
    });

    const newlyUnlocked = SUD.Achievements ? SUD.Achievements.evaluate(state, now) : [];

    const saved = SUD.Storage.save(state);
    if (!saved) {
      return { ok: false, error: STORAGE_FAIL_MSG };
    }

    return {
      ok: true,
      paidPrice: price,
      balance: state.points.balance,
      newlyUnlocked
    };
  }

  function markMyRewardUsed(myRewardId) {
    const res = SUD.Storage.update((state) => {
      const entry = state.myRewards.find((item) => item.id === myRewardId);
      if (!entry) return { ok: false, error: 'Hadiah tidak ditemukan.' };
      if (entry.used) return { ok: false, error: 'Hadiah ini sudah ditandai terpakai.' };
      entry.used = true;
      entry.usedAt = Date.now();
      return { ok: true };
    });

    if (res.result && !res.result.ok) {
      return res.result;
    }
    if (!res.ok) {
      return { ok: false, error: STORAGE_FAIL_MSG };
    }
    return { ok: true };
  }

  // --- Logika Target ---
  function getEligibleDailyPointsForTarget(state) {
    const s = state || SUD.Storage.load();
    const todayKey = SUD.DateUtil.getLocalDateKey();
    const eligible = (s.missions || []).filter((m) => {
      if (m.type !== 'daily' || m.pendingDeleteOn || !m.createdAt) return false;
      const createdDay = SUD.DateUtil.getLocalDateKey(m.createdAt);
      return createdDay < todayKey;
    });
    const totalDailyPoints = eligible.reduce(
      (sum, m) => sum + (parseInt(m.points, 10) || 0),
      0
    );
    return { eligibleCount: eligible.length, totalDailyPoints };
  }

  function getTargetBonusMax(totalDailyPoints, durationDays) {
    const dur = Math.max(3, parseInt(durationDays, 10) || 3);
    return Math.max(1, Math.floor(0.5 * totalDailyPoints * dur));
  }

  function getDailyTargetMax(target) {
    return Math.max(1, Math.ceil((target.targetValue / target.durationDays) * 2));
  }

  function getRemainingTargetProgressToday(target) {
    const todayKey = SUD.DateUtil.getLocalDateKey();
    const dailyMax = getDailyTargetMax(target);
    const used = target.lastProgressDate === todayKey ? target.progressToday || 0 : 0;
    return Math.max(0, dailyMax - used);
  }

  function getTargetDaysLeft(target) {
    const todayKey = SUD.DateUtil.getLocalDateKey();
    return Math.max(0, SUD.DateUtil.diffDaysBetweenKeys(todayKey, target.endDate) + 1);
  }

  function createTarget(payload) {
    syncPeriodResets();
    const state = SUD.Storage.load();
    if (isClockTampered(state)) {
      return { ok: false, error: CLOCK_TAMPER_MSG };
    }

    const { eligibleCount, totalDailyPoints } = getEligibleDailyPointsForTarget(state);
    if (eligibleCount < 1) {
      return { ok: false, error: TARGET_NO_DAILY_MSG };
    }

    const activeTargets = (state.targets || []).filter((t) => t.status === 'active');
    if (activeTargets.length >= 5) {
      return { ok: false, error: 'Maksimal 5 target aktif sekaligus.' };
    }

    if (isDuplicateName(activeTargets, payload.name, null)) {
      return { ok: false, error: DUPLICATE_NAME_MSG };
    }

    const dur = Number(payload.durationDays);
    if (!Number.isInteger(dur) || dur < 3 || dur > 90) {
      return { ok: false, error: 'Durasi target harus antara 3 sampai 90 hari.' };
    }

    const val = Number(payload.targetValue);
    if (!Number.isInteger(val) || val < dur) {
      return {
        ok: false,
        error: `Jumlah target minimal sama dengan durasi (${dur}).`
      };
    }

    const maxBonus = getTargetBonusMax(totalDailyPoints, dur);
    const bonus = Number(payload.bonusPoints);
    if (!Number.isInteger(bonus) || bonus < 1 || bonus > maxBonus) {
      return {
        ok: false,
        error: `Bonus poin harus antara 1 sampai ${maxBonus} poin.`
      };
    }

    const now = Date.now();
    const todayKey = SUD.DateUtil.getLocalDateKey(now);
    const endDate = SUD.DateUtil.addDaysToDateKey(todayKey, dur - 1);

    state.targets.unshift({
      id: generateId('tg'),
      name: payload.name,
      targetValue: val,
      unit: payload.unit,
      durationDays: dur,
      bonusPoints: bonus,
      currentProgress: 0,
      progressToday: 0,
      lastProgressDate: todayKey,
      status: 'active',
      startDate: todayKey,
      endDate,
      pendingDeleteOn: null,
      logs: [],
      createdAt: now,
      completedAt: null,
      failedAt: null
    });

    const saved = SUD.Storage.save(state);
    if (!saved) return { ok: false, error: STORAGE_FAIL_MSG };
    return { ok: true };
  }

  function addTargetProgress(targetId, amount) {
    syncPeriodResets();
    const state = SUD.Storage.load();

    if (isClockTampered(state)) {
      return { ok: false, error: CLOCK_TAMPER_MSG };
    }

    const target = (state.targets || []).find((t) => t.id === targetId);
    if (!target) return { ok: false, error: 'Target tidak ditemukan.' };
    if (target.status !== 'active') return { ok: false, error: 'Target sudah tidak aktif.' };
    if (target.pendingDeleteOn) return { ok: false, error: 'Target sedang menunggu dihapus.' };

    const remainingToday = getRemainingTargetProgressToday(target);
    if (remainingToday <= 0) {
      return { ok: false, error: 'Jatah progres target hari ini sudah habis.' };
    }
    if (!Number.isInteger(amount) || amount < 1) {
      return { ok: false, error: 'Jumlah progres harus bilangan bulat minimal 1.' };
    }
    if (amount > remainingToday) {
      return {
        ok: false,
        error: `Maksimal progres yang tersisa hari ini adalah ${remainingToday} ${target.unit}.`
      };
    }

    const now = Date.now();
    const todayKey = SUD.DateUtil.getLocalDateKey(now);
    const oldLevel = SUD.Exp.getLevelInfo(state.exp ? state.exp.total : 0).level;

    if (target.lastProgressDate !== todayKey) {
      target.lastProgressDate = todayKey;
      target.progressToday = 0;
    }
    target.progressToday += amount;
    target.currentProgress = Math.min(target.targetValue, target.currentProgress + amount);
    target.logs = Array.isArray(target.logs) ? target.logs : [];
    target.logs.unshift({ date: todayKey, amount, timestamp: now });

    if (now > (state.meta.highWaterMark || 0)) {
      state.meta.highWaterMark = now;
    }

    let targetCompleted = false;
    if (target.currentProgress >= target.targetValue) {
      targetCompleted = true;
      target.status = 'completed';
      target.completedAt = now;

      state.points.balance = Math.max(0, (state.points.balance || 0) + target.bonusPoints);
      state.transactions.unshift({
        id: generateId('tx'),
        direction: 'in',
        category: 'Bonus Target',
        title: target.name,
        amount: target.bonusPoints,
        timestamp: now
      });

      SUD.Exp.addUncappedExp(state, 100);
    }

    const levelInfo = SUD.Exp.getLevelInfo(state.exp.total);
    const leveledUp = levelInfo.level > oldLevel;
    const newlyUnlocked = SUD.Achievements ? SUD.Achievements.evaluate(state, now) : [];

    const saved = SUD.Storage.save(state);
    if (!saved) return { ok: false, error: STORAGE_FAIL_MSG };

    return {
      ok: true,
      targetCompleted,
      bonusPoints: targetCompleted ? target.bonusPoints : 0,
      expAdded: targetCompleted ? 100 : 0,
      leveledUp,
      oldLevel,
      newLevel: levelInfo.level,
      levelInfo,
      newlyUnlocked
    };
  }

  // --- Logika Misi Kecil ---
  function canDoMiniMission(state) {
    const s = state || SUD.Storage.load();
    const allDaily = (s.missions || []).filter((m) => m.type === 'daily');
    return allDaily.length >= 1 && allDaily.every((m) => isMissionCompleted(m));
  }

  function getMiniMissionTodayStatus(state) {
    const s = state || SUD.Storage.load();
    const todayKey = SUD.DateUtil.getLocalDateKey();
    const todayLogs = (s.miniMissions || []).filter((item) => item.date === todayKey);
    const limitPerItem = (s.settings && s.settings.miniLimitPerItem) || 10;
    const limitPerDay = (s.settings && s.settings.miniLimitPerDay) || 50;
    const pointsUsedToday = todayLogs.reduce((sum, item) => sum + (item.points || 0), 0);
    const countToday = todayLogs.length;

    return {
      todayLogs,
      limitPerItem,
      limitPerDay,
      maxCountPerDay: 5,
      countToday,
      remainingCount: Math.max(0, 5 - countToday),
      pointsUsedToday,
      remainingPoints: Math.max(0, limitPerDay - pointsUsedToday)
    };
  }

  function recordMiniMission({ title, points }) {
    syncPeriodResets();
    const state = SUD.Storage.load();

    if (isClockTampered(state)) {
      return { ok: false, error: CLOCK_TAMPER_MSG };
    }

    if (!canDoMiniMission(state)) {
      return {
        ok: false,
        error: 'Selesaikan semua misi harian utama terlebih dahulu.'
      };
    }

    const status = getMiniMissionTodayStatus(state);
    if (status.remainingCount <= 0) {
      return { ok: false, error: 'Batas 5 misi kecil per hari sudah tercapai.' };
    }

    if (isDuplicateName(status.todayLogs, title, null)) {
      return {
        ok: false,
        error: 'Misi kecil dengan nama yang sama sudah dicatat hari ini.'
      };
    }

    if (!Number.isInteger(points) || points < 1 || points > status.limitPerItem) {
      return {
        ok: false,
        error: `Poin misi kecil harus antara 1 sampai ${status.limitPerItem}.`
      };
    }

    if (points > status.remainingPoints) {
      return {
        ok: false,
        error: `Sisa jatah poin misi kecil hari ini tinggal ${status.remainingPoints} poin.`
      };
    }

    const now = Date.now();
    const todayKey = SUD.DateUtil.getLocalDateKey(now);

    state.miniMissions.unshift({
      id: generateId('mm'),
      title,
      points,
      date: todayKey,
      createdAt: now
    });

    state.points.balance = Math.max(0, (state.points.balance || 0) + points);
    state.transactions.unshift({
      id: generateId('tx'),
      direction: 'in',
      category: 'Misi Kecil',
      title,
      amount: points,
      timestamp: now
    });

    if (now > (state.meta.highWaterMark || 0)) {
      state.meta.highWaterMark = now;
    }

    const newlyUnlocked = SUD.Achievements ? SUD.Achievements.evaluate(state, now) : [];

    const saved = SUD.Storage.save(state);
    if (!saved) return { ok: false, error: STORAGE_FAIL_MSG };

    return { ok: true, pointsAdded: points, newlyUnlocked };
  }

  SUD.Points = {
    MISSION_TYPE_LABELS,
    STORAGE_FAIL_MSG,
    CLOCK_TAMPER_MSG,
    DUPLICATE_NAME_MSG,
    TARGET_NO_DAILY_MSG,
    generateId,
    normalizeName,
    isDuplicateName,
    isClockTampered,
    syncPeriodResets,
    isMissionCompleted,
    getRemainingStock,
    getEffectiveStreak,
    getNextMilestone,
    completeMission,
    getDiscountedPrice,
    getDiscountForDate,
    getDiscountsInWeek,
    getRewardPricingToday,
    createDiscount,
    cancelDiscount,
    redeemReward,
    markMyRewardUsed,
    getEligibleDailyPointsForTarget,
    getTargetBonusMax,
    getDailyTargetMax,
    getRemainingTargetProgressToday,
    getTargetDaysLeft,
    createTarget,
    addTargetProgress,
    canDoMiniMission,
    getMiniMissionTodayStatus,
    recordMiniMission
  };
})(window);
