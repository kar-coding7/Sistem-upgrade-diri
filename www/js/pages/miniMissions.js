// Bagian Misi Kecil di halaman Misi: Tugas tambahan setelah semua misi harian utama selesai
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  function renderSection(container, onRefresh) {
    const state = SUD.Storage.load();
    const unlocked = SUD.Points.canDoMiniMission(state);
    const status = SUD.Points.getMiniMissionTodayStatus(state);

    let gateHtml = '';
    if (!unlocked) {
      gateHtml = `
        <div class="info-banner" style="background:var(--red-soft);border-color:var(--red-border);color:#fecaca;">
          ${SUD.Icons.render('info', 'svg-icon-sm')}
          <span>Selesaikan semua misi harian utama hari ini (minimal 1 misi harian, termasuk yang menunggu dihapus) untuk membuka Misi Kecil.</span>
        </div>
      `;
    }

    container.innerHTML = `
      ${gateHtml}

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="font-size:13px;font-weight:700;color:var(--text-primary);">Sisa Jatah Hari Ini</span>
          <span class="section-badge">${status.remainingCount}/${status.maxCountPerDay} tugas</span>
        </div>
        <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:12px;">
          Sisa poin harian: <strong style="color:var(--gold-400);">${status.remainingPoints}/${status.limitPerDay} poin</strong>
          &middot; Maks per misi: <strong>${status.limitPerItem} poin</strong>
        </div>

        <form id="mini-mission-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="mm-title">Nama Tugas Tambahan *</label>
            <input type="text" id="mm-title" class="form-input" placeholder="Contoh: Merapikan meja kerja" maxlength="60" ${
              !unlocked ? 'disabled' : ''
            } required />
            <p id="mm-title-err" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label" for="mm-points">Poin (1–${status.limitPerItem}) *</label>
            <input type="number" id="mm-points" class="form-input" min="1" max="${status.limitPerItem}" step="1" placeholder="Contoh: 5" ${
              !unlocked ? 'disabled' : ''
            } required />
            <p id="mm-points-err" class="form-error hidden"></p>
          </div>

          <button type="submit" class="btn btn-primary btn-block" ${!unlocked ? 'disabled' : ''}>
            ${SUD.Icons.render('check', 'svg-icon-sm')}
            <span>Catat Misi Kecil (0 EXP)</span>
          </button>
        </form>
      </div>

      <div class="section-header">
        <h2 class="section-title">Catatan Hari Ini</h2>
        <span class="section-badge">${status.countToday}/${status.maxCountPerDay}</span>
      </div>

      ${
        status.todayLogs.length === 0
          ? `<div class="empty-state" style="padding:20px 16px;">
              <p class="empty-desc">Belum ada misi kecil yang dicatat hari ini.</p>
            </div>`
          : `<div class="item-list">
              ${status.todayLogs
                .map(
                  (item) => `
                <div class="tx-card">
                  <div class="tx-left">
                    <div class="tx-icon-wrap in">${SUD.Icons.render('check', 'svg-icon-sm')}</div>
                    <div class="tx-info">
                      <p class="tx-title">${SUD.UI.escapeHtml(item.title)}</p>
                      <p class="tx-sub">${SUD.UI.escapeHtml(SUD.DateUtil.formatDateTime(item.createdAt))}</p>
                    </div>
                  </div>
                  <div class="tx-amount in">+${item.points}</div>
                </div>
              `
                )
                .join('')}
            </div>`
      }
    `;

    const form = document.getElementById('mini-mission-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const titleErr = document.getElementById('mm-title-err');
        const pointsErr = document.getElementById('mm-points-err');
        titleErr.classList.add('hidden');
        pointsErr.classList.add('hidden');

        const title = document.getElementById('mm-title').value.trim();
        const rawPts = document.getElementById('mm-points').value.trim();
        const ptsNum = Number(rawPts);

        let valid = true;
        if (!title) {
          titleErr.textContent = 'Nama tugas wajib diisi.';
          titleErr.classList.remove('hidden');
          valid = false;
        }
        if (!rawPts || !Number.isInteger(ptsNum) || ptsNum < 1) {
          pointsErr.textContent = 'Poin harus bilangan bulat minimal 1.';
          pointsErr.classList.remove('hidden');
          valid = false;
        }
        if (!valid) return;

        const res = SUD.Points.recordMiniMission({ title, points: ptsNum });
        if (!res.ok) {
          SUD.Sound.playError();
          SUD.UI.showToast(res.error, 'error');
          return;
        }

        SUD.Sound.playMissionComplete();
        SUD.UI.showToast(`Misi kecil tercatat! +${res.pointsAdded} poin`, 'success');
        SUD.UI.showAchievementToast(res.newlyUnlocked);
        onRefresh();
      });
    }
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.MiniMissions = { renderSection };
})(window);
