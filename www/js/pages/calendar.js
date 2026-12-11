// Halaman Kalender (diakses dari ikon kalender di halaman Misi): Kalender bulanan, rincian tanggal, dan atur diskon
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  const BULAN_NAMA = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth(); // 0..11
  let selectedDateKey = SUD.DateUtil.getLocalDateKey();

  function formatDateKeyReadable(dateKey) {
    const parts = String(dateKey || '').split('-');
    if (parts.length !== 3) return dateKey;
    const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
    return `${Number(parts[2])} ${BULAN_NAMA[mIdx]} ${parts[0]}`;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function makeDateKey(y, mZeroBased, d) {
    return `${y}-${pad2(mZeroBased + 1)}-${pad2(d)}`;
  }

  function openCreateDiscountModal(dateKey, onSaved) {
    const state = SUD.Storage.load();
    const eligibleRewards = (state.rewards || []).filter((r) => !r.pendingDeleteOn);

    if (eligibleRewards.length === 0) {
      SUD.UI.showToast('Belum ada hadiah yang tersedia untuk didiskon.', 'info');
      return;
    }

    const parts = dateKey.split('-');
    const targetDt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    const weekKey = SUD.DateUtil.getLocalWeekKey(targetDt);
    const usedQuota = SUD.Points.getDiscountsInWeek(state, weekKey).length;

    SUD.UI.openModal({
      title: `Buat Diskon (${formatDateKeyReadable(dateKey)})`,
      bodyHtml: `
        <form id="discount-form" novalidate>
          <p style="margin:0 0 10px;font-size:12.5px;color:var(--text-secondary);">
            Kuota minggu tersebut: ${usedQuota}/2 hari diskon. Diskon tidak dapat diedit setelah dibuat.
          </p>

          <div class="form-group">
            <label class="form-label" for="dc-percent">Potongan Diskon (1–75%) *</label>
            <input
              type="number"
              id="dc-percent"
              class="form-input"
              min="1"
              max="75"
              step="1"
              placeholder="Contoh: 25"
              required
            />
            <p id="dc-percent-err" class="form-error hidden"></p>
          </div>

          <div class="form-group">
            <label class="form-label">Pilih Hadiah *</label>
            <div class="checkbox-list">
              ${eligibleRewards
                .map(
                  (r) => `
                <label class="checkbox-item">
                  <input type="checkbox" name="dc-rewards" value="${SUD.UI.escapeHtml(r.id)}" />
                  <span style="flex:1;min-width:0;">${SUD.UI.escapeHtml(r.name)}</span>
                  <span style="font-size:12px;color:var(--gold-400);font-weight:700;">${r.price} poin</span>
                </label>
              `
                )
                .join('')}
            </div>
            <p id="dc-rewards-err" class="form-error hidden"></p>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="dc-cancel">Batal</button>
            <button type="submit" class="btn btn-primary btn-sm">Simpan Diskon</button>
          </div>
        </form>
      `,
      onMount: () => {
        document.getElementById('dc-cancel').addEventListener('click', SUD.UI.closeModal);
        document.getElementById('discount-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const pctErr = document.getElementById('dc-percent-err');
          const rewErr = document.getElementById('dc-rewards-err');
          pctErr.classList.add('hidden');
          rewErr.classList.add('hidden');

          const rawPct = document.getElementById('dc-percent').value.trim();
          const pct = Number(rawPct);
          const checkedIds = Array.from(
            document.querySelectorAll('input[name="dc-rewards"]:checked')
          ).map((el) => el.value);

          let valid = true;
          if (!rawPct || !Number.isInteger(pct) || pct < 1 || pct > 75) {
            pctErr.textContent = 'Potongan harus bilangan bulat 1–75%.';
            pctErr.classList.remove('hidden');
            valid = false;
          }
          if (checkedIds.length === 0) {
            rewErr.textContent = 'Pilih minimal 1 hadiah.';
            rewErr.classList.remove('hidden');
            valid = false;
          }
          if (!valid) return;

          const res = SUD.Points.createDiscount({
            date: dateKey,
            percent: pct,
            rewardIds: checkedIds
          });
          if (!res.ok) {
            SUD.Sound.playError();
            SUD.UI.showToast(res.error, 'error');
            return;
          }

          SUD.UI.closeModal();
          SUD.UI.showToast(`Diskon ${pct}% dijadwalkan untuk ${formatDateKeyReadable(dateKey)}.`, 'success');
          if (typeof onSaved === 'function') onSaved();
        });
      }
    });
  }

  function render(container, onBack) {
    const state = SUD.Storage.load();
    const todayKey = SUD.DateUtil.getLocalDateKey();
    const tomorrowKey = SUD.DateUtil.getTomorrowDateKey();
    const maxDiscountKey = SUD.DateUtil.addDaysToDateKey(todayKey, 90);

    const activeSet = new Set((state.stats && state.stats.activeDates) || []);
    const streakSet = new Set(
      (state.history && Array.isArray(state.history.streakDays) && state.history.streakDays) || []
    );
    const discountMap = new Map();
    (state.discounts || []).forEach((d) => {
      if (d && d.date) discountMap.set(d.date, d);
    });
    const targetDeadlineSet = new Set(
      (state.targets || []).filter((t) => t && t.endDate).map((t) => t.endDate)
    );

    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Senin=0 ... Minggu=6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    let cellsHtml = '';
    for (let i = 0; i < startOffset; i += 1) {
      cellsHtml += '<div class="cal-day empty"></div>';
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateKey = makeDateKey(viewYear, viewMonth, d);
      const isSelected = dateKey === selectedDateKey;
      const isToday = dateKey === todayKey;

      const dots = [];
      if (activeSet.has(dateKey)) dots.push('<span class="cal-dot active"></span>');
      if (streakSet.has(dateKey)) dots.push('<span class="cal-dot streak"></span>');
      if (discountMap.has(dateKey)) dots.push('<span class="cal-dot discount"></span>');
      if (targetDeadlineSet.has(dateKey)) dots.push('<span class="cal-dot target"></span>');

      cellsHtml += `
        <button
          type="button"
          class="cal-day ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}"
          data-cal-date="${dateKey}"
        >
          <span>${d}</span>
          <span class="cal-dots">${dots.join('')}</span>
        </button>
      `;
    }

    // Rincian tanggal terpilih
    const selectedDiscount = discountMap.get(selectedDateKey) || null;
    const selectedTargets = (state.targets || []).filter(
      (t) => t && t.endDate === selectedDateKey
    );
    const selectedTransactions = (state.transactions || []).filter(
      (tx) => SUD.DateUtil.getLocalDateKey(tx.timestamp) === selectedDateKey
    );

    const canCreateDiscountOnDate =
      !selectedDiscount &&
      selectedDateKey >= tomorrowKey &&
      selectedDateKey <= maxDiscountKey;
    const canCancelSelectedDiscount =
      Boolean(selectedDiscount) && selectedDateKey >= tomorrowKey;

    let discountSectionHtml = '';
    if (selectedDiscount) {
      const rewardNames = (selectedDiscount.rewardIds || []).map((rid) => {
        const found = (state.rewards || []).find((r) => r.id === rid);
        return found ? found.name : '(Hadiah terhapus)';
      });
      discountSectionHtml = `
        <div class="card" style="margin-bottom:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
            <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;color:var(--text-primary);">
              <span style="color:var(--green-400);display:flex;">${SUD.Icons.render('tag', 'svg-icon-sm')}</span>
              Diskon ${selectedDiscount.percent}%
            </span>
            ${
              canCancelSelectedDiscount
                ? `<button type="button" class="btn btn-danger btn-sm" id="cal-cancel-discount" data-discount-id="${SUD.UI.escapeHtml(selectedDiscount.id)}">Batalkan Diskon</button>`
                : '<span class="section-badge">Terkunci</span>'
            }
          </div>
          <div style="font-size:12.5px;color:var(--text-secondary);">
            Berlaku untuk: ${rewardNames.map((n) => SUD.UI.escapeHtml(n)).join(', ') || '-'}
          </div>
        </div>
      `;
    } else if (canCreateDiscountOnDate) {
      discountSectionHtml = `
        <div class="card" style="margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div>
            <div style="font-weight:700;font-size:13.5px;">Belum ada diskon</div>
            <div style="font-size:12px;color:var(--text-secondary);">Jadwalkan diskon hadiah untuk tanggal ini</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="cal-create-discount">
            ${SUD.Icons.render('tag', 'svg-icon-sm')}
            <span>Buat Diskon</span>
          </button>
        </div>
      `;
    }

    let targetsSectionHtml = '';
    if (selectedTargets.length > 0) {
      targetsSectionHtml = `
        <div class="card" style="margin-bottom:10px;">
          <div style="font-weight:700;font-size:13.5px;margin-bottom:6px;display:flex;align-items:center;gap:6px;">
            <span style="color:var(--red-400);display:flex;">${SUD.Icons.render('target', 'svg-icon-sm')}</span>
            <span>Batas Akhir Target</span>
          </div>
          <div class="item-list">
            ${selectedTargets
              .map(
                (t) => `
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;">
                <span>${SUD.UI.escapeHtml(t.name)} (${t.currentProgress}/${t.targetValue} ${SUD.UI.escapeHtml(t.unit)})</span>
                <span class="section-badge">${
                  t.status === 'completed' ? 'Selesai' : t.status === 'failed' ? 'Gagal' : 'Aktif'
                }</span>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    }

    let txSectionHtml = '';
    if (selectedTransactions.length === 0) {
      txSectionHtml = `
        <div class="card">
          <p style="margin:0;font-size:13px;color:var(--text-muted);text-align:center;">
            Tidak ada transaksi pada tanggal ini.
          </p>
        </div>
      `;
    } else {
      txSectionHtml = `
        <div class="card">
          <div style="font-weight:700;font-size:13.5px;margin-bottom:8px;">Transaksi (${selectedTransactions.length})</div>
          <div class="item-list">
            ${selectedTransactions
              .map((tx) => {
                const isIn = tx.direction === 'in';
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;padding:6px 0;border-bottom:1px solid var(--border-subtle);">
                    <div style="min-width:0;">
                      <div style="font-weight:600;color:var(--text-primary);">${SUD.UI.escapeHtml(tx.title)}</div>
                      <div style="font-size:11.5px;color:var(--text-muted);">${SUD.UI.escapeHtml(tx.category)} &middot; ${SUD.UI.escapeHtml(SUD.DateUtil.getLocalTimeHHMM(tx.timestamp))}</div>
                    </div>
                    <span class="tx-amount ${isIn ? 'in' : 'out'}">
                      ${isIn ? '+' : '-'}${tx.amount}
                    </span>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Kalender</h1>
          <p class="page-subtitle">Aktivitas, streak, batas target, & diskon</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="cal-back-btn">
          Kembali
        </button>
      </div>

      <section class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
          <button type="button" class="icon-btn icon-btn-sm" id="cal-prev-month" aria-label="Bulan sebelumnya">
            ${SUD.Icons.render('chevronLeft', 'svg-icon-sm')}
          </button>
          <div style="font-weight:700;font-size:15px;">${BULAN_NAMA[viewMonth]} ${viewYear}</div>
          <button type="button" class="icon-btn icon-btn-sm" id="cal-next-month" aria-label="Bulan berikutnya">
            ${SUD.Icons.render('chevronRight', 'svg-icon-sm')}
          </button>
        </div>

        <div class="cal-grid" style="margin-bottom:6px;">
          <div class="cal-weekday">Sen</div>
          <div class="cal-weekday">Sel</div>
          <div class="cal-weekday">Rab</div>
          <div class="cal-weekday">Kam</div>
          <div class="cal-weekday">Jum</div>
          <div class="cal-weekday">Sab</div>
          <div class="cal-weekday">Min</div>
        </div>

        <div class="cal-grid">
          ${cellsHtml}
        </div>

        <div class="cal-legend">
          <span class="cal-legend-item"><span class="cal-dot active"></span> Aktif</span>
          <span class="cal-legend-item"><span class="cal-dot streak"></span> Streak</span>
          <span class="cal-legend-item"><span class="cal-dot discount"></span> Diskon</span>
          <span class="cal-legend-item"><span class="cal-dot target"></span> Batas Target</span>
        </div>
      </section>

      <div class="section-header">
        <h2 class="section-title">${formatDateKeyReadable(selectedDateKey)}</h2>
        <div style="display:flex;gap:6px;">
          ${activeSet.has(selectedDateKey) ? '<span class="section-badge">Aktif</span>' : ''}
          ${streakSet.has(selectedDateKey) ? '<span class="section-badge">Streak</span>' : ''}
        </div>
      </div>

      ${discountSectionHtml}
      ${targetsSectionHtml}
      ${txSectionHtml}
    `;

    document.getElementById('cal-back-btn').addEventListener('click', () => {
      if (typeof onBack === 'function') onBack();
    });

    document.getElementById('cal-prev-month').addEventListener('click', () => {
      viewMonth -= 1;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear -= 1;
      }
      render(container, onBack);
    });

    document.getElementById('cal-next-month').addEventListener('click', () => {
      viewMonth += 1;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear += 1;
      }
      render(container, onBack);
    });

    container.querySelectorAll('[data-cal-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedDateKey = btn.getAttribute('data-cal-date');
        render(container, onBack);
      });
    });

    const createBtn = document.getElementById('cal-create-discount');
    if (createBtn) {
      createBtn.addEventListener('click', () => {
        openCreateDiscountModal(selectedDateKey, () => render(container, onBack));
      });
    }

    const cancelBtn = document.getElementById('cal-cancel-discount');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        const discountId = cancelBtn.getAttribute('data-discount-id');
        SUD.UI.confirmDialog({
          title: 'Batalkan Diskon',
          message: `Yakin ingin membatalkan diskon pada ${formatDateKeyReadable(selectedDateKey)}?`,
          confirmText: 'Ya, Batalkan',
          danger: true,
          onConfirm: () => {
            const res = SUD.Points.cancelDiscount(discountId);
            if (!res.ok) {
              SUD.Sound.playError();
              SUD.UI.showToast(res.error, 'error');
              return;
            }
            SUD.UI.showToast('Diskon dibatalkan.', 'info');
            render(container, onBack);
          }
        });
      });
    }
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.Calendar = { render };
})(window);
