// Halaman Beranda: Sapaan + Lencana Level, Total Poin, Kartu Streak, Target Aktif (maks 3), dan Misi Hari Ini
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  function render(container, navigate) {
    const state = SUD.Storage.load();
    const { profile, points, missions } = state;
    const greeting = SUD.DateUtil.getGreetingByHour();
    const levelInfo = SUD.Exp.getLevelInfo(state.exp ? state.exp.total : 0);

    const effectiveStreak = SUD.Points.getEffectiveStreak(state);
    const bestStreak = (state.streak && state.streak.best) || 0;
    const nextMilestone = SUD.Points.getNextMilestone(effectiveStreak);

    const activeTargets = (state.targets || [])
      .filter((t) => t.status === 'active' && !t.pendingDeleteOn)
      .slice(0, 3);

    const dailyMissions = missions.filter(
      (m) => m.type === 'daily' && !m.pendingDeleteOn
    );
    const completedDailyCount = dailyMissions.filter((m) =>
      SUD.Points.isMissionCompleted(m)
    ).length;
    const pendingDaily = dailyMissions.filter(
      (m) => !SUD.Points.isMissionCompleted(m)
    );

    let targetsSectionHtml = '';
    if (activeTargets.length > 0) {
      targetsSectionHtml = `
        <div class="section-header">
          <h2 class="section-title">Target Aktif</h2>
          <span class="section-badge">${activeTargets.length}</span>
        </div>
        <div class="item-list" style="margin-bottom:6px;">
          ${activeTargets
            .map((t) => {
              const pct = Math.min(100, Math.round((t.currentProgress / t.targetValue) * 100));
              const daysLeft = SUD.Points.getTargetDaysLeft(t);
              return `
                <div class="card" style="margin-bottom:0;padding:12px 14px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                    <span style="font-weight:700;font-size:14px;">${SUD.UI.escapeHtml(t.name)}</span>
                    <span style="font-size:12px;color:var(--text-secondary);">Sisa ${daysLeft} hari</span>
                  </div>
                  <div style="font-size:12px;color:var(--text-secondary);margin-bottom:5px;">
                    ${t.currentProgress}/${t.targetValue} ${SUD.UI.escapeHtml(t.unit)} (${pct}%)
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill" style="width:${pct}%"></div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }

    let dailySectionHtml = '';
    if (dailyMissions.length === 0) {
      dailySectionHtml = `
        <div class="empty-state">
          <div class="empty-icon">${SUD.Icons.render('missionCheck', 'svg-icon-lg')}</div>
          <h3 class="empty-title">Belum ada misi harian</h3>
          <p class="empty-desc">Tambahkan misi harian pertamamu untuk mulai mengumpulkan poin setiap hari.</p>
          <button type="button" class="btn btn-primary btn-sm" id="home-go-missions">
            ${SUD.Icons.render('plus', 'svg-icon-sm')}
            <span>Buat Misi Harian</span>
          </button>
        </div>
      `;
    } else if (pendingDaily.length === 0) {
      dailySectionHtml = `
        <div class="empty-state">
          <div class="empty-icon">${SUD.Icons.render('trophy', 'svg-icon-lg')}</div>
          <h3 class="empty-title">Semua misi hari ini selesai</h3>
          <p class="empty-desc">Kamu sudah menyelesaikan ${completedDailyCount} dari ${dailyMissions.length} misi harian hari ini.</p>
        </div>
      `;
    } else {
      dailySectionHtml = `
        <div class="item-list">
          ${pendingDaily
            .map(
              (m) => `
            <div class="item-card">
              <div class="item-card-top">
                <div style="min-width:0;flex:1;">
                  <h4 class="item-title">${SUD.UI.escapeHtml(m.title)}</h4>
                  <div class="item-meta">
                    <span class="points-pill">
                      ${SUD.Icons.render('starCoin', 'svg-icon-sm')}
                      +${m.points} poin
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-complete-id="${SUD.UI.escapeHtml(m.id)}"
                >
                  ${SUD.Icons.render('check', 'svg-icon-sm')}
                  <span>Selesai</span>
                </button>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    }

    container.innerHTML = `
      <div class="greeting-card">
        ${SUD.UI.renderAvatarHtml(profile.avatarBase64)}
        <div class="greeting-text">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <h1 class="greeting-name">${SUD.UI.escapeHtml(greeting)}, ${SUD.UI.escapeHtml(profile.name)}</h1>
            <span class="level-pill">
              ${SUD.Icons.render('levelStar', 'svg-icon-sm')}
              Lv. ${levelInfo.level} &middot; ${SUD.UI.escapeHtml(levelInfo.title)}
            </span>
          </div>
          <p class="greeting-goal">${SUD.UI.escapeHtml(profile.goal)}</p>
        </div>
      </div>

      <section class="card card-gold" aria-label="Total Poin">
        <div class="card-gold-label">
          <span style="color:var(--gold-400);display:flex;">${SUD.Icons.render('starCoin', 'svg-icon-sm')}</span>
          <span>Total Poin</span>
        </div>
        <div class="points-value-lg">
          <span>${points.balance.toLocaleString('id-ID')}</span>
          <span class="points-unit">Poin</span>
        </div>
      </section>

      <section class="card streak-card" aria-label="Streak Harian">
        <div class="streak-main">
          <div class="streak-icon-box">${SUD.Icons.render('flame', 'svg-icon-lg')}</div>
          <div>
            <div class="streak-number">${effectiveStreak} Hari Streak</div>
            <div class="streak-sub">Terbaik: ${bestStreak} hari &middot; Milestone berikutnya: ${nextMilestone} hari</div>
          </div>
        </div>
      </section>

      ${targetsSectionHtml}

      <div class="section-header">
        <h2 class="section-title">Misi Hari Ini</h2>
        <span class="section-badge">${completedDailyCount}/${dailyMissions.length} selesai</span>
      </div>

      ${dailySectionHtml}
    `;

    const goMissionsBtn = document.getElementById('home-go-missions');
    if (goMissionsBtn) {
      goMissionsBtn.addEventListener('click', () => navigate('missions'));
    }

    container.querySelectorAll('[data-complete-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const missionId = btn.getAttribute('data-complete-id');
        const res = SUD.Points.completeMission(missionId);
        if (!res.ok) {
          SUD.Sound.playError();
          SUD.UI.showToast(res.error, 'error');
          return;
        }

        if (res.milestoneReached) {
          SUD.Sound.playMilestoneOrTarget();
          SUD.UI.showToast(
            `Milestone ${res.milestoneReached} hari! +${res.milestoneBonusPoints} poin bonus`,
            'success'
          );
        } else {
          SUD.Sound.playMissionComplete();
          SUD.UI.showToast(
            `Misi selesai! +${res.pointsAdded} poin & +${res.expAdded} EXP`,
            'success'
          );
        }

        SUD.UI.showAchievementToast(res.newlyUnlocked);
        if (res.leveledUp) {
          SUD.UI.showLevelUpDialog(res.levelInfo);
        }
        render(container, navigate);
      });
    });
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.Home = { render };
})(window);
