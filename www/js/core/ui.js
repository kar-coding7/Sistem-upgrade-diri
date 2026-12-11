// Modul UI: toast, dialog kustom (tanpa alert/confirm/prompt), sanitasi HTML, dan kompresi foto
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const kind = type || 'success';
    toast.className = `toast toast-${kind}`;

    let iconName = 'check';
    if (kind === 'error') iconName = 'close';
    if (kind === 'info') iconName = 'info';

    toast.innerHTML =
      `<span style="display:flex;color:${
        kind === 'error' ? '#f87171' : kind === 'info' ? '#facc15' : '#4ade80'
      }">${SUD.Icons.render(iconName, 'svg-icon-sm')}</span>` +
      `<span>${escapeHtml(message)}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.2s ease';
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 220);
    }, 2600);
  }

  function showAchievementToast(newlyUnlocked) {
    if (!Array.isArray(newlyUnlocked) || newlyUnlocked.length === 0) return;
    showToast(`Pencapaian terbuka: ${newlyUnlocked.join(', ')}`, 'info');
  }

  function isModalOpen() {
    const backdrop = document.getElementById('modal-backdrop');
    return Boolean(backdrop && !backdrop.classList.contains('hidden'));
  }

  function closeModal() {
    const backdrop = document.getElementById('modal-backdrop');
    if (!backdrop) return;
    const wasOpen = !backdrop.classList.contains('hidden');
    backdrop.classList.add('hidden');
    backdrop.innerHTML = '';
    if (wasOpen) {
      document.dispatchEvent(new CustomEvent('sud:modal-closed'));
    }
  }

  function openModal(options) {
    const backdrop = document.getElementById('modal-backdrop');
    if (!backdrop) return;

    const { title, bodyHtml, onMount } = options;
    backdrop.innerHTML = `
      <div class="modal-card" role="document">
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(title)}</h3>
          <button type="button" class="icon-btn icon-btn-sm" id="modal-close-btn" aria-label="Tutup">
            ${SUD.Icons.render('close', 'svg-icon-sm')}
          </button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
      </div>
    `;

    backdrop.classList.remove('hidden');

    const closeBtn = document.getElementById('modal-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);

    backdrop.onclick = function (e) {
      if (e.target === backdrop) closeModal();
    };

    if (typeof onMount === 'function') {
      onMount(backdrop);
    }
  }

  function confirmDialog(options) {
    const {
      title = 'Konfirmasi',
      message = '',
      confirmText = 'Ya, Lanjutkan',
      cancelText = 'Batal',
      danger = false,
      onConfirm
    } = options;

    openModal({
      title,
      bodyHtml: `
        <p style="margin:0;color:var(--text-secondary);">${escapeHtml(message)}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary btn-sm" id="dlg-cancel">${escapeHtml(cancelText)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'} btn-sm" id="dlg-confirm">${escapeHtml(confirmText)}</button>
        </div>
      `,
      onMount: () => {
        document.getElementById('dlg-cancel').addEventListener('click', closeModal);
        document.getElementById('dlg-confirm').addEventListener('click', () => {
          closeModal();
          if (typeof onConfirm === 'function') onConfirm();
        });
      }
    });
  }

  function infoDialog(options) {
    const { title = 'Informasi', bodyHtml = '', buttonText = 'Tutup' } = options;
    openModal({
      title,
      bodyHtml: `
        <div>${bodyHtml}</div>
        <div class="modal-actions">
          <button type="button" class="btn btn-primary btn-sm" id="dlg-ok">${escapeHtml(buttonText)}</button>
        </div>
      `,
      onMount: () => {
        document.getElementById('dlg-ok').addEventListener('click', closeModal);
      }
    });
  }

  function showLevelUpDialog(levelInfo) {
    if (SUD.Sound) SUD.Sound.playLevelUp();
    infoDialog({
      title: 'Naik Level!',
      buttonText: 'Lanjutkan',
      bodyHtml: `
        <div style="text-align:center;padding:8px 0;">
          <div style="display:inline-flex;width:56px;height:56px;border-radius:16px;background:var(--gold-soft);border:1px solid var(--gold-border);color:var(--gold-400);align-items:center;justify-content:center;margin-bottom:10px;">
            ${SUD.Icons.render('levelStar', 'svg-icon-lg')}
          </div>
          <div style="font-size:20px;font-weight:800;color:var(--text-primary);">
            Level ${levelInfo.level} &middot; ${escapeHtml(levelInfo.title)}
          </div>
          <p style="margin:6px 0 0;color:var(--text-secondary);font-size:13.5px;">
            Total EXP kamu sekarang ${levelInfo.totalExp.toLocaleString('id-ID')} EXP. Terus pertahankan!
          </p>
        </div>
      `
    });
  }

  function openRestoreBackupModal(onRestored) {
    openModal({
      title: 'Pulihkan dari Cadangan',
      bodyHtml: `
        <form id="restore-backup-form" novalidate>
          <p style="margin:0 0 12px;font-size:12.5px;color:var(--text-secondary);line-height:1.45;">
            Cadangan hanya bisa dipulihkan jika sama atau lebih baru dari data di perangkat ini, dan tidak boleh diubah.
          </p>
          <div class="form-group">
            <label class="form-label" for="rb-file">Pilih File Cadangan (.json)</label>
            <input type="file" id="rb-file" accept=".json,application/json" class="form-input" style="padding:8px;" />
          </div>

          <div class="form-group">
            <label class="form-label" for="rb-text">Atau Tempel Teks Cadangan</label>
            <textarea
              id="rb-text"
              class="form-textarea"
              rows="5"
              placeholder='Tempel teks JSON cadangan di sini...'
            ></textarea>
            <p id="rb-err" class="form-error hidden"></p>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="rb-cancel">Batal</button>
            <button type="submit" class="btn btn-primary btn-sm">Periksa & Pulihkan</button>
          </div>
        </form>
      `,
      onMount: () => {
        const fileInput = document.getElementById('rb-file');
        const textArea = document.getElementById('rb-text');
        const errEl = document.getElementById('rb-err');

        document.getElementById('rb-cancel').addEventListener('click', closeModal);

        fileInput.addEventListener('change', (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (ev) => {
            textArea.value = String(ev.target.result || '');
            errEl.classList.add('hidden');
          };
          reader.onerror = () => {
            errEl.textContent = 'Gagal membaca file cadangan.';
            errEl.classList.remove('hidden');
          };
          reader.readAsText(file);
        });

        document.getElementById('restore-backup-form').addEventListener('submit', (e) => {
          e.preventDefault();
          errEl.classList.add('hidden');
          const rawText = textArea.value.trim();
          if (!rawText) {
            errEl.textContent = 'Pilih file atau tempel teks cadangan terlebih dahulu.';
            errEl.classList.remove('hidden');
            return;
          }

          const validation = SUD.Backup.validateBackup(rawText);
          if (!validation.ok) {
            if (SUD.Sound) SUD.Sound.playError();
            errEl.textContent = validation.error;
            errEl.classList.remove('hidden');
            return;
          }

          const backupData = validation.data;
          confirmDialog({
            title: 'Pulihkan Cadangan (Langkah 1/2)',
            message:
              'Data saat ini akan diganti dengan cadangan ini. Setelah dipulihkan, stok hadiah hari ini dianggap habis dan diskon hari ini dihapus. Lanjutkan?',
            confirmText: 'Lanjutkan',
            danger: true,
            onConfirm: () => {
              confirmDialog({
                title: 'Konfirmasi Akhir (Langkah 2/2)',
                message:
                  'Data lama di perangkat ini akan ditimpa secara permanen. Yakin ingin memulihkan cadangan sekarang?',
                confirmText: 'Ya, Pulihkan Data',
                danger: true,
                onConfirm: () => {
                  const res = SUD.Backup.restoreFromValidated(backupData);
                  if (!res.ok) {
                    if (SUD.Sound) SUD.Sound.playError();
                    showToast(res.error, 'error');
                    return;
                  }
                  showToast('Data berhasil dipulihkan dari cadangan.', 'success');
                  if (typeof onRestored === 'function') onRestored();
                }
              });
            }
          });
        });
      }
    });
  }

  function renderAvatarHtml(avatarBase64, extraClass) {
    const cls = extraClass ? `avatar-circle ${extraClass}` : 'avatar-circle';
    if (avatarBase64) {
      return `<div class="${cls}"><img src="${avatarBase64}" alt="Foto profil" /></div>`;
    }
    return `<div class="${cls}">${SUD.Icons.render('profile', extraClass === 'lg' ? 'svg-icon-lg' : '')}</div>`;
  }

  function compressImageFile(file, maxSize) {
    const targetMax = maxSize || 256;
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('Pilih file gambar yang valid.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = function (ev) {
        const img = new Image();
        img.onload = function () {
          const canvas = document.createElement('canvas');
          let w = img.width;
          let h = img.height;
          if (w > h && w > targetMax) {
            h = Math.round((h * targetMax) / w);
            w = targetMax;
          } else if (h >= w && h > targetMax) {
            w = Math.round((w * targetMax) / h);
            h = targetMax;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = function () {
          reject(new Error('Gagal memproses gambar.'));
        };
        img.src = ev.target.result;
      };
      reader.onerror = function () {
        reject(new Error('Gagal membaca file gambar.'));
      };
      reader.readAsDataURL(file);
    });
  }

  SUD.UI = {
    escapeHtml,
    showToast,
    showAchievementToast,
    isModalOpen,
    openModal,
    closeModal,
    confirmDialog,
    infoDialog,
    showLevelUpDialog,
    openRestoreBackupModal,
    renderAvatarHtml,
    compressImageFile
  };
})(window);
