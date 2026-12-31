/* resource-router.js - Bo dieu phoi RAM/CPU cho may pho thong cua tai xe.
   Nguyen tac: ban do/GPS va canh bao an toan luon truoc; chi mot giong
   trong RAM; viec nang xep hang theo uu tien; muc may va ap luc co do tre
   chuyen muc (hysteresis) de CPU/RAM binh on nhieu gio, khong nhay qua lai.
   Khong chua mo hinh nao, khong doi dau vao 640 hay nguong nhan dien. */
(function () {
  'use strict';
  if (window.DKResource) return;

  var PRIORITY = { safety: 5, navVoice: 4, vision: 3, textVoice: 2, download: 1 };
  var BUDGETS = {
    weak: {
      ramMB: { mapCache: 45, vision: 95, navVoice: 70, textVoice: 70, audio: 6, totalHeavy: 190 },
      cpu: { maxHeavy: 1, ortThreads: 1, visionFactor: 1.7, cameraEvery: 4, ttsChunkChars: 140, prefetchSentences: 0, voiceIdleMs: 45000 },
      cache: { tts: 4, signImages: 32, tiles: 700 }
    },
    medium: {
      ramMB: { mapCache: 70, vision: 120, navVoice: 80, textVoice: 80, audio: 10, totalHeavy: 240 },
      cpu: { maxHeavy: 2, ortThreads: 1, visionFactor: 1.6, cameraEvery: 2, ttsChunkChars: 220, prefetchSentences: 1, voiceIdleMs: 90000 },
      cache: { tts: 8, signImages: 56, tiles: 1200 }
    },
    strong: {
      ramMB: { mapCache: 100, vision: 140, navVoice: 90, textVoice: 90, audio: 14, totalHeavy: 300 },
      cpu: { maxHeavy: 2, ortThreads: 4, visionFactor: 0.8, cameraEvery: 2, ttsChunkChars: 260, prefetchSentences: 1, voiceIdleMs: 120000 },
      cache: { tts: 12, signImages: 80, tiles: 1800 }
    }
  };

  var state = {
    speedKmh: null, speedAt: 0, navigating: false,
    batteryLevel: null, batteryCharging: null,
    inferenceEmaMs: null, lastInferenceMs: 0, frameEmaMs: null,
    heapRatio: null, pressure: 0, pressureSince: Date.now(), pressureVotes: 0,
    lastInferenceAt: 0, lastPressureEvalAt: 0, visionPauseSince: 0,
    ttsBusy: 0, navVoiceAt: 0, navVoiceCategory: '',
    trackedSign: null, trackedCameraAt: 0,
    jobs: {}, residents: {}, voiceReleasers: {}, loads: { chat: false, threeD: false },
    metrics: { scans: 0, ttsJobs: 0, deferred: 0, releases: 0, pressureChanges: 0 }
  };
  var ttsCache = new Map();
  var SIGN_TRACK_TTL_MS = 8000;

  function now() { return Date.now(); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function savedTier() {
    try {
      var v = localStorage.getItem('dk_perf_profile_v1');
      return ['weak', 'medium', 'strong'].indexOf(v) >= 0 ? v : null;
    } catch (e) { return null; }
  }
  function detectedTier() {
    var mem = (navigator && navigator.deviceMemory) || null;
    var cores = (navigator && navigator.hardwareConcurrency) || null;
    /* REDMI A7 Pro: 4GB + 8 nhan nhung chi 2 nhan manh -> muc trung binh
       than trong, ap luc thuc te se ha nhip khi nong/cham. May 3GB tro
       xuong hoac rat it nhan thi muc yeu. Khong doc duoc thi trung binh. */
    if ((mem !== null && mem <= 3) || (cores !== null && cores <= 4)) return 'weak';
    if (mem !== null && mem >= 8 && cores !== null && cores >= 8) return 'strong';
    return 'medium';
  }
  function tier() { return savedTier() || detectedTier(); }
  function budget() { return BUDGETS[tier()]; }

  try {
    if (navigator.getBattery) {
      navigator.getBattery().then(function (b) {
        function sync() {
          state.batteryLevel = b.level; state.batteryCharging = !!b.charging;
          updatePressure();
        }
        sync();
        b.addEventListener('levelchange', sync);
        b.addEventListener('chargingchange', sync);
      }).catch(function () {});
    }
  } catch (e) {}

  function noteGps(speedKmh, navigating) {
    if (typeof speedKmh === 'number' && isFinite(speedKmh)) {
      state.speedKmh = clamp(speedKmh, 0, 252); state.speedAt = now();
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
    if (state.speedKmh === null || now() - state.speedAt > 20000) return null;
    return state.speedKmh;
  }
  function lowBattery() {
    return state.batteryLevel !== null && state.batteryLevel <= 0.2 && !state.batteryCharging;
  }
  function sampleHeap() {
    try {
      var m = performance && performance.memory;
      if (m && m.jsHeapSizeLimit) state.heapRatio = m.usedJSHeapSize / m.jsHeapSizeLimit;
    } catch (e) {}
    return state.heapRatio;
  }
  /* Ap luc 0 binh thuong, 1 nong/cham, 2 rat nong/thieu RAM/pin yeu.
     Tang muc can 3 lan do xau lien tiep, ha muc can 45 giay tot lien tuc
     va dang sac hoac pin con nhieu: tranh nhip quet nhay qua lai. */
  function freshEma() {
    /* WHY 2026-12-28: EMA suy luan cu khong duoc giu ap luc mai mai.
       Khi camera nghi quet thi khong co mau moi, EMA dong bang >2200
       lam visionPaused dung vinh vien tren REDMI 4GB. Mau qua 20 giay
       coi nhu het han, ap luc chi con dua vao heap hien tai. */
    if (state.inferenceEmaMs === null) return null;
    if (state.lastInferenceAt && now() - state.lastInferenceAt > 20000) return null;
    return state.inferenceEmaMs;
  }
  function rawPressure() {
    var ema = freshEma(), heap = sampleHeap(), p = 0;
    if ((ema !== null && ema > 900) || (heap !== null && heap > 0.62) ||
        (state.frameEmaMs !== null && state.frameEmaMs > 70)) p = 1;
    if ((ema !== null && ema > 1500) || (heap !== null && heap > 0.75) ||
        (lowBattery() && ema !== null && ema > 1100)) p = 2;
    /* Chatbot + 3D + camera cung luc la tai kep: nang ap luc som de
       giam nhip quet truoc khi trinh duyet het RAM, ban do/dan duong
       khong bao gio bi chan. */
    if (state.loads.chat && state.loads.threeD) p = Math.max(p, 1);
    if (state.loads.chat && state.loads.threeD && isNavigating() &&
        ((ema !== null && ema > 700) || (heap !== null && heap > 0.60))) p = 2;
    if (lowBattery() && p === 0) p = 1;
    return p;
  }
  function updatePressure() {
    var raw = rawPressure(), t = now();
    if (raw > state.pressure) {
      state.pressureVotes++;
      if (state.pressureVotes >= 2) {
        state.pressure = raw; state.pressureSince = t; state.pressureVotes = 0;
        state.metrics.pressureChanges++; pruneTtsCache();
      }
    } else if (raw < state.pressure) {
      state.pressureVotes = 0;
      var coolEnough = t - state.pressureSince > 20000 &&
        (state.batteryCharging || state.batteryLevel === null || state.batteryLevel > 0.35);
      if (coolEnough) {
        state.pressure = raw; state.pressureSince = t;
        state.metrics.pressureChanges++;
      }
    } else state.pressureVotes = 0;
    return state.pressure;
  }
  function pressure() { return state.pressure; } /* chi cap nhat khi co mau do moi */

  function noteInference(ms) {
    if (!(ms > 0)) return;
    state.lastInferenceMs = ms; state.lastInferenceAt = now(); state.metrics.scans++;
    state.inferenceEmaMs = state.inferenceEmaMs === null ? ms : (state.inferenceEmaMs * 0.7 + ms * 0.3);
    updatePressure();
  }
  function noteFrame(ms) {
    if (!(ms > 0)) return;
    state.frameEmaMs = state.frameEmaMs === null ? ms : (state.frameEmaMs * 0.8 + ms * 0.2);
    updatePressure();
  }
  function noteTtsBusy(delta) {
    state.ttsBusy = Math.max(0, state.ttsBusy + delta);
    if (delta > 0) state.metrics.ttsJobs++;
  }
  function noteNavVoice(category) {
    state.navVoiceAt = now(); state.navVoiceCategory = category || 'nav';
  }

  /* --- Dieu phoi CPU: so viec nang dong thoi theo muc may --- */
  function acquire(name, priority) {
    state.jobs[name] = { priority: priority || 1, since: now() };
    return true;
  }
  function release(name) { delete state.jobs[name]; }
  function heavyJobAbove(priority) {
    for (var k in state.jobs) if (state.jobs[k].priority > priority) return k;
    return null;
  }
  function activeHeavyCount() { return Object.keys(state.jobs).length; }
  function canRun(name, priority) {
    var p = priority || 1;
    if (p >= PRIORITY.navVoice) return true; /* an toan + dan duong khong cho */
    if (p <= PRIORITY.download && shouldDeferHeavyWork()) return false;
    if (state.jobs[name]) return true;
    var max = budget().cpu.maxHeavy;
    if (pressure() >= 2) max = Math.min(max, 1);
    if (activeHeavyCount() < max) return true;
    /* Viec uu tien cao hon duoc chen truoc viec thap dang giu cho. */
    return !!heavyJobAbove(p) === false && p >= PRIORITY.vision;
  }
  function shouldDeferHeavyWork() {
    var v = speedKmh();
    var defer = pressure() >= 2 || lowBattery() ||
      (isNavigating() && v !== null && v >= 30 && pressure() >= 1);
    if (defer) state.metrics.deferred++;
    return defer;
  }

  /* --- Dieu phoi RAM: dang ky phan dang nam trong RAM --- */
  function residentMB() {
    var s = 0;
    for (var k in state.residents) s += state.residents[k].mb || 0;
    return s;
  }
  function registerVoiceReleaser(kind, fn) { state.voiceReleasers[kind] = fn; }
  function claimResident(kind, mb) {
    var b = budget().ramMB;
    /* Chi mot giong trong RAM: nap giong van ban thi nha giong dan duong
       va nguoc lai. Giong dan duong nap lai nhanh tu bo dem khi can. */
    if (kind === 'navVoice' || kind === 'textVoice') {
      var other = kind === 'navVoice' ? 'textVoice' : 'navVoice';
      if (state.residents[other]) {
        try { if (state.voiceReleasers[other]) state.voiceReleasers[other](); } catch (e) {}
        delete state.residents[other]; state.metrics.releases++;
      }
    }
    var cap = b[kind] || b.totalHeavy;
    var use = clamp(mb || cap, 0, cap);
    state.residents[kind] = { mb: use, since: now() };
    return residentMB() <= b.totalHeavy || kind === 'vision';
  }
  function releaseResident(kind) {
    if (state.residents[kind]) { delete state.residents[kind]; state.metrics.releases++; }
  }
  /* Moc cho giong doc van ban sau nay: chi goi khi nguoi dung bam Play,
     khong tai/nap truoc. loadFn tu tai va nap model cua no. */
  function requestTextVoice(loadFn) {
    if (!canRun('textVoice', PRIORITY.textVoice) && pressure() >= 2) {
      return Promise.reject(new Error('resource-busy'));
    }
    claimResident('textVoice', budget().ramMB.textVoice);
    acquire('textVoice', PRIORITY.textVoice);
    return Promise.resolve().then(loadFn).catch(function (e) {
      releaseResident('textVoice'); release('textVoice'); throw e;
    });
  }
  function releaseTextVoice() { releaseResident('textVoice'); release('textVoice'); }

  function cacheCap(name, fallback) {
    var caps = budget().cache;
    var cap = caps[name] || fallback || 12;
    if (pressure() >= 2) cap = Math.max(2, Math.floor(cap / 2));
    else if (pressure() === 1) cap = Math.max(3, Math.floor(cap * 0.75));
    return cap;
  }
  function ortThreads() {
    var n = budget().cpu.ortThreads;
    if (pressure() >= 1) n = 1;
    return clamp(n, 1, Math.min(4, navigator.hardwareConcurrency || 2));
  }
  function ttsChunkChars() {
    var n = budget().cpu.ttsChunkChars;
    if (pressure() >= 2) n = Math.min(n, 140);
    return n;
  }
  function prefetchAllowed() {
    if (!budget().cpu.prefetchSentences) return false;
    if (pressure() >= 1 || lowBattery()) return false;
    if (state.jobs.vision && tier() === 'weak') return false;
    return true;
  }
  function voiceIdleMs() { return budget().cpu.voiceIdleMs; }

  function visionPeriodMs(baseMs, opts) {
    var base = baseMs > 0 ? baseMs : 1200;
    try { if (document.hidden) return 5000; } catch (e) {}
    var period = base * budget().cpu.visionFactor;
    var v = speedKmh();
    if (v !== null) {
      if (v < 3) period *= 1.6;
      else if (v < 20) period *= 1.5;
      else if (v >= 40) period *= 0.75;
    }
    if (lowBattery()) period *= 1.8;
    var p = pressure();
    /* Cang RAM ma may chu quet thay (ramOffload): khong giam nhip quet. */
    if (!(opts && opts.ramOffload)) {
      if (p === 1) period *= 1.45;
      else if (p >= 2) period *= 2.1;
    }
    /* Dang tong hop giong: may yeu nhuong CPU cho tieng khong ngat,
       tru khi dang dan duong nhanh thi camera van la uu tien an toan. */
    if (state.ttsBusy > 0 && !(isNavigating() && v !== null && v >= 30)) {
      period *= tier() === 'weak' ? 2.2 : 1.5;
    }
    var combined = (state.loads.chat ? 1 : 0) + (state.loads.threeD ? 1 : 0);
    if (combined === 1) period *= 1.6;
    else if (combined === 2) period *= 2.4;
    /* Dan duong la uu tien cao nhat: camera quet thua han khi dang di,
       khong rut ngan chu ky chi vi xe chay nhanh. May 4GB da sap trinh
       hien thi o nhip cu nen san chu ky tinh bang giay. */
    var floor = tier() === 'strong' ? 900 : (isNavigating() ? 1600 : 1400);
    if (combined === 2 && tier() !== 'strong') floor = Math.max(floor, 3000);
    return Math.round(clamp(Math.max(period, floor), 700, 10000));
  }
  function cameraModelEvery() {
    var v = speedKmh();
    var every = budget().cpu.cameraEvery;
    if (pressure() >= 1 || lowBattery()) every = Math.max(every, 4);
    if (v !== null && v < 3) every = Math.max(every, 4);
    if (state.ttsBusy > 0 && tier() === 'weak') every = Math.max(every, 6);
    return every;
  }

  function trackSign(dets) {
    var t = now();
    if (dets && dets.length) {
      var d = dets[0];
      if (state.trackedSign && state.trackedSign.sign === d.sign && t - state.trackedSign.lastAt <= SIGN_TRACK_TTL_MS) {
        state.trackedSign.hits++;
        state.trackedSign.conf = Math.max(state.trackedSign.conf, d.conf || 0);
        state.trackedSign.lastAt = t; state.trackedSign.x = d.x;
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

  function pruneTtsCache() {
    var max = cacheCap('tts', 12);
    while (ttsCache.size > max) ttsCache.delete(ttsCache.keys().next().value);
  }
  function ttsCacheKey(text, speed) { return (speed || 1) + '|' + String(text || ''); }
  function ttsCacheGet(text, speed) {
    var k = ttsCacheKey(text, speed);
    if (!ttsCache.has(k)) return null;
    var p = ttsCache.get(k);
    ttsCache.delete(k); ttsCache.set(k, p);
    return p;
  }
  function ttsCachePut(text, speed, promise) {
    var k = ttsCacheKey(text, speed);
    ttsCache.set(k, promise);
    if (promise && promise.catch) promise.catch(function () {
      if (ttsCache.get(k) === promise) ttsCache.delete(k);
    });
    pruneTtsCache();
    return promise;
  }

  /* Tam dung suy luan camera khi RAM/nhiet cang thang; ban do va dan
     duong khong bao gio bi dung. Tu chay lai khi ap luc ha. */
  function visionPaused() {
    if (tier() === 'strong') return false;
    /* Do lai ap luc khi dang nghi (toi da 2 giay/lan) de heap ha xuong
       thi tu quet lai; truoc day ham nay chi doc trang thai cu nen
       khong bao gio ha muc duoc khi khong con luot suy luan nao. */
    var t = now();
    if (t - state.lastPressureEvalAt >= 2000) {
      state.lastPressureEvalAt = t;
      updatePressure();
    }
    var heap = sampleHeap();
    var ema = freshEma();
    var paused = pressure() >= 2 && ((heap !== null && heap > 0.78) ||
      (ema !== null && ema > 2200));
    if (!paused) { state.visionPauseSince = 0; return false; }
    if (!state.visionPauseSince) state.visionPauseSince = t;
    /* Nghi co han 25 giay roi cho quet thu mot luot (may chu truoc,
       rat nhe RAM) de kiem chung may da on chua; con cang thi
       noteInference se nang ap luc lai va nghi tiep. Heap qua cao
       (>=0.88) thi van giu nghi de tranh sap trinh hien thi. */
    if (t - state.visionPauseSince >= 25000 && !(heap !== null && heap >= 0.88)) {
      state.visionPauseSince = 0;
      state.pressure = 1; state.pressureSince = t; state.pressureVotes = 0;
      state.inferenceEmaMs = null;
      return false;
    }
    return true;
  }
  /* Nguoi dung bam Bat camera la lenh thu quet ngay: xoa ap luc cu
     de it nhat luot quet dau tien duoc chay, khong bi trang thai
     cua phien truoc chan ngay tu dau. */
  function visionManualReset() {
    state.pressure = 0; state.pressureSince = now(); state.pressureVotes = 0;
    state.inferenceEmaMs = null; state.visionPauseSince = 0;
    state.lastPressureEvalAt = 0;
  }
  function setLoad(name, on) {
    if (name !== 'chat' && name !== 'threeD') return;
    var v = !!on;
    if (state.loads[name] === v) return;
    state.loads[name] = v;
    updatePressure();
  }
  function combinedLoad() {
    return (state.loads.chat ? 1 : 0) + (state.loads.threeD ? 1 : 0);
  }

  window.DKResource = {
    PRIORITY: PRIORITY,
    setLoad: setLoad, combinedLoad: combinedLoad, visionPaused: visionPaused,
    visionManualReset: visionManualReset,
    tier: tier, budget: budget, pressure: pressure,
    noteGps: noteGps, noteInference: noteInference, noteFrame: noteFrame,
    noteTtsBusy: noteTtsBusy, noteNavVoice: noteNavVoice,
    acquire: acquire, release: release, heavyJobAbove: heavyJobAbove,
    canRun: canRun, shouldDeferHeavyWork: shouldDeferHeavyWork,
    claimResident: claimResident, releaseResident: releaseResident,
    registerVoiceReleaser: registerVoiceReleaser,
    requestTextVoice: requestTextVoice, releaseTextVoice: releaseTextVoice,
    cacheCap: cacheCap, ortThreads: ortThreads,
    ttsChunkChars: ttsChunkChars, prefetchAllowed: prefetchAllowed,
    voiceIdleMs: voiceIdleMs,
    visionPeriodMs: visionPeriodMs, cameraModelEvery: cameraModelEvery,
    trackSign: trackSign, trackedSignFresh: trackedSignFresh,
    noteCameraSeen: noteCameraSeen, cameraSeenFresh: cameraSeenFresh,
    ttsCacheGet: ttsCacheGet, ttsCachePut: ttsCachePut,
    snapshot: function () {
      return {
        tier: tier(), pressure: pressure(), budget: budget(),
        speedKmh: speedKmh(), navigating: isNavigating(),
        batteryLevel: state.batteryLevel, batteryCharging: state.batteryCharging,
        inferenceEmaMs: state.inferenceEmaMs, frameEmaMs: state.frameEmaMs,
        heapRatio: sampleHeap(), ttsBusy: state.ttsBusy,
        residentMB: residentMB(), residents: Object.keys(state.residents),
        trackedSign: trackedSignFresh(), jobs: Object.keys(state.jobs), loads: state.loads,
        metrics: state.metrics
      };
    }
  };
})();
