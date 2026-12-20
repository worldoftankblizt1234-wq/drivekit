/* resource-router.js - Bo dieu phoi tai nguyen trong may (giai doan 1).
   Nguyen tac hoc tu DeepSeek: chi kich hoat phan viec can thiet, trang thai
   dung chung nen gon, can bang tai theo do tre/pin/nhiet, chuan bi truoc.
   Khong chua mo hinh nao: chi quyet dinh nhip quet camera, thu tu viec nang
   va giu trang thai gon (bien dang theo doi, dem am thanh doc san). */
(function () {
  'use strict';
  if (window.DKResource) return;

  var state = {
    speedKmh: null,          /* null = chua co GPS, khong doan la dung yen */
    speedAt: 0,
    navigating: false,
    batteryLevel: null,      /* 0..1 neu doc duoc */
    batteryCharging: null,
    inferenceEmaMs: null,    /* do tre nhan dien trung binh, proxy tai/nhiet */
    lastInferenceMs: 0,
    ttsBusy: 0,              /* so yeu cau tong hop giong dang cho/chay */
    navVoiceAt: 0,
    navVoiceCategory: '',
    trackedSign: null,       /* {sign, conf, hits, firstAt, lastAt, x} */
    trackedCameraAt: 0,
    jobs: {}                 /* ten viec -> {priority, since} */
  };
  var ttsCache = new Map();  /* khoa cau+toc do -> Promise<audio>, toi da 12 */
  var TTS_CACHE_MAX = 12;
  var SIGN_TRACK_TTL_MS = 8000;

  function now() { return Date.now(); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* Pin: chi doc neu trinh duyet cho, khong doc duoc thi bo qua. */
  try {
    if (navigator.getBattery) {
      navigator.getBattery().then(function (b) {
        function sync() { state.batteryLevel = b.level; state.batteryCharging = !!b.charging; }
        sync();
        b.addEventListener('levelchange', sync);
        b.addEventListener('chargingchange', sync);
      }).catch(function () {});
    }
  } catch (e) {}

  function noteGps(speedKmh, navigating) {
    if (typeof speedKmh === 'number' && isFinite(speedKmh)) {
      state.speedKmh = clamp(speedKmh, 0, 252);
      state.speedAt = now();
    }
    if (typeof navigating === 'boolean') state.navigating = navigating;
  }
  function isNavigating() {
    if (state.navigating) return true;
    try {
      return !!(document.body && (document.body.classList.contains('google-nav') ||
        document.body.classList.contains('navigating')));
    } catch (e) { return false; }
  }
  function speedKmh() {
    /* GPS cu hon 20 giay thi coi nhu chua biet toc do. */
    if (state.speedKmh === null || now() - state.speedAt > 20000) return null;
    return state.speedKmh;
  }
  function lowBattery() {
    return state.batteryLevel !== null && state.batteryLevel <= 0.2 && !state.batteryCharging;
  }
  function noteInference(ms) {
    if (!(ms > 0)) return;
    state.lastInferenceMs = ms;
    state.inferenceEmaMs = state.inferenceEmaMs === null ? ms : (state.inferenceEmaMs * 0.7 + ms * 0.3);
  }
  function noteTtsBusy(delta) { state.ttsBusy = Math.max(0, state.ttsBusy + delta); }
  function noteNavVoice(category) {
    state.navVoiceAt = now();
    state.navVoiceCategory = category || 'nav';
  }

  /* Dang ky viec nang dang chay (uu tien cao = quan trong hon).
     Canh bao an toan/dan duong luon tren camera va doc tin. */
  function acquire(name, priority) {
    state.jobs[name] = { priority: priority || 1, since: now() };
  }
  function release(name) { delete state.jobs[name]; }
  function heavyJobAbove(priority) {
    for (var k in state.jobs) if (state.jobs[k].priority > priority) return k;
    return null;
  }

  /* Chu ky quet camera mong muon (ms, tinh tu luc bat dau mot luot quet).
     Giu nguyen kich thuoc dau vao va nguong nhan dien: chi doi nhip quet.
     Dung yen/pin yeu/may cham thi quet thua; dang chay nhanh thi quet day. */
  function visionPeriodMs(baseMs) {
    var base = baseMs > 0 ? baseMs : 1200;
    try { if (document.hidden) return 5000; } catch (e) {}
    var period = base;
    var v = speedKmh();
    if (v !== null) {
      if (v < 3) period = base * 3;            /* dung yen: bien khong doi nhanh */
      else if (v < 20) period = base * 1.5;
      else if (v >= 40) period = base * 0.75;  /* chay nhanh: can thay bien som */
    }
    if (lowBattery()) period *= 1.8;
    var ema = state.inferenceEmaMs;
    if (ema !== null) {
      if (ema > 2500) period *= 2.2;           /* may dang nong/cham ro */
      else if (ema > 1800) period *= 1.6;
      else if (ema > 1200) period *= 1.25;
    }
    /* Dang tong hop giong doc tin thi nhuong may cho giong, tru khi dang
       dan duong nhanh (camera va canh bao van la uu tien an toan). */
    if (state.ttsBusy > 0 && !(isNavigating() && v !== null && v >= 30)) period *= 1.5;
    /* Dang dan duong va dang chay: khong de nhip quet cham hon muc co ban
       qua nhieu, ke ca khi pin yeu, de khong bo sot bien. */
    if (isNavigating() && v !== null && v >= 30) period = Math.min(period, base * 1.5);
    return Math.round(clamp(period, 450, 6000));
  }

  /* Mo hinh camera giao thong: binh thuong moi 2 luot quet 1 lan nhu truoc.
     Dung yen/pin yeu/may cham thi thua hon de nhuong mo hinh bien. */
  function cameraModelEvery() {
    var v = speedKmh();
    if (lowBattery()) return 4;
    if (state.inferenceEmaMs !== null && state.inferenceEmaMs > 1800) return 4;
    if (v !== null && v < 3) return 4;
    return 2;
  }

  /* Trang thai gon cua bien dang theo doi: thay cho viec giu khung hinh hay
     hoi lai dich vu ngoai khi bien vua thay xong. Het han thi xoa, khong
     bao gio dung bien cu de canh bao. */
  function trackSign(dets) {
    var t = now();
    if (dets && dets.length) {
      var d = dets[0];
      if (state.trackedSign && state.trackedSign.sign === d.sign && t - state.trackedSign.lastAt <= SIGN_TRACK_TTL_MS) {
        state.trackedSign.hits++;
        state.trackedSign.conf = Math.max(state.trackedSign.conf, d.conf || 0);
        state.trackedSign.lastAt = t;
        state.trackedSign.x = d.x;
      } else {
        state.trackedSign = { sign: d.sign, conf: d.conf || 0, hits: 1, firstAt: t, lastAt: t, x: d.x };
      }
    } else if (state.trackedSign && t - state.trackedSign.lastAt > SIGN_TRACK_TTL_MS) {
      state.trackedSign = null;
    }
    return state.trackedSign;
  }
  function trackedSignFresh(maxAgeMs) {
    var s = state.trackedSign;
    if (!s) return null;
    if (now() - s.lastAt > (maxAgeMs == null ? SIGN_TRACK_TTL_MS : maxAgeMs)) { state.trackedSign = null; return null; }
    return s;
  }
  function noteCameraSeen() { state.trackedCameraAt = now(); }
  function cameraSeenFresh(maxAgeMs) {
    return state.trackedCameraAt > 0 && now() - state.trackedCameraAt <= (maxAgeMs == null ? SIGN_TRACK_TTL_MS : maxAgeMs);
  }

  /* Dem am thanh cho cau doc lap lai (canh bao, cau dan duong quen thuoc).
     Chi giu Promise ket qua, gioi han 12 cau, loi thi xoa khoi dem. */
  function ttsCacheKey(text, speed) { return (speed || 1) + '|' + String(text || ''); }
  function ttsCacheGet(text, speed) {
    var k = ttsCacheKey(text, speed);
    if (!ttsCache.has(k)) return null;
    var p = ttsCache.get(k);
    ttsCache.delete(k); ttsCache.set(k, p); /* dua len dau hang LRU */
    return p;
  }
  function ttsCachePut(text, speed, promise) {
    var k = ttsCacheKey(text, speed);
    ttsCache.set(k, promise);
    if (promise && promise.catch) promise.catch(function () {
      if (ttsCache.get(k) === promise) ttsCache.delete(k);
    });
    while (ttsCache.size > TTS_CACHE_MAX) {
      ttsCache.delete(ttsCache.keys().next().value);
    }
    return promise;
  }

  window.DKResource = {
    noteGps: noteGps,
    noteInference: noteInference,
    noteTtsBusy: noteTtsBusy,
    noteNavVoice: noteNavVoice,
    acquire: acquire,
    release: release,
    heavyJobAbove: heavyJobAbove,
    visionPeriodMs: visionPeriodMs,
    cameraModelEvery: cameraModelEvery,
    trackSign: trackSign,
    trackedSignFresh: trackedSignFresh,
    noteCameraSeen: noteCameraSeen,
    cameraSeenFresh: cameraSeenFresh,
    ttsCacheGet: ttsCacheGet,
    ttsCachePut: ttsCachePut,
    snapshot: function () {
      return {
        speedKmh: speedKmh(), navigating: isNavigating(),
        batteryLevel: state.batteryLevel, batteryCharging: state.batteryCharging,
        inferenceEmaMs: state.inferenceEmaMs, ttsBusy: state.ttsBusy,
        trackedSign: trackedSignFresh(), jobs: Object.keys(state.jobs)
      };
    }
  };
})();
