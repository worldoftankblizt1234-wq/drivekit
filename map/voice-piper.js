/* voice-piper.js - Giong doc tin Sherpa-onnx + Piper VAIS-1000 trong may.
   Tai mot lan o man hinh load (tu tai, load xong moi vao), luu Cache Storage,
   lan sau kiem tra cache roi vao nhanh. Tai loi thi bao ra ngoai de hien
   nut Thu lai / Vao ban do, phan da tai duoc giu de tai tiep.
   Giong: Piper vi_VN-vais1000-medium int8, du lieu VAIS-1000 (CC BY 4.0).
   May doc: sherpa-onnx (Apache-2.0). */
(function () {
  'use strict';
  var CACHE_NAME = 'dk-voice-v1';
  var JSDELIVR = 'https://cdn.jsdelivr.net/npm/@siteed/sherpa-onnx.rn@2.0.2/wasm/';
  var HF = 'https://huggingface.co/vanch007/VTranslator-Piper-TTS-Int8/resolve/main/vits-piper-vi_VN-vais1000-medium-int8/';
  /* stage 'audio' = dang tai am thanh, stage 'ai' = dang tai AI */
  var ASSETS = [
    { id: 'lexicon', stage: 'audio', url: 'https://drive-kit.pages.dev/map/voice-lexicon-vi.txt', size: 395000, exact: false },
    { id: 'tokens', stage: 'audio', url: HF + 'tokens.txt', size: 921, exact: true },
    { id: 'glue-combined', stage: 'audio', url: JSDELIVR + 'sherpa-onnx-wasm-combined.js', size: 95875, exact: true },
    { id: 'glue-core', stage: 'audio', url: JSDELIVR + 'sherpa-onnx-core.js', size: 38894, exact: true },
    { id: 'glue-tts', stage: 'audio', url: JSDELIVR + 'sherpa-onnx-tts.js', size: 36997, exact: true },
    { id: 'wasm', stage: 'ai', url: JSDELIVR + 'sherpa-onnx-wasm-combined.wasm', size: 15296616, exact: true },
    { id: 'model', stage: 'ai', url: HF + 'vi_VN-vais1000-medium.onnx', size: 18579717, exact: true }
  ];
  var TOTAL = ASSETS.reduce(function (s, a) { return s + a.size; }, 0);

  var state = 'idle'; /* idle | downloading | downloaded | ready | failed | unsupported */
  var buffers = {};
  var worker = null;
  var workerReady = null;
  var speakSeq = 0;
  var speakWaiters = {};
  var ensurePromise = null;
  var buffersLoaded = false; /* bo dem tren trang chinh; worker san sang thi bo */
  var idleTimer = null;
  var speakQueue = [];
  var speakRunning = false;
  var progressCb = null;
  var downloadedBytes = 0;

  function emitProgress(stage) {
    if (progressCb) {
      try { progressCb(Math.min(1, downloadedBytes / TOTAL), stage); } catch (e) {}
    }
  }

  /* ---- IndexedDB giu phan tai dở de tai tiep ---- */
  function idbOpen() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('no-idb')); return; }
      var req = indexedDB.open('dk-voice-partials', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('parts'); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function idbGet(id) {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction('parts', 'readonly').objectStore('parts').get(id);
        tx.onsuccess = function () { resolve(tx.result || null); };
        tx.onerror = function () { resolve(null); };
      });
    }).catch(function () { return null; });
  }
  function idbPut(id, blob) {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction('parts', 'readwrite').objectStore('parts').put(blob, id);
        tx.onsuccess = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    }).catch(function () {});
  }
  function idbDel(id) {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction('parts', 'readwrite').objectStore('parts').delete(id);
        tx.onsuccess = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    }).catch(function () {});
  }

  function cacheKey(asset) { return 'https://dk-voice.local/' + asset.id; }

  function downloadAsset(asset, cache) {
    return cache.match(cacheKey(asset)).then(function (hit) {
      if (hit) {
        return hit.arrayBuffer().then(function (buf) {
          if (!asset.exact || buf.byteLength === asset.size) {
            buffers[asset.id] = buf;
            downloadedBytes += asset.size;
            emitProgress(asset.stage);
            return;
          }
          return fetchAsset(asset, cache);
        });
      }
      return fetchAsset(asset, cache);
    });
  }

  function fetchAsset(asset, cache) {
    return idbGet(asset.id).then(function (partial) {
      var have = partial && partial.size ? partial.size : 0;
      if (have >= asset.size) { have = 0; partial = null; }
      var headers = {};
      if (have > 0) headers.Range = 'bytes=' + have + '-';
      var stallTimer = null;
      var ctrl = ('AbortController' in window) ? new AbortController() : null;
      function armStall() {
        if (stallTimer) clearTimeout(stallTimer);
        stallTimer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 30000);
      }
      armStall();
      return fetch(asset.url, { headers: headers, signal: ctrl ? ctrl.signal : undefined, cache: 'no-store' })
        .then(function (res) {
          if (!res.ok && res.status !== 206) throw new Error('http-' + res.status);
          var resumed = have > 0 && res.status === 206;
          if (!resumed) { have = 0; partial = null; }
          downloadedBytes += have;
          emitProgress(asset.stage);
          if (!res.body || !res.body.getReader) {
            return res.arrayBuffer().then(function (buf) {
              if (stallTimer) clearTimeout(stallTimer);
              return finishAsset(asset, cache, [partial, new Blob([buf])].filter(Boolean));
            });
          }
          var reader = res.body.getReader();
          var chunks = partial ? [partial] : [];
          var received = have;
          var sinceSave = 0;
          function pump() {
            return reader.read().then(function (r) {
              if (r.done) {
                if (stallTimer) clearTimeout(stallTimer);
                return finishAsset(asset, cache, chunks);
              }
              armStall();
              chunks.push(new Blob([r.value]));
              received += r.value.byteLength;
              sinceSave += r.value.byteLength;
              downloadedBytes += r.value.byteLength;
              emitProgress(asset.stage);
              if (sinceSave >= 2 * 1024 * 1024) {
                sinceSave = 0;
                idbPut(asset.id, new Blob(chunks));
              }
              return pump();
            });
          }
          return pump().catch(function (e) {
            if (stallTimer) clearTimeout(stallTimer);
            /* Giu phan da tai de lan sau tai tiep */
            return idbPut(asset.id, new Blob(chunks)).then(function () { throw e; });
          });
        })
        .catch(function (e) {
          if (stallTimer) clearTimeout(stallTimer);
          throw e;
        });
    });
  }

  function finishAsset(asset, cache, chunks) {
    var blob = new Blob(chunks);
    if (asset.exact && blob.size !== asset.size) {
      return idbDel(asset.id).then(function () { throw new Error('size-mismatch-' + asset.id); });
    }
    if (!asset.exact && blob.size < 100000) throw new Error('too-small-' + asset.id);
    return blob.arrayBuffer().then(function (buf) {
      buffers[asset.id] = buf;
      return cache.put(cacheKey(asset), new Response(buf.slice(0), {
        headers: { 'Content-Type': 'application/octet-stream' }
      })).then(function () { return idbDel(asset.id); });
    });
  }

  function startWorker() {
    if (workerReady) return workerReady;
    try { if (window.DKResource) { window.DKResource.registerVoiceReleaser('navVoice', release); window.DKResource.claimResident('navVoice', 70); } } catch (e) {}
    workerReady = new Promise(function (resolve, reject) {
      try {
        var workerUrl = new URL('/map/voice-worker.js', window.location.href).href;
        worker = new Worker(workerUrl);
      } catch (e) { reject(e); return; }
      var timer = setTimeout(function () { reject(new Error('voice-worker-timeout')); }, 120000);
      worker.onmessage = function (ev) {
        var msg = ev.data || {};
        if (msg.type === 'ready') {
          clearTimeout(timer);
          state = 'ready';
          /* Worker da co ban sao rieng: bo bo dem tren trang chinh cho nhe RAM.
             Can khoi dong lai thi nap lai tu Cache Storage, khong tai mang. */
          buffers = {};
          buffersLoaded = false;
          resolve(msg.sampleRate);
        } else if (msg.type === 'init-error') {
          clearTimeout(timer);
          state = 'unsupported';
          reject(new Error(msg.error || 'init-error'));
        } else if (msg.type === 'audio' || msg.type === 'speak-error') {
          var w = speakWaiters[msg.id];
          if (w) {
            delete speakWaiters[msg.id];
            if (msg.type === 'audio') w.resolve(msg);
            else w.reject(new Error(msg.error || 'speak-error'));
          }
        }
      };
      worker.onerror = function (e) {
        clearTimeout(timer);
        state = 'unsupported';
        try { worker.terminate(); } catch (e2) {}
        worker = null;
        reject(new Error('voice-worker-error'));
      };
      var dec = new TextDecoder();
      worker.postMessage({
        type: 'init',
        wasm: buffers.wasm,
        model: buffers.model,
        tokens: buffers.tokens,
        lexicon: buffers.lexicon,
        glueCombined: dec.decode(buffers['glue-combined']),
        glueCore: dec.decode(buffers['glue-core']),
        glueTts: dec.decode(buffers['glue-tts'])
      });
    });
    workerReady.catch(function () { workerReady = null; });
    return workerReady;
  }

  /* Tai (hoac kiem tra cache) toan bo bo giong o man hinh load nhu da chot.
     Chi tai va kiem tra cache o day: worker chi khoi tao khi that su can doc,
     khong giu mo hinh giong chay nen suot phien. */
  function ensure(onProgress) {
    if (onProgress) progressCb = onProgress;
    if (state === 'ready') {
      emitProgress('ai');
      return Promise.resolve(true);
    }
    if (state === 'downloaded' && buffersLoaded) {
      emitProgress('ai');
      return Promise.resolve(true);
    }
    if (ensurePromise) return ensurePromise;
    if (!window.caches || !window.Worker || !window.WebAssembly) {
      state = 'unsupported';
      return Promise.reject(new Error('unsupported'));
    }
    var reloading = state === 'downloaded'; /* nap lai tu cache sau khi giai phong */
    if (!reloading) state = 'downloading';
    downloadedBytes = 0;
    ensurePromise = caches.open(CACHE_NAME).then(function (cache) {
      var chain = Promise.resolve();
      ASSETS.forEach(function (asset) {
        chain = chain.then(function () { return downloadAsset(asset, cache); });
      });
      return chain;
    }).then(function () {
      state = 'downloaded';
      buffersLoaded = true;
      ensurePromise = null;
      emitProgress('ai');
      return true;
    }).catch(function (e) {
      if (!reloading) state = 'failed';
      ensurePromise = null;
      throw e;
    });
    return ensurePromise;
  }

  /* Doc so thanh chu tieng Viet de lexicon doc duoc */
  var DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  function readUnder1000(n, full) {
    var tram = Math.floor(n / 100), chuc = Math.floor((n % 100) / 10), don = n % 10;
    var out = [];
    if (tram > 0 || full) out.push(DIGITS[tram], 'trăm');
    if (chuc === 0) {
      if (don > 0 && (tram > 0 || full)) out.push('lẻ', DIGITS[don]);
      else if (don > 0) out.push(DIGITS[don]);
    } else if (chuc === 1) {
      out.push('mười');
      if (don === 5) out.push('lăm');
      else if (don > 0) out.push(DIGITS[don]);
    } else {
      out.push(DIGITS[chuc], 'mươi');
      if (don === 1) out.push('mốt');
      else if (don === 5) out.push('lăm');
      else if (don > 0) out.push(DIGITS[don]);
    }
    return out.join(' ');
  }
  function readNumber(n) {
    if (n === 0) return 'không';
    var units = ['', 'nghìn', 'triệu', 'tỷ'];
    var parts = [];
    var i = 0;
    while (n > 0 && i < units.length) {
      var chunk = n % 1000;
      if (chunk > 0) parts.unshift(readUnder1000(chunk, i > 0 && n >= 1000) + (units[i] ? ' ' + units[i] : ''));
      n = Math.floor(n / 1000);
      i++;
    }
    return parts.join(' ');
  }
  function normalizeText(text) {
    return String(text || '')
      .replace(/TP\.?\s*Hồ Chí Minh/g, 'thành phố Hồ Chí Minh')
      .replace(/\bQL\s*(\d+)([A-Z])\b/g, function (_, n, c) { return 'quốc lộ ' + readNumber(parseInt(n, 10)) + ' ' + c; })
      .replace(/\bQL\s*(\d+)\b/g, function (_, n) { return 'quốc lộ ' + readNumber(parseInt(n, 10)); })
      .replace(/ĐT\s*(\d+)/g, function (_, n) { return 'đường tỉnh ' + readNumber(parseInt(n, 10)); })
      .replace(/(\d{1,2}):(\d{2})/g, function (_, h, m) { return readNumber(parseInt(h, 10)) + ' giờ ' + readNumber(parseInt(m, 10)) + ' phút'; })
      .replace(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g, function (_, d, m, y) { return 'ngày ' + readNumber(parseInt(d, 10)) + ' tháng ' + readNumber(parseInt(m, 10)) + ' năm ' + readNumber(parseInt(y, 10)); })
      .replace(/(\d{1,2})\/(\d{1,2})/g, function (_, d, m) { return 'ngày ' + readNumber(parseInt(d, 10)) + ' tháng ' + readNumber(parseInt(m, 10)); })
      .replace(/km\/h/gi, 'ki lô mét trên giờ')
      .replace(/(\d+(?:[.,]\d+)?)\s*km\b/gi, '$1 ki lô mét')
      .replace(/(\d+(?:[.,]\d+)?)\s*m\b/g, '$1 mét')
      .replace(/(\d[\d.]*)\s*(?:đ|₫|vnđ|VND)(?![A-Za-zÀ-ỹ])/g, function (_, n) { return readNumber(parseInt(n.replace(/\./g, ''), 10)) + ' đồng'; })
      .replace(/(\d+),(\d+)\s*%/g, function (_, a, b) { return readNumber(parseInt(a, 10)) + ' phẩy ' + b.split('').map(function (d) { return DIGITS[+d]; }).join(' ') + ' phần trăm'; })
      .replace(/(\d+)\s*%/g, function (_, a) { return readNumber(parseInt(a, 10)) + ' phần trăm'; })
      .replace(/(\d{1,3}(?:\.\d{3})+)(?!\d)/g, function (m) { return m.replace(/\./g, ''); })
      .replace(/(\d+),(\d+)/g, function (_, a, b) { return readNumber(parseInt(a, 10)) + ' phẩy ' + b.split('').map(function (d) { return DIGITS[+d]; }).join(' '); })
      .replace(/(\d)([A-Z])\b/g, '$1 $2')
      .replace(/camera/gi, 'ca mê ra')
      .replace(/\bGPS\b/g, 'gê pê ét')
      .replace(/\d+/g, function (m) { return m.length > 12 ? m.split('').map(function (d) { return DIGITS[+d]; }).join(' ') : readNumber(parseInt(m, 10)); })
      .replace(/\b[Nn]gày ngày\b/g, 'Ngày')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* Giai phong worker giong khi ranh lau: tra RAM/CPU cho camera va ban do.
     Bo giong van nam trong Cache Storage, lan doc sau nap lai tu cache. */
  function release() {
    if (speakRunning || speakQueue.length) return false;
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    if (worker) { try { worker.terminate(); } catch (e) {} worker = null; }
    workerReady = null;
    buffers = {};
    buffersLoaded = false;
    if (state === 'ready') state = 'downloaded';
    try { if (window.DKResource) { window.DKResource.release('tts'); window.DKResource.releaseResident('navVoice'); } } catch (e) {}
    return true;
  }
  function scheduleIdleRelease() {
    if (idleTimer) clearTimeout(idleTimer);
    var idleMs = 90000;
    try { if (window.DKResource) idleMs = window.DKResource.voiceIdleMs(); } catch (e) {}
    idleTimer = setTimeout(function () { idleTimer = null; release(); }, idleMs);
  }
  /* Xep hang tong hop: mot cau mot luc, cau uu tien cao (canh bao/dan duong)
     len truoc cau doc tin dang cho, khong cat cau dang tong hop. */
  function pumpSpeak() {
    if (speakRunning || !speakQueue.length) return;
    speakRunning = true;
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    var job = speakQueue.shift();
    try { if (window.DKResource) window.DKResource.acquire('tts', 3); } catch (e) {}
    ensure().then(function () { return startWorker(); }).then(function () {
      var id = ++speakSeq;
      speakWaiters[id] = {
        resolve: function (v) { job.resolve(v); },
        reject: function (e) { job.reject(e); }
      };
      worker.postMessage({ type: 'speak', id: id, text: normalizeText(job.text), speed: job.speed || 1 });
    }).catch(function (e) {
      job.reject(e); /* wrapper tu giam dem ban, day hang va hen giai phong */
    });
  }
  function speak(text, speed, priority) {
    return new Promise(function (resolve, reject) {
      var job = {
        text: text, speed: speed, priority: priority || 0,
        resolve: function (v) {
          speakRunning = false;
          try { if (window.DKResource) window.DKResource.noteTtsBusy(-1); } catch (e) {}
          resolve(v);
          pumpSpeak();
          if (!speakQueue.length && !speakRunning) scheduleIdleRelease();
        },
        reject: function (e) {
          speakRunning = false;
          try { if (window.DKResource) window.DKResource.noteTtsBusy(-1); } catch (e2) {}
          reject(e);
          pumpSpeak();
          if (!speakQueue.length && !speakRunning) scheduleIdleRelease();
        }
      };
      try { if (window.DKResource) window.DKResource.noteTtsBusy(1); } catch (e) {}
      /* Chen theo uu tien, giu nguyen thu tu trong cung muc uu tien. */
      var at = speakQueue.length;
      for (var i = 0; i < speakQueue.length; i++) {
        if (speakQueue[i].priority < job.priority) { at = i; break; }
      }
      speakQueue.splice(at, 0, job);
      pumpSpeak();
    });
  }

  /* Kiem tra bo giong da du trong Cache Storage chua, khong dung mang.
     Dung khi mat mang: du thi doc bang Piper, thieu thi vao ban do ngay
     bang giong may, khong khoa man hinh tai. */
  function cachedReady() {
    if (!window.caches) return Promise.resolve(false);
    return caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(ASSETS.map(function (asset) {
        return cache.match(cacheKey(asset)).then(function (hit) {
          if (!hit) return false;
          return hit.arrayBuffer().then(function (buf) {
            return asset.exact ? buf.byteLength === asset.size : buf.byteLength >= 100000;
          });
        });
      })).then(function (oks) { return oks.every(Boolean); });
    }).catch(function () { return false; });
  }

  window.DKVoicePiper = {
    ensure: ensure,
    cachedReady: cachedReady,
    speak: speak,
    release: release,
    normalizeText: normalizeText,
    get state() { return state; },
    get ready() { return state === 'ready'; },
    get downloaded() { return state === 'downloaded' || state === 'ready'; },
    totalBytes: TOTAL
  };
})();
