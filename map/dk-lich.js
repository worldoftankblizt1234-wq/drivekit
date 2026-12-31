/* Lich Duong Viet — lich ca nhan trong app, song song Google Calendar.
   Luu tren may (localStorage) + dong bo theo tai khoan qua cau noi
   window.dkLichCloud (app.js cap, Firestore users/{uid}/lichDuongViet)
   khi da dang nhap. Chua dang nhap thi chi luu tren may. */
(function () {
  'use strict';
  if (window._dkLichDone) return; window._dkLichDone = true;

  var LS_KEY = 'dk_lich_events_v1';
  var COLORS = ['#1a73e8', '#0b8043', '#e8710a', '#d93025', '#9334e6', '#12a5af'];
  var WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  var events = [];
  var viewY, viewM, selKey; // thang dang xem + ngay dang chon (yyyy-mm-dd)
  var editingId = null, formColor = COLORS[0];
  var root = null, formEl = null, reminded = {};

  /* ---------- ngay thang (ham thuan, co test) ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(k) { var p = String(k).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addMonths(y, m, delta) {
    var t = y * 12 + m + delta;
    return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
  }
  function monthGrid(y, m) {
    // Luoi 6 tuan x 7 ngay, tuan bat dau thu Hai, gom ngay thang truoc/sau.
    var first = new Date(y, m, 1);
    var lead = (first.getDay() + 6) % 7;
    var start = new Date(y, m, 1 - lead);
    var cells = [];
    for (var i = 0; i < 42; i++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      cells.push({ key: keyOf(d), day: d.getDate(), inMonth: d.getMonth() === m });
    }
    return cells;
  }
  function evStart(e) { return new Date(e.start); }
  function evEnd(e) { return new Date(e.end || e.start); }
  function eventsOnDay(list, key) {
    var d0 = parseKey(key).getTime(), d1 = d0 + 86400000;
    return list.filter(function (e) {
      if (e.deleted) return false;
      var s = evStart(e).getTime(), en = evEnd(e).getTime();
      if (isNaN(s)) return false;
      if (isNaN(en) || en <= s) en = s + 3600000;
      return s < d1 && en > d0;
    }).sort(function (a, b) { return evStart(a) - evStart(b); });
  }
  window.__dkLichTest = { monthGrid: monthGrid, addMonths: addMonths, eventsOnDay: eventsOnDay, keyOf: keyOf };

  /* ---------- luu tru ---------- */
  function loadLocal() {
    try { events = JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch (e) { events = []; }
    if (!Array.isArray(events)) events = [];
  }
  function saveLocal() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(events)); } catch (e) {}
  }
  function cloud() { return (window.dkLichCloud && window.dkUid) ? window.dkLichCloud : null; }
  function mergeIn(remote) {
    var byId = {};
    events.forEach(function (e) { byId[e.id] = e; });
    var changed = false;
    (remote || []).forEach(function (r) {
      if (!r || !r.id) return;
      var cur = byId[r.id];
      if (!cur || (r.updatedAt || 0) > (cur.updatedAt || 0)) { byId[r.id] = r; changed = true; }
    });
    events = Object.keys(byId).map(function (k) { return byId[k]; });
    if (changed) saveLocal();
    return changed;
  }
  function syncFromCloud() {
    var c = cloud(); if (!c) return;
    c.load().then(function (remote) {
      if (mergeIn(remote) && root && root.classList.contains('open')) render();
      // Day len may chu cac su kien tren may chua co tren do.
      var remoteIds = {};
      (remote || []).forEach(function (r) { remoteIds[r.id] = r.updatedAt || 0; });
      events.forEach(function (e) {
        if (!(e.id in remoteIds) || (e.updatedAt || 0) > remoteIds[e.id]) c.upsert(e).catch(function () {});
      });
      syncReminders();
    }).catch(function () {});
  }
  /* Dong bo gio nhac len may chu de nhac ca khi dong app (FCM). */
  var remindSyncTimer = null;
  function syncReminders() {
    if (!window.dkUid || !window.dkIdToken) return;
    clearTimeout(remindSyncTimer);
    remindSyncTimer = setTimeout(function () {
      window.dkIdToken().then(function (t) {
        if (!t) return;
        return fetch('https://ai.adofminh123.workers.dev/lich-reminders', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: t, events: events })
        });
      }).catch(function () {});
    }, 800);
  }
  function persist(e) {
    saveLocal();
    var c = cloud(); if (c) c.upsert(e).catch(function () {});
    syncReminders();
  }
  function upsertEvent(e) {
    e.updatedAt = Date.now();
    var i = events.findIndex(function (x) { return x.id === e.id; });
    if (i >= 0) events[i] = e; else events.push(e);
    persist(e);
    return e;
  }
  function newId() { return 'lich_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  /* ---------- nhac viec ---------- */
  function checkReminders() {
    var now = Date.now();
    events.forEach(function (e) {
      if (e.deleted || !e.remind) return;
      var at = evStart(e).getTime() - e.remind * 60000;
      var tag = e.id + '@' + e.start;
      if (now >= at && now < evStart(e).getTime() + 60000 && !reminded[tag]) {
        reminded[tag] = 1;
        var msg = 'Lịch Đường Việt: ' + e.title + ' lúc ' + fmtTime(evStart(e)) + (e.place ? ' tại ' + e.place : '');
        try {
          if (window.Notification && Notification.permission === 'granted') new Notification('Lịch Đường Việt', { body: msg });
        } catch (err) {}
        if (typeof window.dkToast === 'function') window.dkToast(msg);
        else if (typeof window.showToast === 'function') window.showToast(msg);
      }
    });
  }
  setInterval(checkReminders, 30000);


  /* ---------- thong bao day nhac lich tren web ---------- */
  var LICH_VAPID_PUBLIC_KEY = 'BEzGLVf3R2KFRuRk18deZCkJtZdn933-ZBrT9O_2ZZs6TqM7p5_1fEKhwo8Fyzctx7REoX7UCIw7lY-Zrh8Cr5Q';
  function isNativeApp() {
    try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); }
    catch (e) { return false; }
  }
  function webPushSupported() {
    return !isNativeApp() && ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
  }
  function vapidKeyBytes(b64url) {
    var pad = '='.repeat((4 - (b64url.length % 4)) % 4);
    var raw = atob((b64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function lichSwReg() {
    return navigator.serviceWorker.register('dk-lich-sw.js', { scope: 'lich-push/', updateViaCache: 'none' });
  }
  function savePushSub(sub) {
    if (!window.dkUid || !window.dkIdToken) return Promise.reject(new Error('chua dang nhap'));
    return window.dkIdToken().then(function (t) {
      if (!t) throw new Error('chua dang nhap');
      return fetch('https://ai.adofminh123.workers.dev/lich-push-sub', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: t, subscription: sub ? sub.toJSON() : null, ua: navigator.userAgent || '' })
      });
    }).then(function (r) { if (!r.ok) throw new Error('luu subscription that bai'); });
  }
  var pushState = 'unknown'; // unknown | on | off | denied | unsupported | native
  function paintPushNote() {
    if (!root) return;
    var el = root.querySelector('[data-el="pushnote"]');
    if (!el) return;
    if (pushState === 'native') { el.style.display = 'none'; return; }
    el.style.display = '';
    var btn = el.querySelector('[data-act="push"]');
    var txt = el.querySelector('[data-el="pushtext"]');
    if (pushState === 'on') {
      txt.textContent = 'Đã bật thông báo nhắc lịch: đóng tab web vẫn được nhắc.';
      btn.textContent = 'Tắt thông báo';
    } else if (pushState === 'denied') {
      txt.textContent = 'Thông báo đang bị chặn. Hãy cho phép trong cài đặt trình duyệt rồi quay lại bật.';
      btn.textContent = 'Bật thông báo nhắc lịch';
    } else if (pushState === 'unsupported') {
      txt.textContent = 'Trình duyệt này chưa hỗ trợ thông báo đẩy. Trên iPhone/iPad: thêm Đường Việt vào Màn hình chính rồi mở từ biểu tượng đó.';
      btn.style.display = 'none';
    } else {
      txt.textContent = 'Bật thông báo để đóng tab web vẫn được nhắc lịch hẹn.';
      btn.textContent = 'Bật thông báo nhắc lịch';
    }
  }
  function refreshPushState() {
    if (isNativeApp()) { pushState = 'native'; paintPushNote(); return; }
    if (!webPushSupported()) { pushState = 'unsupported'; paintPushNote(); return; }
    if (Notification.permission === 'denied') { pushState = 'denied'; paintPushNote(); return; }
    lichSwReg().then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) {
      pushState = (sub && Notification.permission === 'granted') ? 'on' : 'off';
      paintPushNote();
      // Da bat tu truoc: lam moi ban ghi tren may chu (endpoint co the doi).
      if (pushState === 'on' && window.dkUid) savePushSub(sub).catch(function () {});
    }).catch(function () { pushState = 'off'; paintPushNote(); });
  }
  function togglePush() {
    if (!webPushSupported()) { refreshPushState(); return; }
    if (!window.dkUid) { alert('Bạn đăng nhập trước đã nhé, lịch đồng bộ theo tài khoản mới nhắc được khi đóng tab.'); return; }
    if (pushState === 'on') {
      lichSwReg().then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) {
        return (sub ? sub.unsubscribe() : Promise.resolve()).then(function () { return savePushSub(null); });
      }).then(function () { pushState = 'off'; paintPushNote(); }).catch(function () {});
      return;
    }
    Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') { pushState = perm === 'denied' ? 'denied' : 'off'; paintPushNote(); return null; }
      return lichSwReg().then(function (reg) {
        return reg.pushManager.getSubscription().then(function (sub) {
          if (sub) return sub;
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKeyBytes(LICH_VAPID_PUBLIC_KEY) });
        });
      }).then(function (sub) { return savePushSub(sub); }).then(function () {
        pushState = 'on'; paintPushNote(); syncReminders();
        if (typeof window.dkToast === 'function') window.dkToast('Đã bật thông báo nhắc lịch. Đóng tab web vẫn được nhắc.');
      });
    }).catch(function () {
      alert('Chưa bật được thông báo nhắc lịch, bạn thử lại sau nhé.');
      refreshPushState();
    });
  }

  /* ---------- giao dien ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtTime(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fmtDayLabel(key) {
    var d = parseKey(key);
    var names = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
    return names[d.getDay()] + ', ' + d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
  }
  var CSS = ''
    + '.dklich{position:fixed;inset:0;z-index:3200;background:#17181a;color:#f5f5f5;display:none;flex-direction:column;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}'
    + '.dklich.open{display:flex}'
    + 'body.light-mode .dklich{background:#fff;color:#1f1f1f}'
    + '.dklich-head{display:flex;align-items:center;gap:4px;padding:10px 8px 6px}'
    + '.dklich-head h2{font-size:16.5px;font-weight:500;margin:0 4px;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.dklich-head h2 b{font-weight:700}'
    + '.dklich-btn{border:1px solid #444746;background:transparent;color:inherit;border-radius:999px;padding:6px 11px;font-size:13px;font-weight:600;cursor:pointer}'
    + 'body.light-mode .dklich-btn{border-color:#dadce0}'
    + '.dklich-icon{border:none;background:transparent;color:inherit;width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none}'
    + '.dklich-icon:active{background:rgba(127,127,127,.25)}'
    + '.dklich-icon svg{width:22px;height:22px}'
    + '.dklich-month{font-size:16px;font-weight:600;padding:2px 16px 8px}'
    + '.dklich-wd{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;font-size:11.5px;font-weight:600;color:#9aa0a6;padding:0 6px}'
    + '.dklich-grid{display:grid;grid-template-columns:repeat(7,1fr);padding:2px 6px 6px;border-bottom:1px solid #2b2b2b}'
    + 'body.light-mode .dklich-grid{border-bottom-color:#e8eaed}'
    + 'body.light-mode .dklich-chip{filter:none}'
    + '.dklich-cell{min-height:56px;padding:3px 2px;border:none;background:transparent;color:inherit;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;font:inherit}'
    + '.dklich-num{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px}'
    + '.dklich-cell.out .dklich-num{color:#80868b}'
    + '.dklich-cell.today .dklich-num{background:#33507e;color:#ffffff;font-weight:700}'
    + 'body.light-mode .dklich-cell.today .dklich-num{background:#1a73e8;color:#fff}'
    + '.dklich-cell.sel .dklich-num{outline:2px solid #7aa2d6;outline-offset:-2px}'
    + 'body.light-mode .dklich-cell.sel .dklich-num{outline-color:#1a73e8}'
    + '.dklich-chip{filter:saturate(.72) brightness(.88);max-width:100%;font-size:10px;line-height:1.5;padding:0 5px;border-radius:4px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.dklich-more{font-size:10px;color:#9aa0a6}'
    + '.dklich-list{flex:1;overflow-y:auto;padding:10px 14px 96px}'
    + '.dklich-list h3{font-size:14.5px;margin:4px 0 10px;font-weight:600}'
    + '.dklich-empty{color:#9aa0a6;font-size:14px;padding:14px 2px}'
    + '.dklich-ev{display:flex;gap:12px;width:100%;text-align:left;border:none;background:transparent;color:inherit;padding:10px 4px;cursor:pointer;font:inherit;border-radius:10px}'
    + '.dklich-ev:active{background:rgba(127,127,127,.18)}'
    + '.dklich-bar{width:5px;border-radius:3px;flex:none}'
    + '.dklich-ev-main{flex:1;min-width:0}'
    + '.dklich-ev-title{font-size:15.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.dklich-ev-sub{font-size:13px;color:#9aa0a6;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.dklich-fab{position:absolute;right:18px;bottom:22px;width:60px;height:60px;border-radius:18px;border:none;background:#33507e;color:#ffffff;box-shadow:0 4px 16px rgba(0,0,0,.4);cursor:pointer;display:flex;align-items:center;justify-content:center}'
    + 'body.light-mode .dklich-fab{background:#c2e7ff;color:#001d35}'
    + '.dklich-fab svg{width:28px;height:28px}'
    + '.dklich-form-wrap{position:fixed;inset:0;z-index:3300;background:rgba(0,0,0,.5);display:none;align-items:flex-end}'
    + '.dklich-form-wrap.open{display:flex}'
    + '.dklich-form{background:#1e1f21;color:#f5f5f5;width:100%;max-height:92dvh;overflow-y:auto;border-radius:22px 22px 0 0;padding:10px 18px 26px;box-sizing:border-box}'
    + 'body.light-mode .dklich-form{background:#fff;color:#1f1f1f}'
    + '.dklich-handle{width:38px;height:4px;border-radius:2px;background:#5f6368;margin:2px auto 14px}'
    + '.dklich-form h3{margin:0 0 14px;font-size:18px}'
    + '.dklich-field{margin-bottom:14px}'
    + '.dklich-field label{display:block;font-size:12.5px;font-weight:600;color:#9aa0a6;margin-bottom:6px}'
    + '.dklich-field input,.dklich-field select,.dklich-field textarea{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #444746;background:transparent;color:inherit;font-size:16px;font-family:inherit}'
    + 'body.light-mode .dklich-field input,body.light-mode .dklich-field select,body.light-mode .dklich-field textarea{border-color:#dadce0}'
    + '.dklich-row{display:flex;gap:10px}.dklich-row .dklich-field{flex:1;min-width:0}'
    + '.dklich-colors{display:flex;gap:10px}'
    + '.dklich-color{width:34px;height:34px;border-radius:50%;border:3px solid transparent;cursor:pointer;padding:0}'
    + '.dklich-color.on{border-color:#e3e3e3;outline:2px solid #80868b}'
    + '.dklich-actions{display:flex;gap:10px;margin-top:6px}'
    + '.dklich-save{flex:1;padding:14px;border:none;border-radius:999px;background:#33507e;color:#ffffff;font-size:15.5px;font-weight:700;cursor:pointer}'
    + 'body.light-mode .dklich-save{background:#1a73e8;color:#fff}'
    + '.dklich-del{padding:14px 18px;border:1px solid #d93025;border-radius:999px;background:transparent;color:#f28b82;font-size:15px;font-weight:600;cursor:pointer}'
    + 'body.light-mode .dklich-del{color:#d93025}'
    + '.dklich-note{font-size:12.5px;color:#9aa0a6;padding:0 16px 8px}'
    + '.dklich-push{display:flex;align-items:center;gap:10px;padding:2px 16px 10px}'
    + '.dklich-push span{flex:1;font-size:12.5px;color:#9aa0a6}'
    + '.dklich-push button{flex:none;display:inline-flex;align-items:center;gap:6px;border:1px solid #444746;background:transparent;color:inherit;border-radius:999px;padding:7px 12px;font-size:13px;font-weight:600;cursor:pointer}'
    + 'body.light-mode .dklich-push button{border-color:#dadce0}'
    + '.dklich-push button svg{width:16px;height:16px}';
  function icon(paths) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>';
  }
  function build() {
    if (root) return;
    var style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
    root = document.createElement('div');
    root.className = 'dklich'; root.id = 'dkLichPage';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Lịch Đường Việt');
    root.innerHTML = ''
      + '<div class="dklich-head">'
      + '<button type="button" class="dklich-icon" data-act="close" aria-label="Đóng lịch">' + icon('<polyline points="15 6 9 12 15 18"/>') + '</button>'
      + '<h2><b>Lịch</b> Đường Việt</h2>'
      + '<button type="button" class="dklich-btn" data-act="today">Hôm nay</button>'
      + '<button type="button" class="dklich-icon" data-act="prev" aria-label="Tháng trước">' + icon('<polyline points="15 6 9 12 15 18"/>') + '</button>'
      + '<button type="button" class="dklich-icon" data-act="next" aria-label="Tháng sau">' + icon('<polyline points="9 6 15 12 9 18"/>') + '</button>'
      + '</div>'
      + '<div class="dklich-month" data-el="month"></div>'
      + '<div class="dklich-wd">' + WD.map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div>'
      + '<div class="dklich-grid" data-el="grid"></div>'
      + '<div class="dklich-note" data-el="syncnote"></div>'
      + '<div class="dklich-push" data-el="pushnote"><span data-el="pushtext">Bật thông báo để đóng tab web vẫn được nhắc lịch hẹn.</span>'
      + '<button type="button" data-act="push">' + icon('<path d="M18 8 a6 6 0 1 0 -12 0 c0 7 -3 8 -3 8 h18 s-3 -1 -3 -8"/><path d="M10.3 21 a2 2 0 0 0 3.4 0"/>') + 'Bật thông báo nhắc lịch</button></div>'
      + '<div class="dklich-list" data-el="list"></div>'
      + '<button type="button" class="dklich-fab" data-act="add" aria-label="Tạo sự kiện">' + icon('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>') + '</button>';
    document.body.appendChild(root);
    root.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-act]');
      if (btn) {
        var act = btn.getAttribute('data-act');
        if (act === 'close') close();
        else if (act === 'today') { var n = new Date(); viewY = n.getFullYear(); viewM = n.getMonth(); selKey = keyOf(n); render(); }
        else if (act === 'prev' || act === 'next') { var r = addMonths(viewY, viewM, act === 'prev' ? -1 : 1); viewY = r.y; viewM = r.m; render(); }
        else if (act === 'add') openForm(null);
        else if (act === 'push') togglePush();
        return;
      }
      var cell = ev.target.closest('[data-day]');
      if (cell) { selKey = cell.getAttribute('data-day'); render(); return; }
      var evBtn = ev.target.closest('[data-ev]');
      if (evBtn) {
        var found = events.find(function (e) { return e.id === evBtn.getAttribute('data-ev'); });
        if (found) openForm(found);
      }
    });
    // Vuot ngang de chuyen thang nhu Google Calendar.
    var tx = null;
    root.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (tx == null) return;
      var dx = e.changedTouches[0].clientX - tx; tx = null;
      if (Math.abs(dx) < 70) return;
      var r = addMonths(viewY, viewM, dx < 0 ? 1 : -1); viewY = r.y; viewM = r.m; render();
    }, { passive: true });
  }
  function render() {
    if (!root) return;
    var todayKey = keyOf(new Date());
    root.querySelector('[data-el="month"]').textContent = 'Tháng ' + (viewM + 1) + ' năm ' + viewY;
    root.querySelector('[data-el="syncnote"]').textContent = cloud()
      ? 'Đã đăng nhập: lịch đồng bộ theo tài khoản của bạn.'
      : 'Chưa đăng nhập: lịch chỉ lưu trên máy này.';
    var cells = monthGrid(viewY, viewM);
    root.querySelector('[data-el="grid"]').innerHTML = cells.map(function (c) {
      var dayEvs = eventsOnDay(events, c.key);
      var chips = dayEvs.slice(0, 2).map(function (e) {
        return '<span class="dklich-chip" style="background:' + esc(e.color || COLORS[0]) + '">' + esc(e.title) + '</span>';
      }).join('');
      var more = dayEvs.length > 2 ? '<span class="dklich-more">+' + (dayEvs.length - 2) + ' nữa</span>' : '';
      var cls = 'dklich-cell' + (c.inMonth ? '' : ' out') + (c.key === todayKey ? ' today' : '') + (c.key === selKey ? ' sel' : '');
      return '<button type="button" class="' + cls + '" data-day="' + c.key + '"><span class="dklich-num">' + c.day + '</span>' + chips + more + '</button>';
    }).join('');
    var list = eventsOnDay(events, selKey);
    var html = '<h3>' + fmtDayLabel(selKey) + '</h3>';
    if (!list.length) html += '<div class="dklich-empty">Không có sự kiện. Bấm nút + để tạo lịch hẹn.</div>';
    html += list.map(function (e) {
      var s = evStart(e), en = evEnd(e);
      var when = fmtTime(s) + ' – ' + fmtTime(en);
      if (keyOf(s) !== keyOf(en)) when = fmtTime(s) + ' ' + s.getDate() + '/' + (s.getMonth() + 1) + ' – ' + fmtTime(en) + ' ' + en.getDate() + '/' + (en.getMonth() + 1);
      var sub = when + (e.place ? ' · ' + e.place : '') + (e.remind ? ' · Nhắc trước ' + e.remind + ' phút' : '');
      return '<button type="button" class="dklich-ev" data-ev="' + esc(e.id) + '">'
        + '<span class="dklich-bar" style="background:' + esc(e.color || COLORS[0]) + '"></span>'
        + '<span class="dklich-ev-main"><span class="dklich-ev-title">' + esc(e.title) + '</span>'
        + '<span class="dklich-ev-sub" style="display:block">' + esc(sub) + '</span>'
        + (e.note ? '<span class="dklich-ev-sub" style="display:block">' + esc(e.note) + '</span>' : '')
        + '</span></button>';
    }).join('');
    root.querySelector('[data-el="list"]').innerHTML = html;
  }
  function toLocalInput(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function openForm(ev) {
    buildForm();
    editingId = ev ? ev.id : null;
    formColor = (ev && ev.color) || COLORS[0];
    var start, end;
    if (ev) { start = evStart(ev); end = evEnd(ev); }
    else {
      start = parseKey(selKey); var now = new Date();
      start.setHours(now.getHours() + 1, 0, 0, 0);
      end = new Date(start.getTime() + 3600000);
    }
    formEl.querySelector('[data-f="title"]').value = ev ? ev.title : '';
    formEl.querySelector('[data-f="start"]').value = toLocalInput(start);
    formEl.querySelector('[data-f="end"]').value = toLocalInput(end);
    formEl.querySelector('[data-f="place"]').value = ev ? (ev.place || '') : '';
    formEl.querySelector('[data-f="note"]').value = ev ? (ev.note || '') : '';
    formEl.querySelector('[data-f="remind"]').value = String(ev ? (ev.remind || 0) : 30);
    formEl.querySelector('[data-f="heading"]').textContent = ev ? 'Sửa sự kiện' : 'Sự kiện mới';
    formEl.querySelector('[data-f="del"]').style.display = ev ? '' : 'none';
    paintColors();
    formEl.classList.add('open');
    setTimeout(function () { formEl.querySelector('[data-f="title"]').focus(); }, 60);
  }
  function paintColors() {
    formEl.querySelectorAll('.dklich-color').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-color') === formColor);
    });
  }
  function buildForm() {
    if (formEl) return;
    formEl = document.createElement('div');
    formEl.className = 'dklich-form-wrap';
    formEl.innerHTML = '<div class="dklich-form"><div class="dklich-handle"></div>'
      + '<h3 data-f="heading">Sự kiện mới</h3>'
      + '<div class="dklich-field"><label>Tiêu đề</label><input data-f="title" type="text" maxlength="120" placeholder="Ví dụ: Đi họp, Khám xe"></div>'
      + '<div class="dklich-field"><label>Bắt đầu</label><input data-f="start" type="datetime-local"></div>'
      + '<div class="dklich-field"><label>Kết thúc</label><input data-f="end" type="datetime-local"></div>'
      + '<div class="dklich-field"><label>Địa điểm</label><input data-f="place" type="text" maxlength="160" placeholder="Không bắt buộc"></div>'
      + '<div class="dklich-row"><div class="dklich-field"><label>Nhắc trước</label><select data-f="remind">'
      + '<option value="0">Không nhắc</option><option value="5">5 phút</option><option value="15">15 phút</option>'
      + '<option value="30">30 phút</option><option value="60">1 giờ</option><option value="1440">1 ngày</option></select></div>'
      + '<div class="dklich-field"><label>Màu sự kiện</label><div class="dklich-colors">'
      + COLORS.map(function (c) { return '<button type="button" class="dklich-color" data-color="' + c + '" style="background:' + c + '" aria-label="Màu ' + c + '"></button>'; }).join('')
      + '</div></div></div>'
      + '<div class="dklich-field"><label>Ghi chú</label><textarea data-f="note" rows="2" maxlength="500" placeholder="Không bắt buộc"></textarea></div>'
      + '<div class="dklich-actions"><button type="button" class="dklich-del" data-f="del">Xóa</button>'
      + '<button type="button" class="dklich-save" data-f="save">Lưu sự kiện</button></div></div>';
    document.body.appendChild(formEl);
    formEl.addEventListener('click', function (e) { if (e.target === formEl) formEl.classList.remove('open'); });
    formEl.querySelectorAll('.dklich-color').forEach(function (b) {
      b.onclick = function () { formColor = b.getAttribute('data-color'); paintColors(); };
    });
    formEl.querySelector('[data-f="save"]').onclick = function () {
      var title = formEl.querySelector('[data-f="title"]').value.trim();
      var startV = formEl.querySelector('[data-f="start"]').value;
      var endV = formEl.querySelector('[data-f="end"]').value;
      if (!title) { alert('Bạn nhập tiêu đề sự kiện đã nhé.'); return; }
      if (!startV) { alert('Bạn chọn ngày giờ bắt đầu đã nhé.'); return; }
      var s = new Date(startV), en = endV ? new Date(endV) : new Date(s.getTime() + 3600000);
      if (isNaN(s)) { alert('Ngày giờ chưa đúng, bạn kiểm tra lại nhé.'); return; }
      if (isNaN(en) || en <= s) en = new Date(s.getTime() + 3600000);
      var remind = parseInt(formEl.querySelector('[data-f="remind"]').value, 10) || 0;
      upsertEvent({
        id: editingId || newId(), title: title,
        start: s.toISOString(), end: en.toISOString(),
        place: formEl.querySelector('[data-f="place"]').value.trim(),
        note: formEl.querySelector('[data-f="note"]').value.trim(),
        remind: remind, color: formColor, deleted: false
      });
      if (remind && window.Notification && Notification.permission === 'default') {
        try { Notification.requestPermission(); } catch (e) {}
      }
      selKey = keyOf(s); viewY = s.getFullYear(); viewM = s.getMonth();
      formEl.classList.remove('open');
      render(); checkReminders();
    };
    formEl.querySelector('[data-f="del"]').onclick = function () {
      if (!editingId) return;
      if (!confirm('Xóa sự kiện này khỏi Lịch Đường Việt?')) return;
      var cur = events.find(function (e) { return e.id === editingId; });
      if (cur) { cur.deleted = true; cur.updatedAt = Date.now(); persist(cur); }
      formEl.classList.remove('open');
      render();
    };
  }
  function open() {
    build();
    loadLocal();
    var n = new Date();
    if (viewY == null) { viewY = n.getFullYear(); viewM = n.getMonth(); selKey = keyOf(n); }
    root.classList.add('open');
    render();
    refreshPushState();
    syncFromCloud();
  }
  function close() { if (root) root.classList.remove('open'); }
  window.dkOpenLichDuongViet = open;
  window.dkCloseLichDuongViet = close;

  /* Tro ly AI tao lich hen: nhan {title,start,end,place,note,remind} */
  window.dkLichAddFromAi = function (obj) {
    try {
      if (!obj || !obj.title || !obj.start) return null;
      var s = new Date(obj.start);
      if (isNaN(s)) return null;
      var en = obj.end ? new Date(obj.end) : new Date(s.getTime() + 3600000);
      if (isNaN(en) || en <= s) en = new Date(s.getTime() + 3600000);
      loadLocal();
      var e = upsertEvent({
        id: newId(), title: String(obj.title).slice(0, 120),
        start: s.toISOString(), end: en.toISOString(),
        place: String(obj.place || '').slice(0, 160),
        note: String(obj.note || '').slice(0, 500),
        remind: (obj.remind == null ? 30 : parseInt(obj.remind, 10) || 0),
        color: COLORS[0], deleted: false
      });
      checkReminders();
      return e;
    } catch (err) { return null; }
  };

  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', function (ev) {
        if (ev && ev.data && ev.data.type === 'dk-lich-push-click') open();
      });
    }
    if (/[?&]lich=1(&|$)/.test(location.search)) setTimeout(open, 600);
  } catch (e) {}
  loadLocal();
  checkReminders();
  syncReminders();
  var remindBootTries = 0;
  var remindBoot = setInterval(function () {
    remindBootTries++;
    if (window.dkUid) { clearInterval(remindBoot); syncFromCloud(); }
    else if (remindBootTries > 40) clearInterval(remindBoot);
  }, 3000);
})();
