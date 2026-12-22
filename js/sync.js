/**
 * js/sync.js
 * Đồng bộ dữ liệu hành trình lên Google Sheets & Nạp gói AI mới từ Google Apps Script
 * Tương thích: window.VF6 (VF6.db, VF6.bus, VF6.toast, VF6.speak, VF6.tracker)
 */
(function () {
  'use strict';

  window.VF6 = window.VF6 || {};

  const GAS_URL_STORAGE_KEY = 'vf6_gas_url';
  const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbwKgeWvm43AU5W2YUA6WRHIROqugsml_U5mZuYMuxP4EaziEQSedqzJTEqZzFS3inR3/exec';

  function getGasUrl() {
    try {
      return (localStorage.getItem(GAS_URL_STORAGE_KEY) || DEFAULT_GAS_URL).trim();
    } catch (_) {
      return DEFAULT_GAS_URL;
    }
  }

  function setGasUrl(url) {
    const cleanUrl = (url || '').trim();
    try {
      localStorage.setItem(GAS_URL_STORAGE_KEY, cleanUrl);
    } catch (e) {
      console.error('[VF6 Sync] Không thể lưu URL vào localStorage:', e);
    }
    return cleanUrl;
  }

  function isValidGasUrl(url) {
    return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec(\?.*)?$/i.test(url);
  }

  /**
   * Đồng bộ các chuyến đi chưa đồng bộ từ IndexedDB lên Google Sheets qua GAS Web App
   */
  async function syncTrips() {
    const gasUrl = getGasUrl();
    if (!gasUrl) {
      if (window.VF6.toast) {
        window.VF6.toast('Chưa cấu hình Google Apps Script URL!');
      }
      return { ok: false, reason: 'missing_url' };
    }

    if (!navigator.onLine) {
      if (window.VF6.toast) {
        window.VF6.toast('Đang ngoại tuyến (Offline). Sẽ đồng bộ khi có mạng!');
      }
      return { ok: false, reason: 'offline' };
    }

    if (!window.VF6.db) {
      console.error('[VF6 Sync] VF6.db chưa sẵn sàng.');
      return { ok: false, reason: 'db_not_ready' };
    }

    try {
      const allTrips = await window.VF6.db.getTrips();
      const unsyncedTrips = allTrips.filter((trip) => !trip.synced);

      if (unsyncedTrips.length === 0) {
        if (window.VF6.toast) {
          window.VF6.toast('Tất cả chuyến đi đã được đồng bộ rồi!');
        }
        return { ok: true, syncedCount: 0 };
      }

      if (window.VF6.toast) {
        window.VF6.toast(`Đang đồng bộ ${unsyncedTrips.length} chuyến đi...`);
      }

      let syncedCount = 0;

      // Gửi tuần tự từng chuyến để đảm bảo tính toàn vẹn và dễ đánh dấu từng bản ghi
      for (const trip of unsyncedTrips) {
        const response = await fetch(gasUrl, {
          method: 'POST',
          // Dùng text/plain để tránh CORS preflight (OPTIONS) vốn không được GAS hỗ trợ
          headers: {
            'Content-Type': 'text/plain;charset=utf-8'
          },
          body: JSON.stringify({
            action: 'appendTrip',
            trip: trip
          }),
          redirect: 'follow'
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const result = await response.json();
        if (result && result.ok) {
          await window.VF6.db.markTripSynced(trip.id);
          syncedCount += 1;
        } else {
          throw new Error((result && result.error) || 'Phản hồi từ Apps Script không hợp lệ');
        }
      }

      // Cập nhật lại danh sách lịch sử trên UI
      if (window.VF6.tracker && typeof window.VF6.tracker.renderTripHistory === 'function') {
        await window.VF6.tracker.renderTripHistory();
      }

      if (window.VF6.toast) {
        window.VF6.toast(`Đồng bộ thành công ${syncedCount} chuyến đi lên Google Sheets!`);
      }
      if (window.VF6.speak && syncedCount > 0) {
        window.VF6.speak(`Đã đồng bộ xong ${syncedCount} hành trình lên Google Sheets.`);
      }

      return { ok: true, syncedCount };
    } catch (err) {
      console.error('[VF6 Sync] Lỗi đồng bộ chuyến đi:', err);
      if (window.VF6.toast) {
        window.VF6.toast(`Lỗi đồng bộ: ${err.message || 'Không kết nối được máy chủ'}`);
      }
      return { ok: false, error: err.message };
    }
  }

  /**
   * Nạp gói nội dung AI mới (thoại, đố vui, chuyện cười, tử vi) từ GAS + Gemini
   */
  async function prefetchAI(opts) {
    const silent = !!(opts && opts.silent);
    const gasUrl = getGasUrl();
    if (!gasUrl) {
      if (!silent && window.VF6.toast) {
        window.VF6.toast('Vui lòng nhập và lưu Google Apps Script URL trước!');
      }
      return null;
    }

    if (!navigator.onLine) {
      if (!silent && window.VF6.toast) {
        window.VF6.toast('Không có kết nối Internet để nạp não AI mới.');
      }
      return null;
    }

    try {
      if (!silent && window.VF6.toast) {
        window.VF6.toast('Đang kết nối Gemini AI để nạp gói nội dung mới...');
      }

      const separator = gasUrl.includes('?') ? '&' : '?';
      const requestUrl = `${gasUrl}${separator}action=prefetch&_t=${Date.now()}`;

      const response = await fetch(requestUrl, {
        method: 'GET',
        redirect: 'follow'
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      // Kiểm tra schema tối thiểu của offline-pack.json
      if (!data || typeof data !== 'object' || !data.lines || !data.jokes || !data.quizzes) {
        throw new Error('Dữ liệu gói AI trả về không đúng định dạng.');
      }

      // Lưu vào IndexedDB
      if (window.VF6.db && typeof window.VF6.db.savePack === 'function') {
        await window.VF6.db.savePack(data);
      }

      // Cập nhật bộ nhớ runtime và thông báo toàn ứng dụng
      window.VF6.pack = data;
      if (window.VF6.bus && typeof window.VF6.bus.emit === 'function') {
        window.VF6.bus.emit('pack:updated', data);
      }

      if (!silent && window.VF6.toast) {
        window.VF6.toast('Đã nạp não AI mới thành công!');
      }
      if (!silent && window.VF6.speak) {
        window.VF6.speak('Đã nạp não AI mới thành công! Hôm nay tôi có nhiều câu đố và chuyện cười mới cho bạn đây.');
      }

      return data;
    } catch (err) {
      if (!silent) console.error('[VF6 Sync] Lỗi prefetchAI:', err);
      if (!silent && window.VF6.toast) {
        window.VF6.toast(`Nạp não AI thất bại: ${err.message || 'Lỗi mạng'}`);
      }
      return null;
    }
  }


  /**
   * Đẩy cấu hình UI (thứ tự màn, yêu thích) lên Google Sheet qua GAS.
   * v5: chỉ gửi bản băm passcode (passcodeHash), không gửi passcode gốc.
   */
  async function postUiConfigAction(action, config, passcodeHash) {
    const gasUrl = getGasUrl();
    if (!gasUrl) return { ok: false, error: 'Chưa cấu hình Google Apps Script URL' };
    if (!navigator.onLine) return { ok: false, error: 'Đang offline' };
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, config: config || null, passcodeHash: String(passcodeHash || '') }),
      redirect: 'follow'
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const result = await response.json();
    if (!result || typeof result !== 'object') throw new Error('Phản hồi Apps Script không hợp lệ');
    return result;
  }
  function pushUiConfig(config, passcodeHash) {
    return postUiConfigAction('saveUiConfig', config, passcodeHash);
  }
  function pullUiConfig(passcodeHash) {
    return postUiConfigAction('getUiConfig', null, passcodeHash);
  }

  /**
   * Khởi tạo binding UI cho phần cấu hình URL & nút đồng bộ
   */
  function initSyncUI() {
    const inputUrl = document.getElementById('gas-url-input');
    const btnSaveUrl = document.getElementById('btn-save-gas-url');
    const btnSyncTrips = document.getElementById('btn-sync-trips');
    const btnPrefetchAi = document.getElementById('btn-prefetch-ai');

    // Nạp sẵn URL đã lưu vào ô input
    if (inputUrl) {
      inputUrl.value = getGasUrl();
    }

    if (btnSaveUrl && inputUrl) {
      btnSaveUrl.addEventListener('click', () => {
        const val = inputUrl.value.trim();
        if (!val) {
          setGasUrl('');
          if (window.VF6.toast) window.VF6.toast('Đã xóa Google Apps Script URL.');
          return;
        }

        if (!isValidGasUrl(val)) {
          if (window.VF6.toast) {
            window.VF6.toast('Cảnh báo: URL có vẻ không đúng định dạng Web App (/exec). Vẫn đã lưu.');
          }
        } else if (window.VF6.toast) {
          window.VF6.toast('Đã lưu Google Apps Script URL!');
        }

        setGasUrl(val);
      });
    }

    if (btnSyncTrips) {
      btnSyncTrips.addEventListener('click', () => {
        syncTrips();
      });
    }

    if (btnPrefetchAi) {
      btnPrefetchAi.addEventListener('click', () => {
        prefetchAI();
      });
    }
  }

  // Xuất API public
  window.VF6.sync = {
    getGasUrl,
    setGasUrl,
    syncTrips,
    prefetchAI,
    pushUiConfig,
    pullUiConfig
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSyncUI);
  } else {
    initSyncUI();
  }
})();
