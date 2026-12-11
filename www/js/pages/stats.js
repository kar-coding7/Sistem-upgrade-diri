// Halaman Statistik Lengkap (diakses dari Profil): Ringkasan progres & grafik batang 7 hari terakhir
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  function getLast7DaysData(transactions) {
    const todayKey = SUD.DateUtil.getLocalDateKey();
    const days = [];
    const totalsByKey = {};

    (transactions || []).forEach((tx) => {
      if (!tx || tx.direction !== 'in') return;
      const key = SUD.DateUtil.getLocalDateKey(tx.timestamp);
      totalsByKey[key] = (totalsByKey[key] || 0) + (tx.amount || 0);
    });

    for (let i = -6; i <= 0; i += 1) {
      const key = SUD.DateUtil.addDaysToDateKey(todayKey, i);
      const parts = key.split('-');
      const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      days.push({
        key,
        label: HARI_PENDEK[dt.getDay()],
        points: totalsByKey[key] || 0
      });
    }

    return days;
  }

  function render(container, onBack) {
    const state = SUD.Storage.load();
    const stats = state.stats || {};
    const transactions = state.transactions || [];
    const targets = state.targets || [];
    const levelInfo = SUD.Exp.getLevelInfo(state.exp ? state.exp.total : 0);
    const currentStreak = SUD.Points.getEffectiveStreak(state);
    const bestStreak = (state.streak && state.streak.best) || 0;
    const activeDays = Array.isArray(stats.activeDates) ? stats.activeDates.length : 0;

    let totalPointsEarned = 0;
    let totalPointsSpent = 0;
    transactions.forEach((tx) => {
      if (!tx) return;
      if (tx.direction === 'in') totalPointsEarned += tx.amount || 0;
      else if (tx.direction === 'out') totalPointsSpent += tx.amount || 0;
    });

    const targetsCompleted = targets.filter((t) => t.status === 'completed').length;
    const targetsFailed = targets.filter((t) => t.status === 'failed').length;

    const chartDays = getLast7DaysData(transactions);
    const maxChartVal = Math.max(1, ...chartDays.map((d) => d.points));

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Statistik Lengkap</h1>
          <p class="page-subtitle">Ringkasan perjalanan & grafik 7 hari terakhir</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="stats-back-btn">
          Kembali
        </button>
      </div>

      <section class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <span style="font-weight:700;font-size:14.5px;">Poin Didapat (7 Hari Terakhir)</span>
          <span style="color:var(--green-400);display:flex;">${SUD.Icons.render('chart', 'svg-icon-sm')}</span>
        </div>
        <div class="chart-bars">
          ${chartDays
            .map((d) => {
              const heightPct = d.points > 0 ? Math.max(8, Math.round((d.points / maxChartVal) * 100)) : 4;
              return `
                <div class="chart-col">
                  <span class="chart-val">${d.points > 0 ? d.points : '0'}</span>
                  <div class="chart-bar" style="height:${heightPct}%;"></div>
                  <span class="chart-lbl">${d.label}</span>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>

      <div class="stats-grid" style="grid-template-columns:repeat(2,1fr);">
        <div class="stat-box">
          <div class="stat-value" style="color:var(--gold-400);">${totalPointsEarned.toLocaleString('id-ID')}</div>
          <div class="stat-label">Total Poin Didapat</div>
        </div>
        <div class="stat-box">
          <div class="stat-value" style="color:var(--red-400);">${totalPointsSpent.toLocaleString('id-ID')}</div>
          <div class="stat-label">Total Poin Dipakai</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${stats.totalMissionsCompleted || 0}</div>
          <div class="stat-label">Misi Selesai</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${stats.totalRewardsRedeemed || 0}</div>
          <div class="stat-label">Hadiah Ditukar</div>
        </div>
        <div class="stat-box">
          <div class="stat-value" style="color:var(--gold-400);">${currentStreak} hari</div>
          <div class="stat-label">Streak Sekarang</div>
        </div>
        <div class="stat-box">
          <div class="stat-value" style="color:var(--gold-400);">${bestStreak} hari</div>
          <div class="stat-label">Streak Terbaik</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${targetsCompleted}</div>
          <div class="stat-label">Target Selesai</div>
        </div>
        <div class="stat-box">
          <div class="stat-value" style="color:var(--red-400);">${targetsFailed}</div>
          <div class="stat-label">Target Gagal</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">Lv. ${levelInfo.level}</div>
          <div class="stat-label">${levelInfo.totalExp.toLocaleString('id-ID')} EXP</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${activeDays}</div>
          <div class="stat-label">Hari Aktif</div>
        </div>
      </div>
    `;

    document.getElementById('stats-back-btn').addEventListener('click', () => {
      if (typeof onBack === 'function') onBack();
    });
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.Stats = { render };
})(window);
