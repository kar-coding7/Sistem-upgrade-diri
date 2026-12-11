// Halaman Misi: Pemilih Bagian (Misi Utama | Target | Misi Kecil) + Ubah Jenis & Poin Tertunda
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});
  let activeSection = 'main'; // 'main' | 'targets' | 'mini'
  let activeSubTab = 'daily'; // 'daily' | 'weekly' | 'once'

  const TYPE_SHORT = {
    daily: 'Harian',
    weekly: 'Mingguan',
    once: 'Sekali Saja'
  };

  function openMissionModal(existingMission, onSaved) {
    const isEdit = Boolean(existingMission);
    const alreadyDone = isEdit && SUD.Points.isMissionCompleted(existingMission);
    const pending = isEdit ? existingMission.pendingChanges : null;

    // Tampilkan nilai tertunda pada form edit jika ada
    const defaultType =
      isEdit && pending && pending.type
        ? pending.type
        : isEdit
        ? existingMission.type
        : activeSubTab;
    const initialPointsValue =
      isEdit && pending && typeof pending.points === 'number'
        ? pending.points
        : isEdit
        ? existingMission.points
        : '';

    SUD.UI.openModal({
      title: isEdit ? 'Edit Misi' : 'Tambah Misi',
      bodyHtml: `
        <form id="mission-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="m-title">Nama Misi *</label>
            <input
              type="text"
              id="m-title"
              class="form-input"
              placeholder="Contoh: Olahraga 20 menit"
              maxlength="60"
              value="${isEdit ? SUD.UI.escapeHtml(existingMission.title) : ''}"
              required
            />
            <p id="m-title-err" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label" for="m-points">Poin (bilangan bulat, min. 1) *</label>
            <input
              type="number"
              id="m-points"
              class="form-input"
              min="1"
              max="10000"
              step="1"
              placeholder="Contoh: 15"
              value="${initialPointsValue}"
              required
            />
            <p id="m-points-err" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label" for="m-type">Jenis Misi *</label>
            <select id="m-type" class="form-select" ${alreadyDone ? 'disabled' : ''}>
              <option value="daily" ${defaultType === 'daily' ? 'selected' : ''}>Harian (reset tiap 00.00)</option>
              <option value="weekly" ${defaultType === 'weekly' ? 'selected' : ''}>Mingguan (reset tiap Senin)</option>
              <option value="once" ${defaultType === 'once' ? 'selected' : ''}>Sekali Saja</option>
            </select>
            ${
              alreadyDone
                ? '<p style="margin:6px 0 0;font-size:12px;color:var(--text-muted);">Jenis misi tidak dapat diubah karena sudah selesai pada periode ini.</p>'
                : isEdit
                ? '<p style="margin:5px 0 0;font-size:12px;color:var(--text-muted);">Perubahan poin dan jenis misi mulai berlaku besok pukul 00.00.</p>'
                : ''
            }
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="m-cancel">Batal</button>
            <button type="submit" class="btn btn-primary btn-sm">Simpan</button>
          </div>
        </form>
      `,
      onMount: () => {
        const form = document.getElementById('mission-form');
        const titleInput = document.getElementById('m-title');
        const pointsInput = document.getElementById('m-points');
        const typeSelect = document.getElementById('m-type');
        const titleErr = document.getElementById('m-title-err');
        const pointsErr = document.getElementById('m-points-err');

        document.getElementById('m-cancel').addEventListener('click', SUD.UI.closeModal);

        form.addEventListener('submit', (e) => {
          e.preventDefault();
          titleErr.classList.add('hidden');
          pointsErr.classList.add('hidden');

          const title = titleInput.value.trim();
          const rawPoints = pointsInput.value.trim();
          const ptsNum = Number(rawPoints);
          const type = typeSelect.value;

          let valid = true;
          const currentState = SUD.Storage.load();

          if (!title) {
            titleErr.textContent = 'Nama misi wajib diisi.';
            titleErr.classList.remove('hidden');
            valid = false;
          } else if (title.length > 60) {
            titleErr.textContent = 'Nama misi maksimal 60 karakter.';
            titleErr.classList.remove('hidden');
            valid = false;
          } else if (
            SUD.Points.isDuplicateName(
              currentState.missions,
              title,
              isEdit ? existingMission.id : null
            )
          ) {
            titleErr.textContent = SUD.Points.DUPLICATE_NAME_MSG;
            titleErr.classList.remove('hidden');
            valid = false;
          }

          if (!rawPoints || !Number.isInteger(ptsNum) || ptsNum < 1) {
            pointsErr.textContent = 'Poin harus berupa angka bulat minimal 1.';
            pointsErr.classList.remove('hidden');
            valid = false;
          } else if (ptsNum > 10000) {
            pointsErr.textContent = 'Poin maksimal 10.000.';
            pointsErr.classList.remove('hidden');
            valid = false;
          }

          if (!valid) return;

          const saveRes = SUD.Storage.update((state) => {
            if (isEdit) {
              const target = state.missions.find((m) => m.id === existingMission.id);
              if (target) {
                target.title = title;

                const prev = target.pendingChanges || {};
                const pointsChanged = ptsNum !== target.points;
                // Jika misi sudah selesai pada periode ini, pertahankan pendingChanges.type yang sudah ada
                const effectiveType = alreadyDone
                  ? prev.type || null
                  : type !== target.type
                  ? type
                  : null;

                if (!pointsChanged && !effectiveType) {
                  target.pendingChanges = null;
                } else {
                  const nextPending = {};
                  if (pointsChanged) nextPending.points = ptsNum;
                  if (effectiveType) nextPending.type = effectiveType;

                  const samePoints =
                    (nextPending.points !== undefined ? nextPending.points : null) ===
                    (prev.points !== undefined ? prev.points : null);
                  const sameType = (nextPending.type || null) === (prev.type || null);

                  // Hanya perbarui tanggal berlaku jika nilai tertunda benar-benar berubah
                  nextPending.applyOn =
                    samePoints && sameType && prev.applyOn
                      ? prev.applyOn
                      : SUD.DateUtil.getTomorrowDateKey();

                  target.pendingChanges = nextPending;
                }
              }
            } else {
              state.missions.push({
                id: SUD.Points.generateId('m'),
                title,
                points: ptsNum,
                type,
                completed: false,
                completedAt: null,
                lastCompletedPeriod: null,
                pendingDeleteOn: null,
                pendingChanges: null,
                createdAt: new Date().toISOString()
              });
            }
          });

          if (!saveRes.ok) {
            SUD.Sound.playError();
            SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
            return;
          }

          if (!isEdit) {
            activeSubTab = type;
          }
          SUD.UI.closeModal();
          SUD.UI.showToast(isEdit ? 'Misi diperbarui.' : 'Misi ditambahkan.', 'success');
          if (typeof onSaved === 'function') onSaved();
        });
      }
    });
  }

  function formatPendingMissionNote(pendingChanges) {
    if (!pendingChanges) return '';
    const parts = [];
    if (typeof pendingChanges.points === 'number') {
      parts.push(`${pendingChanges.points} poin`);
    }
    if (pendingChanges.type) {
      parts.push(`jenis ${TYPE_SHORT[pendingChanges.type] || pendingChanges.type}`);
    }
    if (parts.length === 0) return '';
    return `Berlaku besok: ${parts.join(', ')}`;
  }

  function renderMissionCard(mission, done) {
    const isPendingDelete = Boolean(mission.pendingDeleteOn);
    const dimmed = done || isPendingDelete;
    const pendingNote = !isPendingDelete
      ? formatPendingMissionNote(mission.pendingChanges)
      : '';

    return `
      <div class="item-card ${dimmed ? 'is-completed' : ''}">
        <div class="item-card-top">
          <div style="min-width:0;flex:1;">
            <h4 class="item-title">${SUD.UI.escapeHtml(mission.title)}</h4>
            <div class="item-meta">
              <span class="points-pill">
                ${SUD.Icons.render('starCoin', 'svg-icon-sm')}
                +${mission.points} poin
              </span>
              ${
                isPendingDelete
                  ? '<span class="pending-badge">Akan dihapus besok</span>'
                  : ''
              }
            </div>
            ${pendingNote ? `<div class="pending-note">${SUD.UI.escapeHtml(pendingNote)}</div>` : ''}
          </div>
          <button
            type="button"
            class="btn ${dimmed ? 'btn-secondary' : 'btn-primary'} btn-sm"
            data-complete-mission="${SUD.UI.escapeHtml(mission.id)}"
            ${dimmed ? 'disabled' : ''}
          >
            ${SUD.Icons.render('check', 'svg-icon-sm')}
            <span>Selesai</span>
          </button>
        </div>

        <div class="item-actions-row">
          <span style="font-size:12px;color:var(--text-muted);">
            ${
              isPendingDelete
                ? 'Menunggu dihapus pukul 00.00'
                : done
                ? 'Sudah diselesaikan'
                : 'Belum selesai'
            }
          </span>
          <div class="item-crud-btns">
            ${
              isPendingDelete
                ? `<button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    data-cancel-delete-mission="${SUD.UI.escapeHtml(mission.id)}"
                  >
                    Batalkan hapus
                  </button>`
                : ''
            }
            <button
              type="button"
              class="icon-btn icon-btn-sm"
              data-edit-mission="${SUD.UI.escapeHtml(mission.id)}"
              aria-label="Edit misi"
              ${isPendingDelete ? 'disabled' : ''}
            >
              ${SUD.Icons.render('edit', 'svg-icon-sm')}
            </button>
            ${
              !isPendingDelete
                ? `<button
                    type="button"
                    class="icon-btn icon-btn-sm danger"
                    data-delete-mission="${SUD.UI.escapeHtml(mission.id)}"
                    aria-label="Hapus misi"
                  >
                    ${SUD.Icons.render('trash', 'svg-icon-sm')}
                  </button>`
                : ''
            }
          </div>
        </div>
      </div>
    `;
  }

  function renderMainMissions(sectionContainer, fullRefresh) {
    const state = SUD.Storage.load();
    const list = state.missions.filter((m) => m.type === activeSubTab);

    let resetBannerHtml = '';
    if (activeSubTab === 'daily') {
      resetBannerHtml = `
        <div class="info-banner">
          ${SUD.Icons.render('refresh', 'svg-icon-sm')}
          <span>Misi direset setiap hari pukul 00.00</span>
        </div>
      `;
    } else if (activeSubTab === 'weekly') {
      resetBannerHtml = `
        <div class="info-banner">
          ${SUD.Icons.render('refresh', 'svg-icon-sm')}
          <span>Misi mingguan direset setiap Senin pukul 00.00</span>
        </div>
      `;
    }

    let listHtml = '';
    if (list.length === 0) {
      const typeLabel =
        activeSubTab === 'daily'
          ? 'harian'
          : activeSubTab === 'weekly'
          ? 'mingguan'
          : 'sekali saja';
      listHtml = `
        <div class="empty-state">
          <div class="empty-icon">${SUD.Icons.render('missionCheck', 'svg-icon-lg')}</div>
          <h3 class="empty-title">Belum ada misi ${typeLabel}</h3>
          <p class="empty-desc">Tambahkan misi ${typeLabel} pertamamu dan mulai kumpulkan poin.</p>
          <button type="button" class="btn btn-primary btn-sm" id="empty-add-mission">
            ${SUD.Icons.render('plus', 'svg-icon-sm')}
            <span>Tambah Misi</span>
          </button>
        </div>
      `;
    } else if (activeSubTab === 'once') {
      const activeOnce = list.filter((m) => !SUD.Points.isMissionCompleted(m));
      const doneOnce = list.filter((m) => SUD.Points.isMissionCompleted(m));

      listHtml = `
        ${
          activeOnce.length > 0
            ? `<div class="item-list">${activeOnce
                .map((m) => renderMissionCard(m, false))
                .join('')}</div>`
            : `<div class="empty-state" style="padding:20px 16px;">
                <p class="empty-desc">Semua misi sekali saja sudah diselesaikan.</p>
              </div>`
        }
        ${
          doneOnce.length > 0
            ? `
            <div class="section-header">
              <h2 class="section-title">Sudah Selesai</h2>
              <span class="section-badge">${doneOnce.length}</span>
            </div>
            <div class="item-list">
              ${doneOnce.map((m) => renderMissionCard(m, true)).join('')}
            </div>
          `
            : ''
        }
      `;
    } else {
      const activeItems = list.filter((m) => !SUD.Points.isMissionCompleted(m));
      const doneItems = list.filter((m) => SUD.Points.isMissionCompleted(m));
      const ordered = activeItems.concat(doneItems);
      listHtml = `
        <div class="item-list">
          ${ordered
            .map((m) => renderMissionCard(m, SUD.Points.isMissionCompleted(m)))
            .join('')}
        </div>
      `;
    }

    sectionContainer.innerHTML = `
      <div class="tabs-bar" role="tablist">
        <button type="button" class="tab-btn ${activeSubTab === 'daily' ? 'active' : ''}" data-subtab="daily">Harian</button>
        <button type="button" class="tab-btn ${activeSubTab === 'weekly' ? 'active' : ''}" data-subtab="weekly">Mingguan</button>
        <button type="button" class="tab-btn ${activeSubTab === 'once' ? 'active' : ''}" data-subtab="once">Sekali Saja</button>
      </div>

      ${resetBannerHtml}

      <div style="margin-bottom:14px;">
        <button type="button" class="btn btn-primary btn-block" id="add-mission-btn">
          ${SUD.Icons.render('plus', 'svg-icon-sm')}
          <span>Tambah Misi</span>
        </button>
      </div>

      ${listHtml}
    `;

    sectionContainer.querySelectorAll('[data-subtab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        activeSubTab = tabBtn.getAttribute('data-subtab');
        fullRefresh();
      });
    });

    document.getElementById('add-mission-btn').addEventListener('click', () => {
      openMissionModal(null, fullRefresh);
    });
    const emptyAddBtn = document.getElementById('empty-add-mission');
    if (emptyAddBtn) {
      emptyAddBtn.addEventListener('click', () => {
        openMissionModal(null, fullRefresh);
      });
    }

    sectionContainer.querySelectorAll('[data-complete-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-complete-mission');
        const res = SUD.Points.completeMission(id);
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
        fullRefresh();
      });
    });

    sectionContainer.querySelectorAll('[data-edit-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit-mission');
        const current = SUD.Storage.load().missions.find((m) => m.id === id);
        if (current && !current.pendingDeleteOn) {
          openMissionModal(current, fullRefresh);
        }
      });
    });

    sectionContainer.querySelectorAll('[data-delete-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-delete-mission');
        const target = SUD.Storage.load().missions.find((m) => m.id === id);
        if (!target) return;

        SUD.UI.confirmDialog({
          title: 'Hapus Misi',
          message:
            'Misi akan dihapus besok pukul 00.00. Sampai saat itu tidak bisa dipakai, dan kamu bisa membatalkannya.',
          confirmText: 'Jadwalkan Hapus',
          danger: true,
          onConfirm: () => {
            const res = SUD.Storage.update((s) => {
              const m = s.missions.find((item) => item.id === id);
              if (m) m.pendingDeleteOn = SUD.DateUtil.getTomorrowDateKey();
            });
            if (!res.ok) {
              SUD.Sound.playError();
              SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
              return;
            }
            SUD.UI.showToast('Misi dijadwalkan hapus besok pukul 00.00.', 'info');
            fullRefresh();
          }
        });
      });
    });

    sectionContainer.querySelectorAll('[data-cancel-delete-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cancel-delete-mission');
        const res = SUD.Storage.update((s) => {
          const m = s.missions.find((item) => item.id === id);
          if (m) m.pendingDeleteOn = null;
        });
        if (!res.ok) {
          SUD.Sound.playError();
          SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
          return;
        }
        SUD.UI.showToast('Penghapusan misi dibatalkan.', 'success');
        fullRefresh();
      });
    });
  }

  function render(container) {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Misi</h1>
          <p class="page-subtitle">Selesaikan misi untuk meraih poin & EXP</p>
        </div>
        <button type="button" class="icon-btn" id="missions-calendar-btn" aria-label="Kalender misi">
          ${SUD.Icons.render('calendar')}
        </button>
      </div>

      <div class="section-tabs-bar" role="tablist">
        <button type="button" class="tab-btn ${activeSection === 'main' ? 'active' : ''}" data-section="main">Misi Utama</button>
        <button type="button" class="tab-btn ${activeSection === 'targets' ? 'active' : ''}" data-section="targets">Target</button>
        <button type="button" class="tab-btn ${activeSection === 'mini' ? 'active' : ''}" data-section="mini">Misi Kecil</button>
      </div>

      <div id="missions-section-body"></div>
    `;

    document.getElementById('missions-calendar-btn').addEventListener('click', () => {
      SUD.Pages.Calendar.render(container, () => render(container));
    });

    container.querySelectorAll('[data-section]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSection = btn.getAttribute('data-section');
        render(container);
      });
    });

    const sectionBody = document.getElementById('missions-section-body');
    const refresh = () => render(container);

    if (activeSection === 'targets') {
      SUD.Pages.Targets.renderSection(sectionBody, refresh);
    } else if (activeSection === 'mini') {
      SUD.Pages.MiniMissions.renderSection(sectionBody, refresh);
    } else {
      renderMainMissions(sectionBody, refresh);
    }
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.Missions = { render };
})(window);
