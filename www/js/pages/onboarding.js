// Halaman Onboarding (hanya muncul sekali saat pertama kali dibuka)
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  function render(container, onComplete) {
    let avatarBase64 = '';

    container.innerHTML = `
      <div class="onboarding-wrap">
        <div class="onboarding-brand">
          <img class="onboarding-logo" src="assets/icons/icon-192.png" alt="Logo Sistem Upgrade Diri" />
          <h1 class="onboarding-title">Sistem Upgrade Diri</h1>
          <p class="onboarding-desc">
            Bangun kebiasaan baik lewat misi harian, kumpulkan poin, dan tukar dengan hadiah pilihanmu sendiri.
          </p>
        </div>

        <form id="onboarding-form" class="card" novalidate>
          <div class="form-group">
            <label class="form-label">Foto Profil (Opsional)</label>
            <div class="avatar-picker">
              <div id="ob-avatar-preview">
                ${SUD.UI.renderAvatarHtml('', 'lg')}
              </div>
              <div class="avatar-picker-actions">
                <label for="ob-avatar-input" class="btn btn-secondary btn-sm">
                  ${SUD.Icons.render('camera', 'svg-icon-sm')}
                  <span>Pilih dari Galeri</span>
                </label>
                <button type="button" id="ob-avatar-clear" class="btn btn-danger btn-sm hidden">
                  Hapus
                </button>
                <input type="file" id="ob-avatar-input" accept="image/*" class="hidden" />
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="ob-name">Nama Panggilan *</label>
            <input
              type="text"
              id="ob-name"
              class="form-input"
              placeholder="Contoh: Arya"
              maxlength="40"
              required
            />
            <p id="ob-name-error" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label" for="ob-goal">Tujuan Utama *</label>
            <textarea
              id="ob-goal"
              class="form-textarea"
              placeholder="Contoh: Lebih disiplin belajar, olahraga rutin, dan tidur teratur"
              maxlength="120"
              required
            ></textarea>
            <p id="ob-goal-error" class="form-error hidden"></p>
          </div>

          <button type="submit" class="btn btn-primary btn-block">
            ${SUD.Icons.render('leaf', 'svg-icon-sm')}
            <span>Mulai Perjalanan</span>
          </button>
        </form>

        <div style="margin-top:12px;text-align:center;">
          <button type="button" class="btn btn-secondary btn-sm btn-block" id="ob-restore-btn">
            ${SUD.Icons.render('upload', 'svg-icon-sm')}
            <span>Pulihkan dari Cadangan</span>
          </button>
        </div>
      </div>
    `;

    const avatarInput = document.getElementById('ob-avatar-input');
    const avatarPreview = document.getElementById('ob-avatar-preview');
    const avatarClear = document.getElementById('ob-avatar-clear');
    const nameInput = document.getElementById('ob-name');
    const goalInput = document.getElementById('ob-goal');
    const nameError = document.getElementById('ob-name-error');
    const goalError = document.getElementById('ob-goal-error');
    const form = document.getElementById('onboarding-form');

    avatarInput.addEventListener('change', async function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        avatarBase64 = await SUD.UI.compressImageFile(file, 256);
        avatarPreview.innerHTML = SUD.UI.renderAvatarHtml(avatarBase64, 'lg');
        avatarClear.classList.remove('hidden');
      } catch (err) {
        SUD.UI.showToast(err.message || 'Gagal memuat foto.', 'error');
      }
    });

    avatarClear.addEventListener('click', function () {
      avatarBase64 = '';
      avatarInput.value = '';
      avatarPreview.innerHTML = SUD.UI.renderAvatarHtml('', 'lg');
      avatarClear.classList.add('hidden');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      nameError.classList.add('hidden');
      goalError.classList.add('hidden');

      const name = nameInput.value.trim();
      const goal = goalInput.value.trim();
      let valid = true;

      if (!name) {
        nameError.textContent = 'Nama wajib diisi.';
        nameError.classList.remove('hidden');
        valid = false;
      } else if (name.length > 40) {
        nameError.textContent = 'Nama maksimal 40 karakter.';
        nameError.classList.remove('hidden');
        valid = false;
      }

      if (!goal) {
        goalError.textContent = 'Tujuan wajib diisi.';
        goalError.classList.remove('hidden');
        valid = false;
      } else if (goal.length > 120) {
        goalError.textContent = 'Tujuan maksimal 120 karakter.';
        goalError.classList.remove('hidden');
        valid = false;
      }

      if (!valid) return;

      const nowIso = new Date().toISOString();
      const saveRes = SUD.Storage.update((state) => {
        state.profile.onboarded = true;
        state.profile.name = name;
        state.profile.goal = goal;
        state.profile.avatarBase64 = avatarBase64;
        state.profile.createdAt = nowIso;
        state.profile.updatedAt = nowIso;
        state.meta = state.meta || {};
        state.meta.highWaterMark = Math.max(state.meta.highWaterMark || 0, Date.now());
      });

      if (!saveRes.ok) {
        SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
        return;
      }

      SUD.UI.showToast(`Selamat datang, ${name}!`, 'success');
      if (typeof onComplete === 'function') onComplete();
    });

    document.getElementById('ob-restore-btn').addEventListener('click', () => {
      SUD.UI.openRestoreBackupModal(() => {
        if (typeof onComplete === 'function') onComplete();
      });
    });
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.Onboarding = { render };
})(window);
