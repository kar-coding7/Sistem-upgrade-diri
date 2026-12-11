// Halaman Pencapaian (diakses dari Profil): 12 lencana ikon SVG tanpa poin atau EXP
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  function render(container, onBack) {
    const state = SUD.Storage.load();
    const badges = SUD.Achievements.getAllWithProgress(state);
    const unlockedCount = badges.filter((b) => b.unlocked).length;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Pencapaian</h1>
          <p class="page-subtitle">${unlockedCount} dari ${badges.length} lencana terbuka</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="ach-back-btn">
          Kembali
        </button>
      </div>

      <div class="badge-grid">
        ${badges
          .map((b) => {
            const pct = Math.min(100, Math.round((b.current / b.target) * 100));
            return `
              <div class="badge-card ${b.unlocked ? '' : 'locked'}">
                <div class="badge-icon-wrap">
                  ${SUD.Icons.render(b.icon)}
                </div>
                <div style="font-weight:700;font-size:13.5px;color:var(--text-primary);line-height:1.25;">
                  ${SUD.UI.escapeHtml(b.title)}
                </div>
                <div style="font-size:11.5px;color:var(--text-secondary);line-height:1.35;">
                  ${SUD.UI.escapeHtml(b.desc)}
                </div>
                <div class="progress-track" style="height:6px;margin-top:2px;">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
                <div style="font-size:11px;color:${b.unlocked ? 'var(--green-400)' : 'var(--text-muted)'};font-weight:600;">
                  ${
                    b.unlocked
                      ? `Terbuka: ${SUD.UI.escapeHtml(SUD.DateUtil.formatDateTime(b.unlockedAt))}`
                      : `Progres: ${b.current}/${b.target}`
                  }
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    document.getElementById('ach-back-btn').addEventListener('click', () => {
      if (typeof onBack === 'function') onBack();
    });
  }

  SUD.Pages = SUD.Pages || {};
  SUD.Pages.Achievements = { render };
})(window);
