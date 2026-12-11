// Halaman Dompet: Kartu Total Poin & Riwayat Transaksi (terbaru di atas, tanpa tombol hapus)
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  function render(container) {
    const state = SUD.Storage.load();
    const { points, transactions } = state;

    let historyHtml = '';
    if (transactions.length === 0) {
      historyHtml = `
        <div class="empty-state">
          <div class="empty-icon">${SUD.Icons.render('wallet', 'svg-icon-lg')}</div>
          <h3 class="empty-title">Belum ada riwayat transaksi</h3>
          <p class="empty-desc">Selesaikan misi atau tukar hadiah untuk melihat catatan poin masuk dan keluar di sini.</p>
        </div>
      `;
    } else {
      historyHtml = `
        <div class="item-list">
          ${transactions
            .map((tx) => {
              const isIn = tx.direction === 'in';
              const sign = isIn ? '+' : '-';
              return `
                <div class="tx-card">
                  <div class="tx-left">
                    <div class="tx-icon-wrap ${isIn ? 'in' : 'out'}">
                      ${SUD.Icons.render(isIn ? 'arrowUp' : 'arrowDown', 'svg-icon-sm')}
                    </div>
                    <div class="tx-info">
                      <p class="tx-title">${SUD.UI.escapeHtml(tx.title)}</p>
                      <p class="tx-sub">
                        ${SUD.UI.escapeHtml(tx.category)} &middot; ${SUD.UI.escapeHtml(SUD.DateUtil.formatDateTime(tx.timestamp))}
                      </p>
                    </div>
                  </div>
                  <div class="tx-amount ${isIn ? 'in' : 'out'}">
                    ${sign}${tx.amount.toLocaleString('id-ID')}
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Dompet</h1>
          <p class="page-subtitle">Catatan keluar masuk poinmu</p>
        </div>
      </div>

      <section class="card card-gold" aria-label="Total Poin">
        <div class="card-gold-label">
          <span style="color:var(--gold-400);display:flex;">${SUD.Icons.render('starCoin', 'svg-icon-sm')}</span>
          <span>Total Poin Saat Ini</span>
        </div>
        <div class="points-value-lg">
          <span>${points.balance.toLocaleString('id-ID')}</span>
          <span class="points-unit">Poin</span>
        </div>
      </section>

      <div class="section-header">
        <h2 class="section-title">Riwayat Transaksi</h2>
        <span class="section-badge">${transactions.length} catatan</span>
      </div>

      ${historyHtml}
    `;
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.Wallet = { render };
})(window);
