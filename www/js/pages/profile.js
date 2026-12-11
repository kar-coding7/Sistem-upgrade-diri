// Halaman Profil: Foto, Nama, Tujuan, Level & EXP, Statistik, Pengaturan, Tentang Aplikasi, dan Reset Data
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  function openEditProfileModal(profile, onSaved) {
    let draftAvatar = profile.avatarBase64 || '';

    SUD.UI.openModal({
      title: 'Edit Profil',
      bodyHtml: `
        <form id="edit-profile-form" novalidate>
          <div class="form-group">
            <label class="form-label">Foto Profil</label>
            <div class="avatar-picker">
              <div id="ep-avatar-preview">
                ${SUD.UI.renderAvatarHtml(draftAvatar, 'lg')}
              </div>
              <div class="avatar-picker-actions">
                <label for="ep-avatar-input" class="btn btn-secondary btn-sm">
                  ${SUD.Icons.render('camera', 'svg-icon-sm')}
                  <span>Ganti Foto</span>
                </label>
                <button type="button" id="ep-avatar-clear" class="btn btn-danger btn-sm ${draftAvatar ? '' : 'hidden'}">
                  Hapus
                </button>
                <input type="file" id="ep-avatar-input" accept="image/*" class="hidden" />
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="ep-name">Nama Panggilan *</label>
            <input
              type="text"
              id="ep-name"
              class="form-input"
              maxlength="40"
              value="${SUD.UI.escapeHtml(profile.name)}"
              required
            />
            <p id="ep-name-err" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label" for="ep-goal">Tujuan Utama *</label>
            <textarea
              id="ep-goal"
              class="form-textarea"
              maxlength="120"
              required
            >${SUD.UI.escapeHtml(profile.goal)}</textarea>
            <p id="ep-goal-err" class="form-error hidden"></p>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="ep-cancel">Batal</button>
            <button type="submit" class="btn btn-primary btn-sm">Simpan</button>
          </div>
        </form>
      `,
      onMount: () => {
        const avatarInput = document.getElementById('ep-avatar-input');
        const avatarPreview = document.getElementById('ep-avatar-preview');
        const avatarClear = document.getElementById('ep-avatar-clear');
        const nameInput = document.getElementById('ep-name');
        const goalInput = document.getElementById('ep-goal');
        const nameErr = document.getElementById('ep-name-err');
        const goalErr = document.getElementById('ep-goal-err');
        const form = document.getElementById('edit-profile-form');

        document.getElementById('ep-cancel').addEventListener('click', SUD.UI.closeModal);

        avatarInput.addEventListener('change', async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          try {
            draftAvatar = await SUD.UI.compressImageFile(file, 256);
            avatarPreview.innerHTML = SUD.UI.renderAvatarHtml(draftAvatar, 'lg');
            avatarClear.classList.remove('hidden');
          } catch (err) {
            SUD.UI.showToast(err.message || 'Gagal memuat foto.', 'error');
          }
        });

        avatarClear.addEventListener('click', () => {
          draftAvatar = '';
          avatarInput.value = '';
          avatarPreview.innerHTML = SUD.UI.renderAvatarHtml('', 'lg');
          avatarClear.classList.add('hidden');
        });

        form.addEventListener('submit', (e) => {
          e.preventDefault();
          nameErr.classList.add('hidden');
          goalErr.classList.add('hidden');

          const name = nameInput.value.trim();
          const goal = goalInput.value.trim();
          let valid = true;

          if (!name) {
            nameErr.textContent = 'Nama wajib diisi.';
            nameErr.classList.remove('hidden');
            valid = false;
          } else if (name.length > 40) {
            nameErr.textContent = 'Nama maksimal 40 karakter.';
            nameErr.classList.remove('hidden');
            valid = false;
          }

          if (!goal) {
            goalErr.textContent = 'Tujuan wajib diisi.';
            goalErr.classList.remove('hidden');
            valid = false;
          } else if (goal.length > 120) {
            goalErr.textContent = 'Tujuan maksimal 120 karakter.';
            goalErr.classList.remove('hidden');
            valid = false;
          }

          if (!valid) return;

          const saveRes = SUD.Storage.update((state) => {
            state.profile.name = name;
            state.profile.goal = goal;
            state.profile.avatarBase64 = draftAvatar;
            state.profile.updatedAt = new Date().toISOString();
          });

          if (!saveRes.ok) {
            SUD.Sound.playError();
            SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
            return;
          }

          SUD.UI.closeModal();
          SUD.UI.showToast('Profil diperbarui.', 'success');
          if (typeof onSaved === 'function') onSaved();
        });
      }
    });
  }

  function render(container, onResetDone) {
    const state = SUD.Storage.load();
    const { profile, stats, streak } = state;
    const activeDaysCount = Array.isArray(stats.activeDates) ? stats.activeDates.length : 0;
    const levelInfo = SUD.Exp.getLevelInfo(state.exp ? state.exp.total : 0);
    const bestStreak = (streak && streak.best) || 0;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Profil</h1>
          <p class="page-subtitle">Identitas, level, dan ringkasan progresmu</p>
        </div>
      </div>

      <section class="card profile-hero">
        ${SUD.UI.renderAvatarHtml(profile.avatarBase64, 'lg')}
        <div>
          <h2 class="greeting-name">${SUD.UI.escapeHtml(profile.name)}</h2>
          <p class="greeting-goal">${SUD.UI.escapeHtml(profile.goal)}</p>
        </div>
        <span class="level-pill">
          ${SUD.Icons.render('levelStar', 'svg-icon-sm')}
          Level ${levelInfo.level} &middot; ${SUD.UI.escapeHtml(levelInfo.title)}
        </span>
        <div style="width:100%;margin-top:4px;">
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-secondary);margin-bottom:5px;">
            <span>${levelInfo.totalExp.toLocaleString('id-ID')} EXP</span>
            <span>${levelInfo.progressExp}/${levelInfo.neededExp} ke Lv. ${levelInfo.level + 1}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${levelInfo.progressPercent}%"></div>
          </div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-edit-profile">
          ${SUD.Icons.render('edit', 'svg-icon-sm')}
          <span>Edit Profil</span>
        </button>
      </section>

      <div class="section-header">
        <h2 class="section-title">Statistik</h2>
      </div>

      <div class="stats-grid">
        <div class="stat-box">
          <div class="stat-value">${stats.totalMissionsCompleted || 0}</div>
          <div class="stat-label">Misi Selesai</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${stats.totalRewardsRedeemed || 0}</div>
          <div class="stat-label">Hadiah Ditukar</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${activeDaysCount}</div>
          <div class="stat-label">Hari Aktif</div>
        </div>
      </div>

      <div class="stats-grid" style="grid-template-columns:repeat(2,1fr);margin-top:-6px;">
        <div class="stat-box">
          <div class="stat-value" style="color:var(--gold-400);">${bestStreak}</div>
          <div class="stat-label">Streak Terbaik</div>
        </div>
        <div class="stat-box">
          <div class="stat-value" style="color:var(--gold-400);">${levelInfo.totalExp.toLocaleString('id-ID')}</div>
          <div class="stat-label">Total EXP</div>
        </div>
      </div>

      <div class="section-header">
        <h2 class="section-title">Menu</h2>
      </div>

      <div class="menu-list">
        <button type="button" class="menu-item" id="btn-achievements">
          <span class="menu-item-left">
            <span style="color:var(--gold-400);display:flex;">${SUD.Icons.render('award')}</span>
            <span>Pencapaian</span>
          </span>
          <span style="color:var(--text-muted);display:flex;">${SUD.Icons.render('chevronRight', 'svg-icon-sm')}</span>
        </button>

        <button type="button" class="menu-item" id="btn-full-stats">
          <span class="menu-item-left">
            <span style="color:var(--green-400);display:flex;">${SUD.Icons.render('chart')}</span>
            <span>Statistik Lengkap</span>
          </span>
          <span style="color:var(--text-muted);display:flex;">${SUD.Icons.render('chevronRight', 'svg-icon-sm')}</span>
        </button>

        <button type="button" class="menu-item" id="btn-settings">
          <span class="menu-item-left">
            <span style="color:var(--green-400);display:flex;">${SUD.Icons.render('settings')}</span>
            <span>Pengaturan</span>
          </span>
          <span style="color:var(--text-muted);display:flex;">${SUD.Icons.render('chevronRight', 'svg-icon-sm')}</span>
        </button>

        <button type="button" class="menu-item" id="btn-about-app">
          <span class="menu-item-left">
            <span style="color:var(--green-400);display:flex;">${SUD.Icons.render('info')}</span>
            <span>Tentang Aplikasi</span>
          </span>
          <span style="color:var(--text-muted);display:flex;">${SUD.Icons.render('chevronRight', 'svg-icon-sm')}</span>
        </button>

        <button type="button" class="menu-item danger" id="btn-reset-data">
          <span class="menu-item-left">
            <span style="display:flex;">${SUD.Icons.render('trash')}</span>
            <span>Reset Data</span>
          </span>
          <span style="display:flex;">${SUD.Icons.render('chevronRight', 'svg-icon-sm')}</span>
        </button>
      </div>
    `;

    document.getElementById('btn-edit-profile').addEventListener('click', () => {
      openEditProfileModal(profile, () => render(container, onResetDone));
    });

    document.getElementById('btn-achievements').addEventListener('click', () => {
      SUD.Pages.Achievements.render(container, () => render(container, onResetDone));
    });

    document.getElementById('btn-full-stats').addEventListener('click', () => {
      SUD.Pages.Stats.render(container, () => render(container, onResetDone));
    });

    document.getElementById('btn-settings').addEventListener('click', () => {
      SUD.Pages.Settings.render(container, () => render(container, onResetDone));
    });

    document.getElementById('btn-about-app').addEventListener('click', () => {
      SUD.UI.infoDialog({
        title: 'Tentang Aplikasi',
        bodyHtml: `
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
            <img src="assets/icons/icon-192.png" alt="Logo Sistem Upgrade Diri" style="width:48px;height:48px;border-radius:12px;" />
            <div>
              <div style="font-weight:700;color:var(--text-primary);font-size:16px;">Sistem Upgrade Diri</div>
              <div style="font-size:13px;color:var(--green-400);">Versi 3.2 (Perbaikan Tahap 3)</div>
            </div>
          </div>
          <p style="margin:0;line-height:1.5;">
            Aplikasi misi dan poin offline untuk membangun kebiasaan baik dan menghargai setiap kemajuan diri sendiri.
          </p>
        `
      });
    });

    document.getElementById('btn-reset-data').addEventListener('click', () => {
      SUD.UI.confirmDialog({
        title: 'Reset Data (Langkah 1/2)',
        message: 'Semua data profil, misi, hadiah, poin, EXP, streak, target, dan riwayat transaksi akan dihapus. Lanjutkan ke konfirmasi akhir?',
        confirmText: 'Lanjutkan',
        danger: true,
        onConfirm: () => {
          SUD.UI.confirmDialog({
            title: 'Konfirmasi Akhir (Langkah 2/2)',
            message: 'Tindakan ini permanen dan data tidak bisa dikembalikan. Yakin ingin menghapus seluruh data?',
            confirmText: 'Hapus Semua Data',
            danger: true,
            onConfirm: () => {
              const ok = SUD.Storage.resetAll();
              if (!ok) {
                SUD.Sound.playError();
                SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
                return;
              }
              SUD.UI.showToast('Seluruh data berhasil direset.', 'info');
              if (typeof onResetDone === 'function') onResetDone();
            }
          });
        }
      });
    });
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.Profile = { render };
})(window);
