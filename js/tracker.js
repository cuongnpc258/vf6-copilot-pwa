/**
 * js/tracker.js
 * Màn 4: Quản lý Hành trình A -> B, Đỗ xe thông minh & Lưu trữ IndexedDB (Offline-first)
 * Tương thích: window.VF6 (VF6.state, VF6.bus, VF6.toast, VF6.speak)
 */
(function () {
  'use strict';

  window.VF6 = window.VF6 || {};

  // =========================================================================
  // 1. LỚP LƯU TRỮ INDEXEDDB: VF6DB
  // =========================================================================
  class VF6DB {
    constructor() {
      this.dbName = 'vf6_copilot_db';
      this.dbVersion = 1;
      this.db = null;
      this._initPromise = null;
    }

    /**
     * Mở kết nối IndexedDB (Singleton Promise tránh mở trùng trên Safari iOS)
     */
    open() {
      if (this.db) return Promise.resolve(this.db);
      if (this._initPromise) return this._initPromise;

      this._initPromise = new Promise((resolve, reject) => {
        if (!window.indexedDB) {
          reject(new Error('Trình duyệt không hỗ trợ IndexedDB.'));
          return;
        }

        const request = window.indexedDB.open(this.dbName, this.dbVersion);

        request.onupgradeneeded = (event) => {
          const db = event.target.result;

          // Store lưu danh sách chuyến đi
          if (!db.objectStoreNames.contains('trips')) {
            const tripStore = db.createObjectStore('trips', { keyPath: 'id' });
            tripStore.createIndex('timestamp', 'timestamp', { unique: false });
            tripStore.createIndex('synced', 'synced', { unique: false });
          }

          // Store key-value lưu gói AI offline-pack & cấu hình
          if (!db.objectStoreNames.contains('kv')) {
            db.createObjectStore('kv', { keyPath: 'key' });
          }
        };

        request.onsuccess = (event) => {
          this.db = event.target.result;

          this.db.onversionchange = () => {
            this.db.close();
            this.db = null;
            this._initPromise = null;
          };

          resolve(this.db);
        };

        request.onerror = (event) => {
          this._initPromise = null;
          reject(event.target.error || new Error('Không thể mở IndexedDB'));
        };
      });

      return this._initPromise;
    }

    /**
     * Lưu hoặc cập nhật một chuyến đi
     * @param {Object} trip
     */
    async saveTrip(trip) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(['trips'], 'readwrite');
        const store = tx.objectStore('trips');
        const record = {
          synced: false,
          ...trip,
          id: trip.id || `trip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
        };

        const req = store.put(record);
        req.onsuccess = () => resolve(record);
        req.onerror = (e) => reject(e.target.error);
      });
    }

    /**
     * Lấy toàn bộ danh sách chuyến đi (sắp xếp mới nhất lên đầu)
     * @returns {Promise<Array>}
     */
    async getTrips() {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(['trips'], 'readonly');
        const store = tx.objectStore('trips');
        const req = store.getAll();

        req.onsuccess = (event) => {
          const list = event.target.result || [];
          list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
          resolve(list);
        };
        req.onerror = (e) => reject(e.target.error);
      });
    }

    /**
     * Đánh dấu chuyến đi đã đồng bộ lên Google Sheets
     * @param {string} id
     */
    async markTripSynced(id) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(['trips'], 'readwrite');
        const store = tx.objectStore('trips');
        const getReq = store.get(id);

        getReq.onsuccess = (event) => {
          const record = event.target.result;
          if (!record) {
            resolve(false);
            return;
          }
          record.synced = true;
          record.syncedAt = Date.now();
          const putReq = store.put(record);
          putReq.onsuccess = () => resolve(true);
          putReq.onerror = (e) => reject(e.target.error);
        };

        getReq.onerror = (e) => reject(e.target.error);
      });
    }

    /**
     * Lưu gói dữ liệu AI (offline-pack) vào store 'kv'
     * @param {Object} pack
     */
    async savePack(pack) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(['kv'], 'readwrite');
        const store = tx.objectStore('kv');
        const req = store.put({
          key: 'ai_offline_pack',
          value: pack,
          updatedAt: Date.now()
        });
        req.onsuccess = () => resolve(pack);
        req.onerror = (e) => reject(e.target.error);
      });
    }

    /**
     * Đọc gói dữ liệu AI (offline-pack) từ store 'kv'
     * @returns {Promise<Object|null>}
     */
    async getPack() {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(['kv'], 'readonly');
        const store = tx.objectStore('kv');
        const req = store.get('ai_offline_pack');

        req.onsuccess = (event) => {
          const row = event.target.result;
          resolve(row ? row.value : null);
        };
        req.onerror = (e) => reject(e.target.error);
      });
    }
  }

  // Gắn instance DB vào namespace toàn cục
  const db = new VF6DB();
  window.VF6.db = db;

  // =========================================================================
  // 2. HÀM TOÁN HỌC & TIỆN ÍCH GPS
  // =========================================================================
  const EARTH_RADIUS_M = 6371000;

  /**
   * Tính khoảng cách Haversine giữa 2 tọa độ (đơn vị: mét)
   */
  function haversineMeters(lat1, lon1, lat2, lon2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return EARTH_RADIUS_M * c;
  }

  /**
   * Định dạng giây -> HH:MM:SS
   */
  function formatDurationHMS(totalSeconds) {
    const sec = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }

  /**
   * Định dạng ngày giờ Việt Nam gọn gàng
   */
  function formatDateTime(ts) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /**
   * Lấy tọa độ GPS mới nhất từ VF6.state hoặc gọi Geolocation API dự phòng
   */
  function getCurrentCoords() {
    return new Promise((resolve, reject) => {
      const stateGps = window.VF6.state && (window.VF6.state.gps || window.VF6.state.lastGps);
      if (stateGps && typeof stateGps.lat === 'number' && typeof stateGps.lng === 'number') {
        resolve({ lat: stateGps.lat, lng: stateGps.lng });
        return;
      }

      if (!navigator.geolocation) {
        reject(new Error('Thiết bị không hỗ trợ GPS.'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          });
        },
        (err) => reject(err),
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 5000 }
      );
    });
  }

  // =========================================================================
  // 3. QUẢN LÝ HÀNH TRÌNH A -> B
  // =========================================================================
  const tripTracker = {
    isRecording: false,
    startTime: 0,
    timerInterval: null,
    distanceMeters: 0,
    maxSpeedKmh: 0,
    lastPoint: null,
    startCoords: null,
    endCoords: null,
    currentAltitude: null,
    currentSlopePct: 0,
    harshEvents: 0,
    lastSpeedKmh: 0,
    lastSpeedTime: 0
  };

  function updateTripLiveUI() {
    const elDuration = document.getElementById('trip-duration');
    const elDistance = document.getElementById('trip-distance');
    const elMaxSpeed = document.getElementById('trip-max-speed');
    const elAltitude = document.getElementById('trip-altitude');
    const elSlope = document.getElementById('trip-slope');

    if (elDuration) {
      const elapsedSec = tripTracker.isRecording
        ? (Date.now() - tripTracker.startTime) / 1000
        : 0;
      elDuration.textContent = formatDurationHMS(elapsedSec);
    }

    if (elDistance) {
      elDistance.textContent = (tripTracker.distanceMeters / 1000).toFixed(2);
    }

    if (elMaxSpeed) {
      elMaxSpeed.textContent = Math.round(tripTracker.maxSpeedKmh);
    }

    if (elAltitude) {
      elAltitude.textContent =
        tripTracker.currentAltitude !== null
          ? `${Math.round(tripTracker.currentAltitude)} m`
          : '-- m';
    }

    if (elSlope) {
      const sign = tripTracker.currentSlopePct > 0 ? '+' : '';
      elSlope.textContent = `${sign}${tripTracker.currentSlopePct.toFixed(1)}%`;
    }
  }

  /**
   * Lắng nghe gói dữ liệu GPS từ VF6.bus
   * Payload kỳ vọng: { lat, lng, speed (km/h hoặc m/s), altitude, accuracy, timestamp }
   */
  function handleGpsEvent(data) {
    if (!data || typeof data.lat !== 'number' || typeof data.lng !== 'number') return;

    // Lưu lại tọa độ mới nhất vào VF6.state để các module khác dùng chung
    window.VF6.state = window.VF6.state || {};
    window.VF6.state.lastGps = data;

    // Cập nhật độ cao realtime ngay cả khi chưa bấm ghi chuyến
    if (typeof data.altitude === 'number' && !Number.isNaN(data.altitude)) {
      tripTracker.currentAltitude = data.altitude;
    }

    if (!tripTracker.isRecording) {
      updateTripLiveUI();
      return;
    }

    // Bỏ qua điểm GPS quá thiếu chính xác (> 40m)
    if (typeof data.accuracy === 'number' && data.accuracy > 40) {
      return;
    }

    const now = data.timestamp || Date.now();
    // Chuẩn hóa tốc độ về km/h (nếu bus bắn speedKmh ưu tiên dùng, không thì speed)
    let speedKmh = 0;
    if (typeof data.speedKmh === 'number') {
      speedKmh = data.speedKmh;
    } else if (typeof data.speed === 'number' && data.speed >= 0) {
      // Giả định hệ thống VF6.bus đã chuẩn hóa km/h; nếu có cờ isMps thì nhân 3.6
      speedKmh = data.isMps ? data.speed * 3.6 : data.speed;
    }

    if (speedKmh > tripTracker.maxSpeedKmh && speedKmh < 220) {
      tripTracker.maxSpeedKmh = speedKmh;
    }

    // Tính điểm êm ái dựa trên gia tốc đột ngột (phanh gấp / thốc ga)
    if (tripTracker.lastSpeedTime > 0) {
      const dtSec = (now - tripTracker.lastSpeedTime) / 1000;
      if (dtSec >= 0.5 && dtSec <= 5) {
        const accelMps2 = ((speedKmh - tripTracker.lastSpeedKmh) / 3.6) / dtSec;
        if (Math.abs(accelMps2) > 3.2) {
          tripTracker.harshEvents += 1;
        }
      }
    }
    tripTracker.lastSpeedKmh = speedKmh;
    tripTracker.lastSpeedTime = now;

    if (!tripTracker.startCoords) {
      tripTracker.startCoords = { lat: data.lat, lng: data.lng };
    }
    tripTracker.endCoords = { lat: data.lat, lng: data.lng };

    // Tính quãng đường & độ dốc với bộ lọc nhiễu GPS < 5m
    if (tripTracker.lastPoint) {
      const distM = haversineMeters(
        tripTracker.lastPoint.lat,
        tripTracker.lastPoint.lng,
        data.lat,
        data.lng
      );

      // Lọc nhiễu đứng yên (< 5m) và lọc nhảy tọa độ vô lý (> 150m/s)
      const dt = Math.max(1, (now - tripTracker.lastPoint.time) / 1000);
      if (distM >= 5 && distM / dt <= 150) {
        tripTracker.distanceMeters += distM;

        // Tính độ dốc (%) = (delta_altitude / distance) * 100
        if (
          typeof data.altitude === 'number' &&
          typeof tripTracker.lastPoint.altitude === 'number'
        ) {
          const dAlt = data.altitude - tripTracker.lastPoint.altitude;
          const rawSlope = (dAlt / distM) * 100;
          // Làm mượt và giới hạn độ dốc hợp lý (-35% đến +35%)
          const clampedSlope = Math.max(-35, Math.min(35, rawSlope));
          tripTracker.currentSlopePct = tripTracker.currentSlopePct * 0.6 + clampedSlope * 0.4;
        }

        tripTracker.lastPoint = {
          lat: data.lat,
          lng: data.lng,
          altitude: typeof data.altitude === 'number' ? data.altitude : tripTracker.lastPoint.altitude,
          time: now
        };
      }
    } else {
      tripTracker.lastPoint = {
        lat: data.lat,
        lng: data.lng,
        altitude: typeof data.altitude === 'number' ? data.altitude : null,
        time: now
      };
    }

    updateTripLiveUI();
  }

  function startTrip() {
    tripTracker.isRecording = true;
    tripTracker.startTime = Date.now();
    tripTracker.distanceMeters = 0;
    tripTracker.maxSpeedKmh = 0;
    tripTracker.lastPoint = null;
    tripTracker.startCoords = null;
    tripTracker.endCoords = null;
    tripTracker.currentSlopePct = 0;
    tripTracker.harshEvents = 0;
    tripTracker.lastSpeedKmh = 0;
    tripTracker.lastSpeedTime = 0;

    // Lấy ngay điểm xuất phát nếu đã có sẵn GPS
    const currentGps = window.VF6.state && (window.VF6.state.gps || window.VF6.state.lastGps);
    if (currentGps && typeof currentGps.lat === 'number') {
      handleGpsEvent(currentGps);
    }

    const btnToggle = document.getElementById('btn-trip-toggle');
    if (btnToggle) {
      btnToggle.textContent = '⏹ Kết thúc chuyến đi';
      btnToggle.classList.add('is-recording');
    }

    if (tripTracker.timerInterval) clearInterval(tripTracker.timerInterval);
    tripTracker.timerInterval = setInterval(updateTripLiveUI, 1000);
    updateTripLiveUI();

    if (window.VF6.toast) window.VF6.toast('Đã bắt đầu ghi hành trình VF6');
    if (window.VF6.speak) window.VF6.speak('Bắt đầu ghi hành trình. Chúc bạn lái xe an toàn!');
  }

  async function stopTrip() {
    if (!tripTracker.isRecording) return;

    tripTracker.isRecording = false;
    if (tripTracker.timerInterval) {
      clearInterval(tripTracker.timerInterval);
      tripTracker.timerInterval = null;
    }

    const btnToggle = document.getElementById('btn-trip-toggle');
    if (btnToggle) {
      btnToggle.textContent = '▶ Bắt đầu chuyến đi';
      btnToggle.classList.remove('is-recording');
    }

    const endTime = Date.now();
    const durationMin = Math.max(1, Math.round((endTime - tripTracker.startTime) / 60000));
    const distanceKm = Number((tripTracker.distanceMeters / 1000).toFixed(2));
    const smoothnessScore = Math.max(60, 100 - tripTracker.harshEvents * 4);

    const startStr = tripTracker.startCoords
      ? `${tripTracker.startCoords.lat.toFixed(5)}, ${tripTracker.startCoords.lng.toFixed(5)}`
      : 'Không xác định';
    const endStr = tripTracker.endCoords
      ? `${tripTracker.endCoords.lat.toFixed(5)}, ${tripTracker.endCoords.lng.toFixed(5)}`
      : startStr;

    const tripRecord = {
      id: `VF6_${endTime}`,
      timestamp: endTime,
      dateStr: formatDateTime(endTime),
      distanceKm: distanceKm,
      durationMin: durationMin,
      maxSpeedKmh: Math.round(tripTracker.maxSpeedKmh),
      smoothnessScore: smoothnessScore,
      startCoords: startStr,
      endCoords: endStr,
      synced: false
    };

    try {
      await db.saveTrip(tripRecord);
      await renderTripHistory();
      if (window.VF6.toast) {
        window.VF6.toast(`Đã lưu chuyến đi: ${distanceKm} km (${durationMin} phút)`);
      }
      if (window.VF6.speak) {
        window.VF6.speak(`Đã kết thúc hành trình dài ${distanceKm} ki-lô-mét. Điểm êm ái đạt ${smoothnessScore} điểm.`);
      }
    } catch (err) {
      console.error('[VF6 Tracker] Lỗi lưu chuyến đi:', err);
      if (window.VF6.toast) window.VF6.toast('Lỗi khi lưu chuyến đi vào bộ nhớ máy');
    }
  }

  /**
   * Render danh sách lịch sử hành trình vào #trip-history-list
   */
  async function renderTripHistory() {
    const container = document.getElementById('trip-history-list');
    if (!container) return;

    try {
      const trips = await db.getTrips();
      if (!trips.length) {
        container.innerHTML = '<div class="empty-state">Chưa có chuyến đi nào được ghi lại.</div>';
        return;
      }

      container.innerHTML = trips
        .map((t) => {
          const syncBadge = t.synced
            ? '<span class="badge badge-synced" style="color:#10b981;font-weight:600;">✓ Đã đồng bộ</span>'
            : '<span class="badge badge-pending" style="color:#f59e0b;font-weight:600;">⏳ Chưa đồng bộ</span>';

          return `
            <div class="trip-history-item" data-trip-id="${t.id}" style="padding:10px 12px;border-bottom:1px solid rgba(255,255,255,0.08);display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <div style="font-weight:600;font-size:0.95rem;">${t.dateStr || formatDateTime(t.timestamp)}</div>
                <div style="font-size:0.85rem;opacity:0.85;margin-top:2px;">
                  🛣️ <strong>${Number(t.distanceKm || 0).toFixed(2)} km</strong> · 
                  ⚡ Max <strong>${t.maxSpeedKmh || 0} km/h</strong> · 
                  ⏱️ ${t.durationMin || 0}p
                </div>
              </div>
              <div style="text-align:right;font-size:0.8rem;">
                ${syncBadge}
              </div>
            </div>
          `;
        })
        .join('');
    } catch (err) {
      console.error('[VF6 Tracker] Lỗi render lịch sử:', err);
    }
  }

  // =========================================================================
  // 4. THẺ ĐỖ XE THÔNG MINH (PARKING MEMORY)
  // =========================================================================
  const PARKING_STORAGE_KEY = 'vf6_parking';
  let parkingTimerInterval = null;

  function getSavedParking() {
    try {
      const raw = localStorage.getItem(PARKING_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function updateParkingUI() {
    const elTimer = document.getElementById('parking-timer');
    const elCoords = document.getElementById('parking-coords');
    const saved = getSavedParking();

    const btnSave = document.getElementById('btn-park-save');
    const elSavedAt = document.getElementById('parking-saved-at');
    if (!saved || typeof saved.lat !== 'number' || typeof saved.lng !== 'number') {
      if (elTimer) elTimer.textContent = '00:00:00';
      if (elCoords) elCoords.textContent = 'Chưa lưu vị trí đỗ xe';
      if (elSavedAt) elSavedAt.textContent = '';
      if (btnSave) {
        btnSave.classList.remove('park-saved');
        const l = btnSave.querySelector('.lbl'); if (l) l.textContent = 'Lưu vị trí đỗ xe';
      }
      if (parkingTimerInterval) {
        clearInterval(parkingTimerInterval);
        parkingTimerInterval = null;
      }
      return;
    }

    if (elCoords) {
      elCoords.textContent = `${saved.lat.toFixed(6)}, ${saved.lng.toFixed(6)}`;
    }
    if (elSavedAt && saved.timestamp) {
      elSavedAt.textContent = 'Đã lưu lúc ' + new Date(saved.timestamp).toLocaleString('vi-VN');
    }
    if (btnSave) {
      btnSave.classList.add('park-saved');
      const l = btnSave.querySelector('.lbl'); if (l) l.textContent = 'Đã lưu — cập nhật vị trí';
    }

    const renderTick = () => {
      if (!elTimer) return;
      const elapsedSec = Math.max(0, (Date.now() - saved.timestamp) / 1000);
      elTimer.textContent = formatDurationHMS(elapsedSec);
    };

    renderTick();
    if (parkingTimerInterval) clearInterval(parkingTimerInterval);
    parkingTimerInterval = setInterval(renderTick, 1000);
  }

  async function saveParkingLocation() {
    try {
      const coords = await getCurrentCoords();
      const payload = {
        lat: coords.lat,
        lng: coords.lng,
        timestamp: Date.now()
      };
      localStorage.setItem(PARKING_STORAGE_KEY, JSON.stringify(payload));
      updateParkingUI();
      if (window.VF6.bus) window.VF6.bus.emit('settings', {});

      if (window.VF6.toast) window.VF6.toast('Đã ghim vị trí đỗ xe VF6!');
      if (window.VF6.speak) window.VF6.speak('Đã lưu tọa độ đỗ xe của bạn.', { priority: 2, mood: 'grateful' });
    } catch (err) {
      console.error('[VF6 Parking] Không lấy được GPS:', err);
      if (window.VF6.toast) {
        window.VF6.toast('Không lấy được tọa độ GPS. Hãy bật quyền Vị trí!');
      }
    }
  }

  function openParkingWaze() {
    const saved = getSavedParking();
    const url =
      saved && typeof saved.lat === 'number' && typeof saved.lng === 'number'
        ? `https://waze.com/ul?ll=${saved.lat},${saved.lng}&navigate=yes`
        : 'https://waze.com/ul';
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function openParkingGoogleMaps() {
    const saved = getSavedParking();
    const url =
      saved && typeof saved.lat === 'number' && typeof saved.lng === 'number'
        ? `https://www.google.com/maps/dir/?api=1&destination=${saved.lat},${saved.lng}`
        : 'https://www.google.com/maps';
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function shareParking() {
    const saved = getSavedParking();
    if (!saved || typeof saved.lat !== 'number') {
      if (window.VF6.toast) window.VF6.toast('Chưa lưu vị trí đỗ xe. Bấm “Lưu vị trí đỗ xe” trước nhé.');
      return;
    }
    const url = 'https://www.google.com/maps/dir/?api=1&destination=' + saved.lat + ',' + saved.lng;
    const text = 'Vị trí đỗ xe VF6 của tôi: ' + url;
    try {
      if (navigator.share) { await navigator.share({ title: 'Vị trí đỗ xe VF6', text: text, url: url }); return; }
      throw new Error('no-share');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(text);
        if (window.VF6.toast) window.VF6.toast('Đã sao chép link vị trí đỗ xe.');
      } catch (_) {
        if (window.VF6.toast) window.VF6.toast(url);
      }
    }
  }

  function clearParking() {
    try { localStorage.removeItem(PARKING_STORAGE_KEY); } catch (_) {}
    updateParkingUI();
    if (window.VF6.bus) window.VF6.bus.emit('settings', {});
    if (window.VF6.toast) window.VF6.toast('Đã xóa vị trí đỗ xe đã lưu.');
  }

  // =========================================================================
  // 5. KHỞI TẠO & GẮN SỰ KIỆN DOM / EVENT BUS
  // =========================================================================
  function initTracker() {
    // Lắng nghe sự kiện GPS từ VF6.bus
    if (window.VF6.bus && typeof window.VF6.bus.on === 'function') {
      window.VF6.bus.on('gps', handleGpsEvent);
    }

    // Nút Bắt đầu / Kết thúc chuyến đi
    const btnTripToggle = document.getElementById('btn-trip-toggle');
    if (btnTripToggle) {
      btnTripToggle.addEventListener('click', () => {
        if (tripTracker.isRecording) {
          stopTrip();
        } else {
          startTrip();
        }
      });
    }

    // Các nút Thẻ Đỗ xe thông minh
    const btnParkSave = document.getElementById('btn-park-save');
    if (btnParkSave) {
      btnParkSave.addEventListener('click', saveParkingLocation);
    }

    const btnParkWaze = document.getElementById('btn-park-waze');
    if (btnParkWaze) {
      btnParkWaze.addEventListener('click', openParkingWaze);
    }

    const btnParkGmaps = document.getElementById('btn-park-gmaps');
    if (btnParkGmaps) {
      btnParkGmaps.addEventListener('click', openParkingGoogleMaps);
    }
    const btnParkShare = document.getElementById('btn-park-share');
    if (btnParkShare) btnParkShare.addEventListener('click', shareParking);
    const btnParkClear = document.getElementById('btn-park-clear');
    if (btnParkClear) btnParkClear.addEventListener('click', clearParking);

    // Khôi phục giao diện lịch sử chuyến đi & bộ đếm đỗ xe khi tải trang
    renderTripHistory();
    updateParkingUI();
  }

  // Xuất API public cho các module khác (như sync.js) gọi lại renderTripHistory
  window.VF6.tracker = {
    startTrip,
    stopTrip,
    renderTripHistory,
    saveParkingLocation,
    updateParkingUI,
    shareParking,
    clearParking,
    getSavedParking
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTracker);
  } else {
    initTracker();
  }
})();
