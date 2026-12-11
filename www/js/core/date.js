// Modul utilitas tanggal & waktu lokal perangkat
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  const BULAN_PENDEK = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];

  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  function getLocalDateKey(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    const y = d.getFullYear();
    const m = pad2(d.getMonth() + 1);
    const day = pad2(d.getDate());
    return `${y}-${m}-${day}`;
  }

  function getTomorrowDateKey(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    const tomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    return getLocalDateKey(tomorrow);
  }

  function getYesterdayDateKey(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    const yesterday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    return getLocalDateKey(yesterday);
  }

  function parseDateKeyLocal(dateKey) {
    const parts = String(dateKey || '').split('-');
    if (parts.length !== 3) return null;
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function addDaysToDateKey(dateKey, days) {
    const d = parseDateKeyLocal(dateKey) || new Date();
    d.setDate(d.getDate() + days);
    return getLocalDateKey(d);
  }

  function diffDaysBetweenKeys(fromKey, toKey) {
    const a = parseDateKeyLocal(fromKey);
    const b = parseDateKeyLocal(toKey);
    if (!a || !b) return 0;
    return Math.round((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000));
  }

  function getLocalWeekKey(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    const dayOfWeek = d.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMonday);
    return getLocalDateKey(monday);
  }

  function getLocalTimeHHMM(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function formatDateTime(timestamp) {
    const d = new Date(timestamp);
    const day = d.getDate();
    const month = BULAN_PENDEK[d.getMonth()] || '';
    const year = d.getFullYear();
    const hours = pad2(d.getHours());
    const mins = pad2(d.getMinutes());
    return `${day} ${month} ${year}, ${hours}:${mins}`;
  }

  function getGreetingByHour(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    const hour = d.getHours();
    if (hour >= 4 && hour < 11) return 'Selamat pagi';
    if (hour >= 11 && hour < 15) return 'Selamat siang';
    if (hour >= 15 && hour < 18) return 'Selamat sore';
    return 'Selamat malam';
  }

  SUD.DateUtil = {
    getLocalDateKey,
    getTomorrowDateKey,
    getYesterdayDateKey,
    addDaysToDateKey,
    diffDaysBetweenKeys,
    getLocalWeekKey,
    getLocalTimeHHMM,
    formatDateTime,
    getGreetingByHour
  };
})(window);
