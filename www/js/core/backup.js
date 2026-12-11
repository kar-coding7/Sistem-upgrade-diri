// Modul Cadangan terpisah: SHA-256 murni JS, checksum, cek saldo, dan anti-rollback
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  const BACKUP_FORMAT_VERSION = 2;
  const BACKUP_SALT = 'SUD-v3.1#9f4a2c8e1b7d!offline-guard';
  const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

  // --- Implementasi SHA-256 sinkron murni JavaScript (tanpa crypto.subtle) ---
  const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function utf8Encode(str) {
    const bytes = [];
    for (let i = 0; i < str.length; i += 1) {
      let code = str.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
        const next = str.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          code = 0x10000 + (((code - 0xd800) << 10) | (next - 0xdc00));
          i += 1;
          bytes.push(
            0xf0 | (code >> 18),
            0x80 | ((code >> 12) & 0x3f),
            0x80 | ((code >> 6) & 0x3f),
            0x80 | (code & 0x3f)
          );
        } else {
          bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
        }
      } else {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    }
    return bytes;
  }

  function rotr(val, bits) {
    return (val >>> bits) | (val << (32 - bits));
  }

  function sha256Hex(inputStr) {
    const bytes = utf8Encode(inputStr);
    const bitLen = bytes.length * 8;

    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) {
      bytes.push(0);
    }

    // Panjang bit 64-bit big-endian
    const highBits = Math.floor(bitLen / 0x100000000);
    const lowBits = bitLen >>> 0;
    bytes.push(
      (highBits >>> 24) & 0xff,
      (highBits >>> 16) & 0xff,
      (highBits >>> 8) & 0xff,
      highBits & 0xff,
      (lowBits >>> 24) & 0xff,
      (lowBits >>> 16) & 0xff,
      (lowBits >>> 8) & 0xff,
      lowBits & 0xff
    );

    const H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];

    const w = new Array(64);
    for (let offset = 0; offset < bytes.length; offset += 64) {
      for (let i = 0; i < 16; i += 1) {
        const idx = offset + i * 4;
        w[i] =
          ((bytes[idx] << 24) |
            (bytes[idx + 1] << 16) |
            (bytes[idx + 2] << 8) |
            bytes[idx + 3]) >>> 0;
      }
      for (let i = 16; i < 64; i += 1) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = H[0];
      let b = H[1];
      let c = H[2];
      let d = H[3];
      let e = H[4];
      let f = H[5];
      let g = H[6];
      let h = H[7];

      for (let i = 0; i < 64; i += 1) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      H[0] = (H[0] + a) >>> 0;
      H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0;
      H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0;
      H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0;
      H[7] = (H[7] + h) >>> 0;
    }

    return H.map((word) => word.toString(16).padStart(8, '0')).join('');
  }

  // Serialisasi JSON kanonik: kunci objek diurutkan secara rekursif, tanpa spasi
  function canonicalStringify(value) {
    if (value === null || typeof value !== 'object') {
      return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
      const parts = value.map((item) =>
        item === undefined || typeof item === 'function' || typeof item === 'symbol'
          ? 'null'
          : canonicalStringify(item)
      );
      return `[${parts.join(',')}]`;
    }
    const keys = Object.keys(value).sort();
    const entries = [];
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      const v = value[k];
      if (v === undefined || typeof v === 'function' || typeof v === 'symbol') continue;
      entries.push(`${JSON.stringify(k)}:${canonicalStringify(v)}`);
    }
    return `{${entries.join(',')}}`;
  }

  function computeChecksum(dataObj) {
    return sha256Hex(canonicalStringify(dataObj) + BACKUP_SALT);
  }

  // Menghitung saldo berdasarkan jumlah transaksi 'in' dikurangi 'out'
  function computeExpectedBalance(transactions) {
    let total = 0;
    for (let i = 0; i < transactions.length; i += 1) {
      const tx = transactions[i];
      if (tx.direction === 'in') total += tx.amount;
      else if (tx.direction === 'out') total -= tx.amount;
    }
    return total;
  }

  function getExportBalanceWarning(state) {
    const txs = Array.isArray(state.transactions) ? state.transactions : [];
    const expected = computeExpectedBalance(txs);
    const actual = state.points && typeof state.points.balance === 'number' ? state.points.balance : 0;
    const diff = Math.abs(actual - expected);
    if (diff > 0) {
      return `Saldo tidak cocok dengan riwayat (selisih ${diff} poin). Cadangan ini mungkin ditolak saat dipulihkan.`;
    }
    return null;
  }

  function isNonNegInt(val) {
    return typeof val === 'number' && Number.isInteger(val) && val >= 0;
  }

  function isDateKeyArray(arr) {
    if (!Array.isArray(arr)) return false;
    for (let i = 0; i < arr.length; i += 1) {
      if (typeof arr[i] !== 'string' || !DATE_KEY_RE.test(arr[i])) return false;
    }
    return true;
  }

  function exportJsonString() {
    const data = SUD.Storage.load();
    const checksum = computeChecksum(data);
    return JSON.stringify(
      {
        app: 'Sistem Upgrade Diri',
        formatVersion: BACKUP_FORMAT_VERSION,
        exportedAt: new Date().toISOString(),
        data,
        checksum
      },
      null,
      2
    );
  }

  function downloadBackupFile() {
    try {
      const state = SUD.Storage.load();
      const balanceWarning = getExportBalanceWarning(state);
      const jsonStr = exportJsonString();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateKey = SUD.DateUtil.getLocalDateKey();
      a.href = url;
      a.download = `sistem-upgrade-diri-cadangan-${dateKey}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { ok: true, balanceWarning };
    } catch (err) {
      return { ok: false, error: 'Gagal mengunduh file cadangan.' };
    }
  }

  async function copyBackupText() {
    const state = SUD.Storage.load();
    const balanceWarning = getExportBalanceWarning(state);
    const jsonStr = exportJsonString();
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(jsonStr);
        return { ok: true, balanceWarning };
      }
    } catch (err) {
      // Lanjut ke fallback textarea
    }

    try {
      const ta = document.createElement('textarea');
      ta.value = jsonStr;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(ta);
      if (copied) return { ok: true, balanceWarning };
    } catch (err) {}

    return { ok: false, error: 'Gagal menyalin teks cadangan.' };
  }

  /**
   * Memvalidasi keaslian checksum, versi skema, tipe data, kecocokan saldo, dan anti-rollback.
   */
  function validateBackup(rawText) {
    let parsed;
    try {
      parsed = JSON.parse(String(rawText || '').trim());
    } catch (err) {
      return { ok: false, error: 'Format JSON cadangan tidak valid.' };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Isi cadangan tidak valid.' };
    }

    // 1. Cek tanda keaslian (checksum)
    const hasChecksum = typeof parsed.checksum === 'string' && parsed.checksum.trim().length > 0;
    if (!hasChecksum) {
      if (typeof parsed.formatVersion === 'undefined') {
        return {
          ok: false,
          error:
            'Cadangan dari versi lama tidak punya tanda keaslian. Buat cadangan baru dari versi 3.1.'
        };
      }
      return { ok: false, error: 'File cadangan tidak asli atau sudah diubah.' };
    }

    if (!parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
      return { ok: false, error: 'File cadangan tidak asli atau sudah diubah.' };
    }

    const candidate = parsed.data;
    const expectedChecksum = computeChecksum(candidate);
    if (parsed.checksum.trim().toLowerCase() !== expectedChecksum) {
      return { ok: false, error: 'File cadangan tidak asli atau sudah diubah.' };
    }

    // 2. Cek versi skema
    const ver = candidate.schemaVersion;
    if (!Number.isInteger(ver) || ver < 1) {
      return { ok: false, error: 'Versi data cadangan tidak dikenali.' };
    }
    if (ver > SUD.Storage.SCHEMA_VERSION) {
      return {
        ok: false,
        error: 'Versi cadangan lebih baru dari versi aplikasi ini.'
      };
    }

    // 3. Validasi struktur dan tipe data
    const structErr = { ok: false, error: 'Struktur data cadangan tidak lengkap atau rusak.' };
    if (
      !candidate.profile ||
      typeof candidate.profile !== 'object' ||
      typeof candidate.profile.name !== 'string' ||
      typeof candidate.profile.createdAt !== 'string' ||
      !candidate.profile.createdAt.trim() ||
      !candidate.points ||
      typeof candidate.points !== 'object' ||
      !isNonNegInt(candidate.points.balance) ||
      !candidate.exp ||
      typeof candidate.exp !== 'object' ||
      !isNonNegInt(candidate.exp.total) ||
      !candidate.streak ||
      typeof candidate.streak !== 'object' ||
      !isNonNegInt(candidate.streak.current) ||
      !isNonNegInt(candidate.streak.best) ||
      !candidate.stats ||
      typeof candidate.stats !== 'object' ||
      !isDateKeyArray(candidate.stats.activeDates) ||
      !candidate.history ||
      typeof candidate.history !== 'object' ||
      !isDateKeyArray(candidate.history.streakDays) ||
      !Array.isArray(candidate.missions) ||
      !Array.isArray(candidate.rewards) ||
      !Array.isArray(candidate.transactions)
    ) {
      return structErr;
    }

    for (let i = 0; i < candidate.transactions.length; i += 1) {
      const tx = candidate.transactions[i];
      if (
        !tx ||
        typeof tx !== 'object' ||
        (tx.direction !== 'in' && tx.direction !== 'out') ||
        !Number.isInteger(tx.amount) ||
        tx.amount <= 0
      ) {
        return structErr;
      }
    }

    // 4. Cek kecocokan saldo dengan riwayat transaksi
    const expectedBalance = computeExpectedBalance(candidate.transactions);
    if (expectedBalance !== candidate.points.balance) {
      return {
        ok: false,
        error: 'Saldo di cadangan tidak cocok dengan riwayat transaksi.'
      };
    }

    // 5. Cek penjaga anti-rollback per garis data (profile.createdAt)
    const lineageKey = candidate.profile.createdAt.trim();
    const guard = SUD.Storage.getGuard ? SUD.Storage.getGuard(lineageKey) : null;
    if (guard) {
      const txCount = candidate.transactions.length;
      const expTotal = candidate.exp.total;
      const missionsCompleted = parseInt(candidate.stats.totalMissionsCompleted, 10) || 0;
      const rewardsRedeemed = parseInt(candidate.stats.totalRewardsRedeemed, 10) || 0;
      if (
        txCount < guard.txCount ||
        expTotal < guard.expTotal ||
        missionsCompleted < guard.missionsCompleted ||
        rewardsRedeemed < guard.rewardsRedeemed
      ) {
        return {
          ok: false,
          error:
            'Cadangan ini lebih lama dari data terbaru di perangkat ini, jadi tidak bisa dipulihkan.'
        };
      }
    }

    return { ok: true, data: candidate };
  }

  /**
   * Memulihkan data cadangan yang sudah tervalidasi:
   * - highWaterMark = max(cadangan, sekarang, jam saat ini)
   * - semua stok hadiah hari ini dianggap habis
   * - diskon hari ini dihapus
   */
  function restoreFromValidated(backupData) {
    const current = SUD.Storage.load();
    const currentHwm = (current.meta && current.meta.highWaterMark) || 0;
    const restored = SUD.Storage.migrate(backupData);
    const backupHwm = (restored.meta && restored.meta.highWaterMark) || 0;
    const now = Date.now();
    const todayKey = SUD.DateUtil.getLocalDateKey(now);

    restored.meta = restored.meta || {};
    restored.meta.highWaterMark = Math.max(backupHwm, currentHwm, now);

    // Semua stok hadiah hari ini dianggap habis setelah pemulihan
    restored.rewards = (restored.rewards || []).map((r) =>
      Object.assign({}, r, {
        lastResetDate: todayKey,
        usedToday: Math.max(1, parseInt(r.dailyStock, 10) || 1)
      })
    );

    // Diskon hari ini dihapus agar tidak bisa dipakai berulang lewat pemulihan
    restored.discounts = (restored.discounts || []).filter(
      (d) => d && d.date !== todayKey
    );

    const saved = SUD.Storage.save(restored);
    if (!saved) {
      return { ok: false, error: SUD.Points.STORAGE_FAIL_MSG };
    }
    return { ok: true };
  }

  SUD.Backup = {
    exportJsonString,
    downloadBackupFile,
    copyBackupText,
    validateBackup,
    restoreFromValidated
  };
})(window);
