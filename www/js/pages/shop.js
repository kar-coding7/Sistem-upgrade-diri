// Halaman Toko: Hapus Tertunda, Perubahan Harga/Stok Tertunda, Anti-Nama Kembar, Efek Suara, dan Cek Gagal Simpan
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  function openRewardModal(existingReward, onSaved) {
    const isEdit = Boolean(existingReward);
    const pending = isEdit ? existingReward.pendingChanges : null;
    const initialPrice =
      pending && typeof pending.price === 'number'
        ? pending.price
        : isEdit
        ? existingReward.price
        : '';
    const initialStock =
      pending && typeof pending.dailyStock === 'number'
        ? pending.dailyStock
        : isEdit
        ? existingReward.dailyStock
        : '';

    SUD.UI.openModal({
      title: isEdit ? 'Edit Hadiah' : 'Tambah Hadiah',
      bodyHtml: `
        <form id="reward-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="r-name">Nama Hadiah *</label>
            <input
              type="text"
              id="r-name"
              class="form-input"
              placeholder="Contoh: Nonton anime 1 episode"
              maxlength="60"
              value="${isEdit ? SUD.UI.escapeHtml(existingReward.name) : ''}"
              required
            />
            <p id="r-name-err" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label" for="r-price">Harga (poin, min. 1) *</label>
            <input
              type="number"
              id="r-price"
              class="form-input"
              min="1"
              max="100000"
              step="1"
              placeholder="Contoh: 20"
              value="${initialPrice}"
              required
            />
            <p id="r-price-err" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label" for="r-stock">Stok per Hari (angka bulat, min. 1) *</label>
            <input
              type="number"
              id="r-stock"
              class="form-input"
              min="1"
              max="999"
              step="1"
              placeholder="Contoh: 6"
              value="${initialStock}"
              required
            />
            ${
              isEdit
                ? '<p style="margin:5px 0 0;font-size:12px;color:var(--text-muted);">Perubahan harga dan stok per hari mulai berlaku besok pukul 00.00.</p>'
                : ''
            }
            <p id="r-stock-err" class="form-error hidden"></p>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="r-cancel">Batal</button>
            <button type="submit" class="btn btn-primary btn-sm">Simpan</button>
          </div>
        </form>
      `,
      onMount: () => {
        const form = document.getElementById('reward-form');
        const nameInput = document.getElementById('r-name');
        const priceInput = document.getElementById('r-price');
        const stockInput = document.getElementById('r-stock');
        const nameErr = document.getElementById('r-name-err');
        const priceErr = document.getElementById('r-price-err');
        const stockErr = document.getElementById('r-stock-err');

        document.getElementById('r-cancel').addEventListener('click', SUD.UI.closeModal);

        form.addEventListener('submit', (e) => {
          e.preventDefault();
          nameErr.classList.add('hidden');
          priceErr.classList.add('hidden');
          stockErr.classList.add('hidden');

          const name = nameInput.value.trim();
          const rawPrice = priceInput.value.trim();
          const rawStock = stockInput.value.trim();
          const priceNum = Number(rawPrice);
          const stockNum = Number(rawStock);

          let valid = true;
          const currentState = SUD.Storage.load();

          if (!name) {
            nameErr.textContent = 'Nama hadiah wajib diisi.';
            nameErr.classList.remove('hidden');
            valid = false;
          } else if (name.length > 60) {
            nameErr.textContent = 'Nama hadiah maksimal 60 karakter.';
            nameErr.classList.remove('hidden');
            valid = false;
          } else if (
            SUD.Points.isDuplicateName(
              currentState.rewards,
              name,
              isEdit ? existingReward.id : null
            )
          ) {
            nameErr.textContent = SUD.Points.DUPLICATE_NAME_MSG;
            nameErr.classList.remove('hidden');
            valid = false;
          }

          if (!rawPrice || !Number.isInteger(priceNum) || priceNum < 1) {
            priceErr.textContent = 'Harga harus berupa angka bulat minimal 1.';
            priceErr.classList.remove('hidden');
            valid = false;
          } else if (priceNum > 100000) {
            priceErr.textContent = 'Harga maksimal 100.000 poin.';
            priceErr.classList.remove('hidden');
            valid = false;
          }

          if (!rawStock || !Number.isInteger(stockNum) || stockNum < 1) {
            stockErr.textContent = 'Stok per hari harus angka bulat minimal 1.';
            stockErr.classList.remove('hidden');
            valid = false;
          } else if (stockNum > 999) {
            stockErr.textContent = 'Stok per hari maksimal 999.';
            stockErr.classList.remove('hidden');
            valid = false;
          }

          if (!valid) return;

          const todayKey = SUD.DateUtil.getLocalDateKey();
          const saveRes = SUD.Storage.update((state) => {
            if (isEdit) {
              const target = state.rewards.find((r) => r.id === existingReward.id);
              if (target) {
                target.name = name;
                if (priceNum !== target.price || stockNum !== target.dailyStock) {
                  // Perbaikan v2.0: jangan mengundur tanggal berlaku jika nilai tertunda tidak berubah
                  const samePending =
                    target.pendingChanges &&
                    target.pendingChanges.price === priceNum &&
                    target.pendingChanges.dailyStock === stockNum;
                  target.pendingChanges = {
                    applyOn: samePending
                      ? target.pendingChanges.applyOn
                      : SUD.DateUtil.getTomorrowDateKey(),
                    price: priceNum,
                    dailyStock: stockNum
                  };
                } else {
                  target.pendingChanges = null;
                }
              }
            } else {
              state.rewards.push({
                id: SUD.Points.generateId('r'),
                name,
                price: priceNum,
                dailyStock: stockNum,
                usedToday: 0,
                lastResetDate: todayKey,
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

          SUD.UI.closeModal();
          SUD.UI.showToast(isEdit ? 'Hadiah diperbarui.' : 'Hadiah ditambahkan.', 'success');
          if (typeof onSaved === 'function') onSaved();
        });
      }
    });
  }

  function render(container) {
    const state = SUD.Storage.load();
    const { points, rewards, myRewards } = state;

    let rewardsListHtml = '';
    if (rewards.length === 0) {
      rewardsListHtml = `
        <div class="empty-state">
          <div class="empty-icon">${SUD.Icons.render('shopBag', 'svg-icon-lg')}</div>
          <h3 class="empty-title">Toko masih kosong</h3>
          <p class="empty-desc">Tambahkan hadiah buatanmu sendiri, misalnya nonton anime, jajan favorit, atau waktu santai.</p>
          <button type="button" class="btn btn-primary btn-sm" id="empty-add-reward">
            ${SUD.Icons.render('plus', 'svg-icon-sm')}
            <span>Tambah Hadiah</span>
          </button>
        </div>
      `;
    } else {
      rewardsListHtml = `
        <div class="item-list">
          ${rewards
            .map((r) => {
              const remaining = SUD.Points.getRemainingStock(r);
              const outOfStock = remaining <= 0;
              const isPendingDelete = Boolean(r.pendingDeleteOn);
              const hasPendingChanges = !isPendingDelete && Boolean(r.pendingChanges);
              const pricing = SUD.Points.getRewardPricingToday(state, r);

              return `
                <div class="item-card ${isPendingDelete ? 'is-completed' : ''}">
                  <div class="item-card-top">
                    <div style="min-width:0;flex:1;">
                      <h4 class="item-title">${SUD.UI.escapeHtml(r.name)}</h4>
                      <div class="item-meta">
                        ${
                          pricing.hasDiscount
                            ? `<span class="price-strike">${pricing.originalPrice} poin</span>
                               <span class="points-pill">
                                 ${SUD.Icons.render('starCoin', 'svg-icon-sm')}
                                 ${pricing.finalPrice} poin
                               </span>
                               <span class="discount-badge">-${pricing.percent}%</span>`
                            : `<span class="points-pill">
                                 ${SUD.Icons.render('starCoin', 'svg-icon-sm')}
                                 ${pricing.finalPrice} poin
                               </span>`
                        }
                        <span class="stock-badge ${outOfStock ? 'empty' : ''}">
                          Stok: ${remaining}/${r.dailyStock}
                        </span>
                        ${
                          isPendingDelete
                            ? '<span class="pending-badge">Akan dihapus besok</span>'
                            : ''
                        }
                      </div>
                      ${
                        hasPendingChanges
                          ? `<div class="pending-note">Berlaku besok: harga ${r.pendingChanges.price}, stok ${r.pendingChanges.dailyStock}/hari</div>`
                          : ''
                      }
                    </div>
                    <button
                      type="button"
                      class="btn ${isPendingDelete ? 'btn-secondary' : 'btn-primary'} btn-sm"
                      data-redeem-reward="${SUD.UI.escapeHtml(r.id)}"
                      data-expected-price="${pricing.finalPrice}"
                      ${isPendingDelete ? 'disabled' : ''}
                    >
                      Tukar
                    </button>
                  </div>

                  <div class="item-actions-row">
                    <span style="font-size:12px;color:var(--text-muted);">
                      ${
                        isPendingDelete
                          ? 'Menunggu dihapus pukul 00.00'
                          : outOfStock
                          ? 'Stok hari ini habis (reset 00.00)'
                          : 'Tersedia hari ini'
                      }
                    </span>
                    <div class="item-crud-btns">
                      ${
                        isPendingDelete
                          ? `<button
                              type="button"
                              class="btn btn-secondary btn-sm"
                              data-cancel-delete-reward="${SUD.UI.escapeHtml(r.id)}"
                            >
                              Batalkan hapus
                            </button>`
                          : ''
                      }
                      <button
                        type="button"
                        class="icon-btn icon-btn-sm"
                        data-edit-reward="${SUD.UI.escapeHtml(r.id)}"
                        aria-label="Edit hadiah"
                        ${isPendingDelete ? 'disabled' : ''}
                      >
                        ${SUD.Icons.render('edit', 'svg-icon-sm')}
                      </button>
                      ${
                        !isPendingDelete
                          ? `<button
                              type="button"
                              class="icon-btn icon-btn-sm danger"
                              data-delete-reward="${SUD.UI.escapeHtml(r.id)}"
                              aria-label="Hapus hadiah"
                            >
                              ${SUD.Icons.render('trash', 'svg-icon-sm')}
                            </button>`
                          : ''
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

    let myRewardsHtml = '';
    if (myRewards.length === 0) {
      myRewardsHtml = `
        <div class="empty-state" style="padding:20px 16px;">
          <p class="empty-desc">Belum ada hadiah yang ditukar.</p>
        </div>
      `;
    } else {
      myRewardsHtml = `
        <div class="item-list">
          ${myRewards
            .map(
              (item) => `
            <div class="item-card ${item.used ? 'is-completed' : ''}">
              <div class="item-card-top">
                <div style="min-width:0;flex:1;">
                  <h4 class="item-title">${SUD.UI.escapeHtml(item.name)}</h4>
                  <div class="item-meta">
                    <span>Ditukar: ${SUD.UI.escapeHtml(SUD.DateUtil.formatDateTime(item.redeemedAt))}</span>
                  </div>
                </div>
                <button
                  type="button"
                  class="btn ${item.used ? 'btn-secondary' : 'btn-primary'} btn-sm"
                  data-use-myreward="${SUD.UI.escapeHtml(item.id)}"
                  ${item.used ? 'disabled' : ''}
                >
                  Sudah dipakai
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
      <div class="page-header">
        <div>
          <h1 class="page-title">Toko Hadiah</h1>
          <p class="page-subtitle">Tukar poin dengan hadiah buatanmu</p>
        </div>
        <span class="points-pill">
          ${SUD.Icons.render('starCoin', 'svg-icon-sm')}
          ${points.balance.toLocaleString('id-ID')}
        </span>
      </div>

      <div style="margin-bottom:14px;">
        <button type="button" class="btn btn-primary btn-block" id="add-reward-btn">
          ${SUD.Icons.render('plus', 'svg-icon-sm')}
          <span>Tambah Hadiah</span>
        </button>
      </div>

      ${rewardsListHtml}

      <div class="section-header" style="margin-top:24px;">
        <h2 class="section-title">Hadiah Saya</h2>
        <span class="section-badge">${myRewards.filter((i) => !i.used).length} siap pakai</span>
      </div>

      ${myRewardsHtml}
    `;

    document.getElementById('add-reward-btn').addEventListener('click', () => {
      openRewardModal(null, () => render(container));
    });

    const emptyAddBtn = document.getElementById('empty-add-reward');
    if (emptyAddBtn) {
      emptyAddBtn.addEventListener('click', () => {
        openRewardModal(null, () => render(container));
      });
    }

    container.querySelectorAll('[data-redeem-reward]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-redeem-reward');
        const expectedPrice = Number(btn.getAttribute('data-expected-price'));
        const res = SUD.Points.redeemReward(
          id,
          Number.isFinite(expectedPrice) ? expectedPrice : undefined
        );
        if (!res.ok) {
          SUD.Sound.playError();
          SUD.UI.showToast(res.error, 'error');
          render(container);
          return;
        }
        SUD.Sound.playRewardRedeem();
        SUD.UI.showToast('Hadiah berhasil ditukar! Cek di Hadiah Saya.', 'success');
        SUD.UI.showAchievementToast(res.newlyUnlocked);
        render(container);
      });
    });

    container.querySelectorAll('[data-edit-reward]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit-reward');
        const current = SUD.Storage.load().rewards.find((r) => r.id === id);
        if (current && !current.pendingDeleteOn) {
          openRewardModal(current, () => render(container));
        }
      });
    });

    container.querySelectorAll('[data-delete-reward]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-delete-reward');
        const target = SUD.Storage.load().rewards.find((r) => r.id === id);
        if (!target) return;

        SUD.UI.confirmDialog({
          title: 'Hapus Hadiah',
          message:
            'Hadiah akan dihapus besok pukul 00.00. Sampai saat itu tidak bisa dipakai, dan kamu bisa membatalkannya.',
          confirmText: 'Jadwalkan Hapus',
          danger: true,
          onConfirm: () => {
            const res = SUD.Storage.update((s) => {
              const r = s.rewards.find((item) => item.id === id);
              if (r) r.pendingDeleteOn = SUD.DateUtil.getTomorrowDateKey();
            });
            if (!res.ok) {
              SUD.Sound.playError();
              SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
              return;
            }
            SUD.UI.showToast('Hadiah dijadwalkan hapus besok pukul 00.00.', 'info');
            render(container);
          }
        });
      });
    });

    container.querySelectorAll('[data-cancel-delete-reward]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cancel-delete-reward');
        const res = SUD.Storage.update((s) => {
          const r = s.rewards.find((item) => item.id === id);
          if (r) r.pendingDeleteOn = null;
        });
        if (!res.ok) {
          SUD.Sound.playError();
          SUD.UI.showToast(SUD.Points.STORAGE_FAIL_MSG, 'error');
          return;
        }
        SUD.UI.showToast('Penghapusan hadiah dibatalkan.', 'success');
        render(container);
      });
    });

    container.querySelectorAll('[data-use-myreward]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-use-myreward');
        const res = SUD.Points.markMyRewardUsed(id);
        if (!res.ok) {
          SUD.Sound.playError();
          SUD.UI.showToast(res.error, 'error');
          return;
        }
        SUD.UI.showToast('Hadiah ditandai sudah dipakai.', 'success');
        render(container);
      });
    });
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.Shop = { render };
})(window);
