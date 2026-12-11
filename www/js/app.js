// Penggerak utama aplikasi: navigasi 5 tab, penjaga jam, pengingat, suara, dan timer 30 detik tanpa lompat gulir
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});
  let currentTab = 'home';
  let pendingAutoRender = false;
  let lastClockTampered = null;

  function mountNavIcons() {
    document.querySelectorAll('.nav-icon[data-icon]').forEach((el) => {
      const iconName = el.getAttribute('data-icon');
      el.innerHTML = SUD.Icons.render(iconName);
    });
  }

  function updateBottomNav(visible) {
    const nav = document.getElementById('bottom-nav');
    const content = document.getElementById('app-content');
    if (!nav || !content) return;

    if (visible) {
      nav.classList.remove('hidden');
      content.classList.remove('no-nav');
    } else {
      nav.classList.add('hidden');
      content.classList.add('no-nav');
    }

    nav.querySelectorAll('.nav-item').forEach((btn) => {
      const tab = btn.getAttribute('data-tab');
      btn.classList.toggle('active', tab === currentTab);
    });
  }

  function prependBannersIfNeeded(content, state) {
    if (SUD.Reminders && SUD.Reminders.shouldShowInAppBanner()) {
      const remBanner = document.createElement('div');
      remBanner.className = 'reminder-banner';
      remBanner.innerHTML = `
        <span style="display:flex;align-items:center;gap:8px;">
          <span style="display:flex;color:var(--gold-400);">${SUD.Icons.render('bell', 'svg-icon-sm')}</span>
          <span>Pengingat: masih ada misi harian yang belum selesai hari ini.</span>
        </span>
        <button type="button" class="icon-btn icon-btn-sm" id="dismiss-reminder-banner" aria-label="Tutup pengingat">
          ${SUD.Icons.render('close', 'svg-icon-sm')}
        </button>
      `;
      content.insertBefore(remBanner, content.firstChild);
      const dismissBtn = document.getElementById('dismiss-reminder-banner');
      if (dismissBtn) {
        dismissBtn.addEventListener('click', () => {
          SUD.Reminders.dismissInAppBanner();
          remBanner.remove();
        });
      }
    }

    if (SUD.Points.isClockTampered(state)) {
      const banner = document.createElement('div');
      banner.className = 'warning-banner';
      banner.setAttribute('role', 'alert');
      banner.innerHTML =
        `<span style="display:flex;color:var(--red-400);">${SUD.Icons.render('info', 'svg-icon-sm')}</span>` +
        `<span>${SUD.UI.escapeHtml(SUD.Points.CLOCK_TAMPER_MSG)}</span>`;
      content.insertBefore(banner, content.firstChild);
    }
  }

  function renderCurrentView(options) {
    const opts = options || {};
    const preserveScroll = Boolean(opts.preserveScroll);
    const scrollToTop = Boolean(opts.scrollToTop);
    const savedScrollY = preserveScroll ? global.scrollY : 0;

    SUD.Points.syncPeriodResets();
    SUD.Reminders.checkAndNotify();
    const state = SUD.Storage.load();
    lastClockTampered = SUD.Points.isClockTampered(state);
    const content = document.getElementById('app-content');
    if (!content) return;

    if (!state.profile || !state.profile.onboarded) {
      updateBottomNav(false);
      SUD.Pages.Onboarding.render(content, () => {
        currentTab = 'home';
        renderCurrentView({ scrollToTop: true });
      });
      return;
    }

    updateBottomNav(true);

    switch (currentTab) {
      case 'home':
        SUD.Pages.Home.render(content, navigate);
        break;
      case 'missions':
        SUD.Pages.Missions.render(content);
        break;
      case 'shop':
        SUD.Pages.Shop.render(content);
        break;
      case 'wallet':
        SUD.Pages.Wallet.render(content);
        break;
      case 'profile':
        SUD.Pages.Profile.render(content, () => {
          currentTab = 'home';
          renderCurrentView({ scrollToTop: true });
        });
        break;
      default:
        currentTab = 'home';
        SUD.Pages.Home.render(content, navigate);
    }

    prependBannersIfNeeded(content, state);

    if (preserveScroll) {
      global.scrollTo(0, savedScrollY);
    } else if (scrollToTop) {
      global.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function runAutoSyncCheck() {
    const visibleChanged = SUD.Points.syncPeriodResets();
    const reminded = SUD.Reminders.checkAndNotify();
    const clockTamperedNow = SUD.Points.isClockTampered();
    const clockStatusChanged =
      lastClockTampered !== null && clockTamperedNow !== lastClockTampered;

    if (visibleChanged || reminded || clockStatusChanged) {
      // Tunda render otomatis jika dialog/modal sedang terbuka
      if (SUD.UI.isModalOpen()) {
        pendingAutoRender = true;
        return;
      }
      renderCurrentView({ preserveScroll: true });
    }
  }

  function navigate(tabName) {
    currentTab = tabName;
    renderCurrentView({ scrollToTop: true });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && global.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function init() {
    mountNavIcons();

    const unlockSound = () => {
      if (SUD.Sound) SUD.Sound.unlock();
    };
    document.addEventListener('pointerdown', unlockSound, { once: true });
    document.addEventListener('keydown', unlockSound, { once: true });

    document.querySelectorAll('.nav-item[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.getAttribute('data-tab');
        if (nextTab) navigate(nextTab);
      });
    });

    // Jalankan render otomatis tertunda setelah modal ditutup
    document.addEventListener('sud:modal-closed', () => {
      if (pendingAutoRender) {
        pendingAutoRender = false;
        renderCurrentView({ preserveScroll: true });
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        runAutoSyncCheck();
      }
    });
    global.addEventListener('focus', runAutoSyncCheck);

    // Timer 30 detik: hanya render ulang jika ada perubahan tampilan/pengingat, tanpa lompat ke atas
    SUD.Reminders.schedule(runAutoSyncCheck);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') SUD.UI.closeModal();
    });

    registerServiceWorker();
    const initialState = SUD.Storage.load();
    if (initialState.profile && initialState.profile.onboarded && SUD.Achievements) {
      const unlocked = SUD.Achievements.evaluate(initialState, Date.now());
      if (unlocked.length > 0) {
        if (SUD.Storage.save(initialState)) {
          SUD.UI.showAchievementToast(unlocked);
        }
      }
    }
    renderCurrentView({ scrollToTop: true });
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
