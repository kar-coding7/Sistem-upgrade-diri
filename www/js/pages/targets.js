// Bagian Target di halaman Misi: Buat Target (batas anti bonus berlebihan), Tambah Progres, Hapus Tertunda, Riwayat Target
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  function openCreateTargetModal(onSaved) {
    const state = SUD.Storage.load();
    const { eligibleCount, totalDailyPoints } = SUD.Points.getEligibleDailyPointsForTarget(state);

    SUD.UI.openModal({
      title: 'Buat Target Baru',
      bodyHtml: `
        ${
          eligibleCount < 1
            ? `<div class="info-banner" style="background:var(--red-soft);border-color:var(--red-border);color:#fecaca;">
                ${SUD.Icons.render('info', 'svg-icon-sm')}
                <span>${SUD.UI.escapeHtml(SUD.Points.TARGET_NO_DAILY_MSG)}</span>
              </div>`
            : ''
        }
        <form id="target-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="tg-name">Nama Target *</label>
            <input type="text" id="tg-name" class="form-input" placeholder="Contoh: Tantangan Push Up" maxlength="60" required />
            <p id="tg-name-err" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label" for="tg-duration">Durasi (3–90 hari) *</label>
            <input type="number" id="tg-duration" class="form-input" min="3" max="90" step="1" value="7" placeholder="Contoh: 30" required />
            <p id="tg-duration-err" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label" for="tg-value">Jumlah Target (min. sama dengan durasi) *</label>
            <input type="number" id="tg-value" class="form-input" min="3" max="1000000" step="1" placeholder="Contoh: 500" required />
            <p id="tg-value-help" style="margin:5px 0 0;font-size:12px;color:var(--text-muted);">Minimal target: 7 (sesuai durasi hari).</p>
            <p id="tg-value-err" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label" for="tg-unit">Satuan *</label>
            <input type="text" id="tg-unit" class="form-input" placeholder="Contoh: push up" maxlength="24" required />
            <p id="tg-unit-err" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label" for="tg-bonus">Bonus Poin Saat Selesai *</label>
            <input type="number" id="tg-bonus" class="form-input" min="1" max="100000" step="1" placeholder="Contoh: 50" required />
            <p id="tg-bonus-help" style="margin:5px 0 0;font-size:12px;color:var(--gold-400);"></p>
            <p id="tg-bonus-err" class="form-error hidden"></p>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="tg-cancel">Batal</button>
            <button type="submit" class="btn btn-primary btn-sm">Simpan Target</button>
          </div>
        </form>
      `,
      onMount: () => {
        const durInput = document.getElementById('tg-duration');
        const valHelp = document.getElementById('tg-value-help');
        const bonusHelp = document.getElementById('tg-bonus-help');

        function updateLimitHints() {
          const rawDur = Number(durInput.value.trim());
          const effectiveDur =
            Number.isInteger(rawDur) && rawDur >= 3 && rawDur <= 90 ? rawDur : 3;
          valHelp.textContent = `Minimal target: ${effectiveDur} (sesuai durasi hari).`;
          if (eligibleCount < 1) {
            bonusHelp.textContent = 'Bonus maksimal: belum tersedia (butuh misi harian dari sebelum hari ini).';
          } else {
            const maxBonus = SUD.Points.getTargetBonusMax(totalDailyPoints, effectiveDur);
            bonusHelp.textContent = `Bonus maksimal: ${maxBonus.toLocaleString('id-ID')} poin`;
          }
        }

        updateLimitHints();
        durInput.addEventListener('input', updateLimitHints);

        document.getElementById('tg-cancel').addEventListener('click', SUD.UI.closeModal);
        document.getElementById('target-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = document.getElementById('tg-name').value.trim();
          const rawVal = document.getElementById('tg-value').value.trim();
          const unit = document.getElementById('tg-unit').value.trim();
          const rawDur = durInput.value.trim();
          const rawBonus = document.getElementById('tg-bonus').value.trim();

          const valNum = Number(rawVal);
          const durNum = Number(rawDur);
          const bonusNum = Number(rawBonus);

          const errs = {
            name: document.getElementById('tg-name-err'),
            val: document.getElementById('tg-value-err'),
            unit: document.getElementById('tg-unit-err'),
            dur: document.getElementById('tg-duration-err'),
            bonus: document.getElementById('tg-bonus-err')
          };
          Object.values(errs).forEach((el) => el.classList.add('hidden'));

          let valid = true;
          if (!name) {
            errs.name.textContent = 'Nama target wajib diisi.';
            errs.name.classList.remove('hidden');
            valid = false;
          }
          if (!rawDur || !Number.isInteger(durNum) || durNum < 3 || durNum > 90) {
            errs.dur.textContent = 'Durasi harus antara 3 sampai 90 hari.';
            errs.dur.classList.remove('hidden');
            valid = false;
          }
          if (!rawVal || !Number.isInteger(valNum) || valNum < 1) {
            errs.val.textContent = 'Jumlah target harus angka bulat minimal 1.';
            errs.val.classList.remove('hidden');
            valid = false;
          } else if (Number.isInteger(durNum) && durNum >= 3 && valNum < durNum) {
            errs.val.textContent = `Jumlah target minimal sama dengan durasi (${durNum}).`;
            errs.val.classList.remove('hidden');
            valid = false;
          }
          if (!unit) {
            errs.unit.textContent = 'Satuan wajib diisi.';
            errs.unit.classList.remove('hidden');
            valid = false;
          }
          if (!rawBonus || !Number.isInteger(bonusNum) || bonusNum < 1) {
            errs.bonus.textContent = 'Bonus poin harus angka bulat minimal 1.';
            errs.bonus.classList.remove('hidden');
            valid = false;
          } else if (eligibleCount >= 1 && Number.isInteger(durNum) && durNum >= 3) {
            const maxBonus = SUD.Points.getTargetBonusMax(totalDailyPoints, durNum);
            if (bonusNum > maxBonus) {
              errs.bonus.textContent = `Bonus poin melebihi batas maksimal (${maxBonus} poin).`;
              errs.bonus.classList.remove('hidden');
              valid = false;
            }
          }

          if (!valid) return;

          const res = SUD.Points.createTarget({
            name,
            targetValue: valNum,
            unit,
            durationDays: durNum,
            bonusPoints: bonusNum
          });

          if (!res.ok) {
            SUD.Sound.playError();
            SUD.UI.showToast(res.error, 'error');
            return;
          }

          SUD.UI.closeModal();
          SUD.UI.showToast('Target berhasil dibuat.', 'success');
          if (typeof onSaved === 'function') onSaved();
        });
      }
    });
  }

  function openProgressModal(target, onSaved) {
    const remainingToday = SUD.Points.getRemainingTargetProgressToday(target);
    const dailyMax = SUD.Points.getDailyTargetMax(target);

    SUD.UI.openModal({
      title: 'Tambah Progres Target',
      bodyHtml: `
        <form id="tg-progress-form" novalidate>
          <p style="margin:0 0 10px;font-size:13px;color:var(--text-secondary);">
            <strong>${SUD.UI.escapeHtml(target.name)}</strong><br/>
            Sisa jatah hari ini: <strong>${remainingToday}</strong> dari ${dailyMax} ${SUD.UI.escapeHtml(target.unit)}
          </p>
          <div class="form-group">
            <label class="form-label" for="tg-prog-amt">Jumlah Progres (${SUD.UI.escapeHtml(target.unit)}) *</label>
            <input type="number" id="tg-prog-amt" class="form-input" min="1" max="${remainingToday}" step="1" required />
            <p id="tg-prog-err" class="form-error hidden"></p>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="tg-prog-cancel">Batal</button>
            <button type="submit" class="btn btn-primary btn-sm">Simpan Progres</button>
          </div>
        </form>
      `,
      onMount: () => {
        document.getElementById('tg-prog-cancel').addEventListener('click', SUD.UI.closeModal);
        document.getElementById('tg-progress-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const errEl = document.getElementById('tg-prog-err');
          errEl.classList.add('hidden');
          const raw = document.getElementById('tg-prog-amt').value.trim();
          const amt = Number(raw);

          if (!raw || !Number.isInteger(amt) || amt < 1) {
            errEl.textContent = 'Masukkan angka bulat minimal 1.';
            errEl.classList.remove('hidden');
            return;
          }

          const res = SUD.Points.addTargetProgress(target.id, amt);
          if (!res.ok) {
            SUD.Sound.playError();
            SUD.UI.showToast(res.error, 'error');
            return;
          }

          SUD.UI.closeModal();
          if (res.targetCompleted) {
            SUD.Sound.playMilestoneOrTarget();
            SUD.UI.showToast(
              `Target selesai! +${res.bonusPoints} poin & +${res.expAdded} EXP`,
              'success'
            );
            if (res.leveledUp) {
              SUD.UI.showLevelUpDialog(res.levelInfo);
            }
          } else {
            SUD.Sound.playMissionComplete();
            SUD.UI.showToast('Progres target tercatat.', 'success');
          }
          SUD.UI.showAchievementToast(res.newlyUnlocked);
          if (typeof onSaved === 'function') onSaved();
        });
      }
    });
  }

  function renderSection(container, onRefresh) {
    const state = SUD.Storage.load();
    const targets = state.targets || [];
    const activeTargets = targets.filter((t) => t.status === 'active');
    const historyTargets = targets.filter((t) => t.status !== 'active');

    let activeHtml = '';
    if (activeTargets.length === 0) {
      activeHtml = `
        <div class="empty-state">
          <div class="empty-icon">${SUD.Icons.render('target', 'svg-icon-lg')}</div>
          <h3 class="empty-title">Belum ada target aktif</h3>
          <p class="empty-desc">Buat target (3–90 hari) untuk meraih bonus poin dan +100 EXP.</p>
        </div>
      `;
    } else {
      activeHtml = `
        <div class="item-list">
          ${activeTargets
            .map((t) => {
              const pct = Math.min(100, Math.round((t.currentProgress / t.targetValue) * 100));
              const daysLeft = SUD.Points.getTargetDaysLeft(t);
              const remainingToday = SUD.Points.getRemainingTargetProgressToday(t);
              const isPendingDelete = Boolean(t.pendingDeleteOn);
              const recentLogs = (t.logs || []).slice(0, 3);

              return `
                <div class="item-card ${isPendingDelete ? 'is-completed' : ''}">
                  <div class="item-card-top">
                    <div style="min-width:0;flex:1;">
                      <h4 class="item-title">${SUD.UI.escapeHtml(t.name)}</h4>
                      <div class="item-meta">
                        <span class="points-pill">
                          ${SUD.Icons.render('starCoin', 'svg-icon-sm')}
                          Bonus +${t.bonusPoints}
                        </span>
                        <span>Sisa ${daysLeft} hari</span>
                        ${
                          isPendingDelete
                            ? '<span class="pending-badge">Akan dihapus besok</span>'
                            : ''
                        }
                      </div>
                    </div>
                    <button
                      type="button"
                      class="btn ${isPendingDelete ? 'btn-secondary' : 'btn-primary'} btn-sm"
                      data-add-progress="${SUD.UI.escapeHtml(t.id)}"
                      ${isPendingDelete ? 'disabled' : ''}
                    >
                      Tambah Progres
                    </button>
                  </div>

                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-secondary);margin-bottom:5px;">
                      <span>${t.currentProgress}/${t.targetValue} ${SUD.UI.escapeHtml(t.unit)} (${pct}%)</span>
                      <span>Jatah hari ini: ${remainingToday}</span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill" style="width:${pct}%"></div>
                    </div>
                  </div>

                  ${
                    recentLogs.length > 0
                      ? `<div class="log-list">
                          ${recentLogs
                            .map(
                              (l) =>
                                `<div>+${l.amount} ${SUD.UI.escapeHtml(t.unit)} &middot; ${SUD.UI.escapeHtml(
                                  SUD.DateUtil.formatDateTime(l.timestamp)
                                )}</div>`
                            )
                            .join('')}
                        </div>`
                      : ''
                  }

                  <div class="item-actions-row">
                    <span style="font-size:12px;color:var(--text-muted);">
                      ${isPendingDelete ? 'Menunggu dihapus pukul 00.00' : '+100 EXP saat selesai'}
                    </span>
                    <div class="item-crud-btns">
                      ${
                        isPendingDelete
                          ? `<button type="button" class="btn btn-secondary btn-sm" data-cancel-delete-target="${SUD.UI.escapeHtml(
                              t.id
                            )}">Batalkan hapus</button>`
                          : `<button type="button" class="icon-btn icon-btn-sm danger" data-delete-target="${SUD.UI.escapeHtml(
                              t.id
                            )}" aria-label="Batalkan target">${SUD.Icons.render('trash', 'svg-icon-sm')}</button>`
                      }
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }

    let historyHtml = '';
    if (historyTargets.length > 0) {
      historyHtml = `
        <div class="section-header" style="margin-top:22px;">
          <h2 class="section-title">Riwayat Target</h2>
          <span class="section-badge">${historyTargets.length}</span>
        </div>
        <div class="item-list">
          ${historyTargets
            .map((t) => {
              const isDone = t.status === 'completed';
              return `
                <div class="item-card ${isDone ? '' : 'is-completed'}">
                  <div class="item-card-top">
                    <div style="min-width:0;flex:1;">
                      <h4 class="item-title">${SUD.UI.escapeHtml(t.name)}</h4>
                      <div class="item-meta">
                        <span>${t.currentProgress}/${t.targetValue} ${SUD.UI.escapeHtml(t.unit)}</span>
                        <span class="${isDone ? 'section-badge' : 'pending-badge'}">
                          ${isDone ? 'Selesai' : 'Gagal'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }

    container.innerHTML = `
      <div style="margin-bottom:14px;">
        <button type="button" class="btn btn-primary btn-block" id="add-target-btn" ${
          activeTargets.length >= 5 ? 'disabled' : ''
        }>
          ${SUD.Icons.render('plus', 'svg-icon-sm')}
          <span>Buat Target (${activeTargets.length}/5 aktif)</span>
        </button>
      </div>
      ${activeHtml}
      ${historyHtml}
    `;

    document.getElementById('add-target-btn').addEventListener('click', () => {
      openCreateTargetModal(onRefresh);
    });

    container.querySelectorAll('[data-add-progress]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-add-progress');
        const target = SUD.Storage.load().targets.find((t) => t.id === id);
        if (target && !target.pendingDeleteOn) {
          openProgressModal(target, onRefresh);
        }
      });
    });

    container.querySelectorAll('[data-delete-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-delete-target');
        SUD.UI.confirmDialog({
          title: 'Batalkan Target',
          message:
            'Target akan dihapus besok pukul 00.00. Sampai saat itu tidak bisa dipakai, dan kamu bisa membatalkannya.',
          confirmText: 'Jadwalkan Hapus',
          danger: true,
          onConfirm: () => {
            const res = SUD.Storage.update((s) => {
              const t = s.targets.find((item) => item.id === id);
              if (t) t.pendingDeleteOn = SUD.DateUtil.getTomorrowDateKey();
            });
            if (!res.ok) {
              SUD.Sound.playError();
              SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
              return;
            }
            SUD.UI.showToast('Target dijadwalkan hapus besok pukul 00.00.', 'info');
            onRefresh();
          }
        });
      });
    });

    container.querySelectorAll('[data-cancel-delete-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cancel-delete-target');
        const res = SUD.Storage.update((s) => {
          const t = s.targets.find((item) => item.id === id);
          if (t) t.pendingDeleteOn = null;
        });
        if (!res.ok) {
          SUD.Sound.playError();
          SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
          return;
        }
        SUD.UI.showToast('Penghapusan target dibatalkan.', 'success');
        onRefresh();
      });
    });
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.Targets = { renderSection };
})(window);
