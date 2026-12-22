/* VF6 Copilot v3.1 — install prompt, themes, Chill filters, live insight strip */
(function () {
  'use strict';
  var deferredInstallPrompt = null;

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }
  function isIOS() {
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent || '') ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  }
  function toast(message) {
    if (window.VF6 && typeof window.VF6.toast === 'function') window.VF6.toast(message);
  }
  function updateInstallButtons() {
    var installed = isStandalone();
    ['btn-install-app', 'btn-install-app-settings'].forEach(function (id) {
      var btn = document.getElementById(id);
      if (!btn) return;
      var label = btn.querySelector('span:last-child');
      if (label) label.textContent = installed ? 'Đã cài như app trên máy này' : (id === 'btn-install-app' ? 'Cài app lên iPhone' : 'Cài app / xem hướng dẫn');
      btn.classList.toggle('installed', installed);
      btn.setAttribute('aria-label', installed ? 'VF6 Copilot đã được cài như app' : 'Cài VF6 Copilot lên màn hình chính');
    });
    var hint = document.getElementById('install-hint');
    if (hint) {
      hint.textContent = installed
        ? 'Bạn đang mở bản đã cài trên màn hình chính — toàn màn hình, offline và giữ quyền cảm biến tốt hơn.'
        : 'Mở bằng Safari → Chia sẻ → Thêm vào Màn hình chính để dùng như app thật, toàn màn hình và offline.';
    }
  }
  function showInstallGuide() {
    if (isStandalone()) {
      toast('VF6 Copilot đã được cài như app trên máy này');
      return;
    }
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') toast('Đang cài VF6 Copilot…');
        deferredInstallPrompt = null;
        updateInstallButtons();
      }).catch(function () {});
      return;
    }
    if (isIOS()) {
      toast('Trên iPhone: bấm Chia sẻ ↑ rồi chọn “Thêm vào Màn hình chính”');
      var hint = document.getElementById('install-hint');
      if (hint) hint.textContent = 'Hướng dẫn iPhone 12 Pro: mở link GitHub Pages bằng Safari → nút Chia sẻ ↑ ở thanh dưới → Thêm vào Màn hình chính → Thêm. Sau đó mở VF6 Copilot từ biểu tượng ngoài màn hình chính.';
      return;
    }
    toast('Mở menu trình duyệt rồi chọn “Cài đặt ứng dụng” / “Thêm vào màn hình chính”');
  }
  function initInstall() {
    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      deferredInstallPrompt = event;
      updateInstallButtons();
    });
    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      updateInstallButtons();
      toast('Đã cài VF6 Copilot lên màn hình chính');
    });
    ['btn-install-app', 'btn-install-app-settings'].forEach(function (id) {
      var btn = document.getElementById(id);
      if (btn) btn.addEventListener('click', showInstallGuide);
    });
    updateInstallButtons();
  }

  function initChillFilters() {
    var filters = Array.prototype.slice.call(document.querySelectorAll('.chill-filter'));
    var cards = Array.prototype.slice.call(document.querySelectorAll('.chill-card[data-scene]'));
    filters.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var filter = btn.getAttribute('data-filter') || 'all';
        filters.forEach(function (item) { item.classList.toggle('active', item === btn); });
        cards.forEach(function (card) {
          card.hidden = filter !== 'all' && card.getAttribute('data-category') !== filter;
        });
      });
    });
  }

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el && el.textContent !== value) el.textContent = value;
  }
  function updateInsight() {
    var state = (window.VF6 && window.VF6.state) || {};
    var speed = Math.round(Number(state.speedKmh) || 0);
    setText('insight-speed', speed + ' km/h');
    setText('insight-xp', '+' + (Number(state.xp) || 0) + ' XP');
    var metrics = window.VF6 && window.VF6.attention && window.VF6.attention.stats
      ? window.VF6.attention.stats.metrics : null;
    if (metrics && metrics.score) setText('insight-focus', Math.round(metrics.score) + '%');
    else if (state.attention === 'focused') setText('insight-focus', 'Tốt');
    else if (state.attention && state.attention !== 'off') setText('insight-focus', 'Cần chú ý');
    else setText('insight-focus', '--%');

    var tip = 'Mochi đang canh đường cùng bạn. Chạm vào Mochi để nghe một câu dễ thương.';
    if (speed > (Number(state.speedLimit) || 80)) tip = 'Đang vượt ngưỡng tốc độ đã cài — nhả ga nhẹ và giữ khoảng cách an toàn nhé.';
    else if (state.attention === 'drowsy') tip = 'Mắt thần thấy dấu hiệu buồn ngủ. Hãy dừng xe ở nơi an toàn, uống nước và nghỉ mắt.';
    else if (state.attention === 'distracted') tip = 'Mắt thần thấy bạn đang lơ là. Nhìn thẳng phía trước, Mochi sẽ lo phần trò chuyện.';
    else if (speed >= 30) tip = 'Xe đang lăn bánh êm. Giữ lái mượt để ly nước ở màn Cockpit không đổ và nhận thêm XP.';
    setText('insight-tip', tip);
  }
  function initInsight() {
    updateInsight();
    window.setInterval(updateInsight, 1000);
    if (window.VF6 && window.VF6.bus) {
      window.VF6.bus.on('attention', updateInsight);
      window.VF6.bus.on('gps', updateInsight);
      window.VF6.bus.on('xp', updateInsight);
    }
  }

  function initTheme() {
    var select = document.getElementById('set-theme');
    var saved = 'mint';
    try { saved = localStorage.getItem('vf6_theme') || 'mint'; } catch (_) {}
    var valid = ['mint','sakura','galaxy','sunset','ocean','matcha','luxury'];
    if (valid.indexOf(saved) === -1) saved = 'mint';
    document.body.setAttribute('data-theme', saved);
    if (select) {
      select.value = saved;
      select.addEventListener('change', function () {
        document.body.setAttribute('data-theme', select.value);
        try { localStorage.setItem('vf6_theme', select.value); } catch (_) {}
        toast('Đã đổi theme giao diện và màu Mochi');
      });
    }
  }

  function init() {
    initTheme();
    initInstall();
    initChillFilters();
    initInsight();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
