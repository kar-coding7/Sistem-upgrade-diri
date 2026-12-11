// Modul pengingat misi harian (antarmuka terpisah agar mudah diganti pengingat native di masa depan)
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});
  let activeInAppBannerToday = null;
  let timerId = null;

  /**
   * Meminta izin notifikasi hanya saat pengguna menyalakan saklar pengingat di Pengaturan.
   */
  async function requestPermissionIfNeeded() {
    if (!('Notification' in global)) return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    try {
      return await Notification.requestPermission();
    } catch (err) {
      return 'denied';
    }
  }

  function hasPendingDailyMissions(state) {
    const daily = (state.missions || []).filter(
      (m) => m.type === 'daily' && !m.pendingDeleteOn
    );
    return daily.some((m) => !SUD.Points.isMissionCompleted(m));
  }

  function showNativeOrSwNotification(pendingCount) {
    if (!('Notification' in global) || Notification.permission !== 'granted') return;
    const title = 'Sistem Upgrade Diri';
    const options = {
      body: `Masih ada ${pendingCount} misi harian yang belum selesai hari ini.`,
      icon: 'assets/icons/icon-192.png',
      tag: 'sud-daily-reminder'
    };

    if ('serviceWorker' in navigator && global.location.protocol.startsWith('http')) {
      navigator.serviceWorker.ready
        .then((reg) => {
          if (reg && typeof reg.showNotification === 'function') {
            return reg.showNotification(title, options);
          }
          new Notification(title, options);
        })
        .catch(() => {
          try {
            new Notification(title, options);
          } catch (e) {}
        });
    } else {
      try {
        new Notification(title, options);
      } catch (e) {}
    }
  }

  /**
   * Mengecek apakah pengingat harian harus muncul sekarang (maksimal 1 kali per hari).
   */
  function checkAndNotify() {
    const state = SUD.Storage.load();
    if (!state.profile || !state.profile.onboarded) return false;
    if (SUD.Points.isClockTampered(state)) return false;

    const settings = state.settings || {};
    if (!settings.reminderEnabled) return false;

    const todayKey = SUD.DateUtil.getLocalDateKey();
    if (settings.lastReminderDate === todayKey) return false;

    const nowHHMM = SUD.DateUtil.getLocalTimeHHMM();
    const targetTime = settings.reminderTime || '20:00';
    if (nowHHMM < targetTime) return false;

    if (!hasPendingDailyMissions(state)) return false;

    const pendingCount = (state.missions || []).filter(
      (m) => m.type === 'daily' && !m.pendingDeleteOn && !SUD.Points.isMissionCompleted(m)
    ).length;

    const saveRes = SUD.Storage.update((s) => {
      s.settings = s.settings || {};
      s.settings.lastReminderDate = todayKey;
    });

    if (!saveRes.ok) return false;

    activeInAppBannerToday = todayKey;
    showNativeOrSwNotification(pendingCount);
    return true;
  }

  function shouldShowInAppBanner() {
    const todayKey = SUD.DateUtil.getLocalDateKey();
    if (activeInAppBannerToday !== todayKey) return false;
    const state = SUD.Storage.load();
    return hasPendingDailyMissions(state);
  }

  function dismissInAppBanner() {
    activeInAppBannerToday = null;
  }

  /**
   * Menjadwalkan pengecekan berkala (tiap 30 detik) saat aplikasi terbuka.
   */
  function schedule(onTick) {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
      if (typeof onTick === 'function') onTick();
    }, 30000);
  }

  SUD.Reminders = {
    requestPermissionIfNeeded,
    checkAndNotify,
    shouldShowInAppBanner,
    dismissInAppBanner,
    schedule
  };
})(window);
