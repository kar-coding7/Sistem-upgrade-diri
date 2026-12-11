// Modul perhitungan EXP dan Level
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  const DAILY_MISSION_EXP_CAP = 100;
  const MISSION_EXP_MAP = {
    daily: 10,
    weekly: 30,
    once: 20
  };

  /**
   * EXP kumulatif untuk mencapai level n:
   * 100*(n-1) + 25*(n-1)*(n-2). Level 1 dimulai dari 0 EXP.
   */
  function expForLevel(n) {
    if (n <= 1) return 0;
    return 100 * (n - 1) + 25 * (n - 1) * (n - 2);
  }

  function getTitleForLevel(level) {
    if (level >= 30) return 'Master';
    if (level >= 20) return 'Ahli';
    if (level >= 10) return 'Disiplin';
    if (level >= 5) return 'Pejuang';
    return 'Pemula';
  }

  function getLevelInfo(totalExp) {
    const exp = Math.max(0, parseInt(totalExp, 10) || 0);
    let level = 1;
    while (exp >= expForLevel(level + 1)) {
      level += 1;
    }
    const currentLevelExp = expForLevel(level);
    const nextLevelExp = expForLevel(level + 1);
    const progressExp = exp - currentLevelExp;
    const neededExp = Math.max(1, nextLevelExp - currentLevelExp);
    const progressPercent = Math.min(100, Math.round((progressExp / neededExp) * 100));

    return {
      level,
      title: getTitleForLevel(level),
      totalExp: exp,
      currentLevelExp,
      nextLevelExp,
      progressExp,
      neededExp,
      progressPercent
    };
  }

  function getRemainingDailyMissionExp(state, todayKey) {
    const key = todayKey || SUD.DateUtil.getLocalDateKey();
    const expState = state.exp || { total: 0, dailyMissionExp: 0, dailyMissionExpDate: key };
    const usedToday = expState.dailyMissionExpDate === key ? expState.dailyMissionExp || 0 : 0;
    return Math.max(0, DAILY_MISSION_EXP_CAP - usedToday);
  }

  /**
   * Menambah EXP dari penyelesaian misi utama (dibatasi maksimal 100 EXP/hari).
   */
  function addMissionExp(state, missionType, todayKey) {
    const key = todayKey || SUD.DateUtil.getLocalDateKey();
    state.exp = state.exp || { total: 0, dailyMissionExp: 0, dailyMissionExpDate: key };
    if (state.exp.dailyMissionExpDate !== key) {
      state.exp.dailyMissionExpDate = key;
      state.exp.dailyMissionExp = 0;
    }

    const baseAmount = MISSION_EXP_MAP[missionType] || 0;
    const remaining = Math.max(0, DAILY_MISSION_EXP_CAP - state.exp.dailyMissionExp);
    const added = Math.min(baseAmount, remaining);

    state.exp.dailyMissionExp += added;
    state.exp.total = Math.max(0, (state.exp.total || 0) + added);
    return added;
  }

  /**
   * Menambah EXP di luar batas harian (hari streak, milestone streak, target selesai).
   */
  function addUncappedExp(state, amount) {
    const val = Math.max(0, parseInt(amount, 10) || 0);
    state.exp = state.exp || { total: 0, dailyMissionExp: 0, dailyMissionExpDate: SUD.DateUtil.getLocalDateKey() };
    state.exp.total = Math.max(0, (state.exp.total || 0) + val);
    return val;
  }

  SUD.Exp = {
    DAILY_MISSION_EXP_CAP,
    MISSION_EXP_MAP,
    expForLevel,
    getTitleForLevel,
    getLevelInfo,
    getRemainingDailyMissionExp,
    addMissionExp,
    addUncappedExp
  };
})(window);
