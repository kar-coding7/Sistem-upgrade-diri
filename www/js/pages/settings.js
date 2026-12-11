// Halaman Pengaturan (diakses dari Profil): Efek Suara, Pengingat Misi, dan Batas Misi Kecil
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  function render(container, onBack) {
    const state = SUD.Storage.load();
    const settings = state.settings || {};
    const soundOn = settings.soundEnabled !== false;
    const reminderOn = Boolean(settings.reminderEnabled);
    const reminderTime = settings.reminderTime || '20:00';
    const perItem = settings.miniLimitPerItem || 10;
    const perDay = settings.miniLimitPerDay || 50;
    const pendingLimits = settings.pendingMiniLimits;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Pengaturan</h1>
          <p class="page-subtitle">Suara, pengingat, dan batas misi kecil</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="settings-back-btn">
          Kembali
        </button>
      </div>

      <section class="card">
        <div class="toggle-row">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="color:var(--green-400);display:flex;">${SUD.Icons.render('speaker')}</span>
            <div>
              <div style="font-weight:700;font-size:14.5px;">Efek Suara</div>
              <div style="font-size:12px;color:var(--text-secondary);">Nada sintetis saat aksi & naik level</div>
            </div>
          </div>
          <label class="switch">
            <input type="checkbox" id="set-sound" ${soundOn ? 'checked' : ''} />
            <span class="switch-slider"></span>
          </label>
        </div>
      </section>

      <section class="card">
        <div class="toggle-row" style="margin-bottom:12px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="color:var(--gold-400);display:flex;">${SUD.Icons.render('bell')}</span>
            <div>
              <div style="font-weight:700;font-size:14.5px;">Pengingat Misi Harian</div>
              <div style="font-size:12px;color:var(--text-secondary);">1 kali per hari jika masih ada misi belum selesai</div>
            </div>
          </div>
          <label class="switch">
            <input type="checkbox" id="set-reminder" ${reminderOn ? 'checked' : ''} />
            <span class="switch-slider"></span>
          </label>
        </div>

        <div class="form-group" style="margin-bottom:8px;">
          <label class="form-label" for="set-reminder-time">Jam Pengingat</label>
          <input type="time" id="set-reminder-time" class="form-input" value="${SUD.UI.escapeHtml(reminderTime)}" />
        </div>

        <p style="margin:0;font-size:12px;color:var(--text-muted);">
          Pengingat bekerja saat aplikasi terbuka atau baru dibuka.
        </p>
      </section>

      <section class="card">
        <h2 class="section-title" style="margin-bottom:10px;">Batas Misi Kecil</h2>
        <form id="set-limits-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="set-limit-item">Maksimal Poin per Misi Kecil (1–100)</label>
            <input
              type="number"
              id="set-limit-item"
              class="form-input"
              min="1"
              max="100"
              step="1"
              value="${pendingLimits ? pendingLimits.perItem : perItem}"
              required
            />
          </div>
          <div class="form-group">
            <label class="form-label" for="set-limit-day">Maksimal Total Poin per Hari (1–500)</label>
            <input
              type="number"
              id="set-limit-day"
              class="form-input"
              min="1"
              max="500"
              step="1"
              value="${pendingLimits ? pendingLimits.perDay : perDay}"
              required
            />
            <p style="margin:5px 0 0;font-size:12px;color:var(--text-muted);">
              Berlaku sekarang: maks ${perItem}/misi, ${perDay}/hari. Perubahan mulai berlaku besok pukul 00.00.
            </p>
            ${
              pendingLimits
                ? `<div class="pending-note">Berlaku besok: maks ${pendingLimits.perItem}/misi, ${pendingLimits.perDay}/hari</div>`
                : ''
            }
          </div>
          <button type="submit" class="btn btn-primary btn-sm btn-block">Simpan Batas Misi Kecil</button>
        </form>
      </section>

      <section class="card">
        <h2 class="section-title" style="margin-bottom:6px;">Cadangan Data</h2>
        <p style="margin:0 0 12px;font-size:12px;color:var(--text-secondary);">
          Simpan data ke file JSON atau teks agar bisa dipulihkan kapan saja.
        </p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="btn btn-secondary btn-sm btn-block" id="btn-backup-download">
            ${SUD.Icons.render('download', 'svg-icon-sm')}
            <span>Ekspor Cadangan (.json)</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm btn-block" id="btn-backup-copy">
            ${SUD.Icons.render('copy', 'svg-icon-sm')}
            <span>Salin Teks Cadangan</span>
          </button>
          <button type="button" class="btn btn-primary btn-sm btn-block" id="btn-backup-restore">
            ${SUD.Icons.render('upload', 'svg-icon-sm')}
            <span>Pulihkan dari Cadangan</span>
          </button>
        </div>
      </section>
    `;

    document.getElementById('settings-back-btn').addEventListener('click', () => {
      if (typeof onBack === 'function') onBack();
    });

    document.getElementById('set-sound').addEventListener('change', (e) => {
      const checked = e.target.checked;
      const res = SUD.Storage.update((s) => {
        s.settings = s.settings || {};
        s.settings.soundEnabled = checked;
      });
      if (!res.ok) {
        e.target.checked = !checked;
        SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
        return;
      }
      if (checked) SUD.Sound.playMissionComplete();
      SUD.UI.showToast(checked ? 'Efek suara diaktifkan.' : 'Efek suara dimatikan.', 'info');
    });

    document.getElementById('set-reminder').addEventListener('change', async (e) => {
      const checked = e.target.checked;
      if (checked) {
        await SUD.Reminders.requestPermissionIfNeeded();
      }
      const res = SUD.Storage.update((s) => {
        s.settings = s.settings || {};
        s.settings.reminderEnabled = checked;
      });
      if (!res.ok) {
        e.target.checked = !checked;
        SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
        return;
      }
      SUD.UI.showToast(checked ? 'Pengingat diaktifkan.' : 'Pengingat dimatikan.', 'info');
    });

    document.getElementById('set-reminder-time').addEventListener('change', (e) => {
      const val = e.target.value || '20:00';
      const res = SUD.Storage.update((s) => {
        s.settings = s.settings || {};
        s.settings.reminderTime = val;
      });
      if (!res.ok) {
        SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
        return;
      }
      SUD.UI.showToast(`Jam pengingat diatur ke ${val}.`, 'success');
    });

    document.getElementById('set-limits-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const perItemVal = Number(document.getElementById('set-limit-item').value.trim());
      const perDayVal = Number(document.getElementById('set-limit-day').value.trim());

      if (!Number.isInteger(perItemVal) || perItemVal < 1 || perItemVal > 100) {
        SUD.Sound.playError();
        SUD.UI.showToast('Batas per misi harus angka bulat 1–100.', 'error');
        return;
      }
      if (!Number.isInteger(perDayVal) || perDayVal < 1 || perDayVal > 500) {
        SUD.Sound.playError();
        SUD.UI.showToast('Batas per hari harus angka bulat 1–500.', 'error');
        return;
      }

      const res = SUD.Storage.update((s) => {
        s.settings = s.settings || {};
        const curItem = s.settings.miniLimitPerItem || 10;
        const curDay = s.settings.miniLimitPerDay || 50;
        if (perItemVal === curItem && perDayVal === curDay) {
          s.settings.pendingMiniLimits = null;
        } else {
          const existing = s.settings.pendingMiniLimits;
          const sameAsPending =
            existing && existing.perItem === perItemVal && existing.perDay === perDayVal;
          // Jangan mengundur tanggal berlaku jika nilai tertunda sama dengan yang sudah ada
          s.settings.pendingMiniLimits = {
            applyOn: sameAsPending ? existing.applyOn : SUD.DateUtil.getTomorrowDateKey(),
            perItem: perItemVal,
            perDay: perDayVal
          };
        }
      });

      if (!res.ok) {
        SUD.Sound.playError();
        SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
        return;
      }

      SUD.UI.showToast('Perubahan batas disimpan (berlaku besok pukul 00.00).', 'success');
      render(container, onBack);
    });

    document.getElementById('btn-backup-download').addEventListener('click', () => {
      const res = SUD.Backup.downloadBackupFile();
      if (!res.ok) {
        SUD.Sound.playError();
        SUD.UI.showToast(res.error, 'error');
        return;
      }
      SUD.UI.showToast('File cadangan berhasil diunduh.', 'success');
      if (res.balanceWarning) {
        SUD.UI.showToast(res.balanceWarning, 'info');
      }
    });

    document.getElementById('btn-backup-copy').addEventListener('click', async () => {
      const res = await SUD.Backup.copyBackupText();
      if (!res.ok) {
        SUD.Sound.playError();
        SUD.UI.showToast(res.error, 'error');
        return;
      }
      SUD.UI.showToast('Teks cadangan disalin ke papan klip.', 'success');
      if (res.balanceWarning) {
        SUD.UI.showToast(res.balanceWarning, 'info');
      }
    });

    document.getElementById('btn-backup-restore').addEventListener('click', () => {
      SUD.UI.openRestoreBackupModal(() => {
        render(container, onBack);
      });
    });
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.Settings = { render };
})(window);
