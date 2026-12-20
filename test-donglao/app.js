"use strict";

/* ---------- 25 giọng ---------- */
var VOICE_GROUPS = [
  { region: "Bắc", gender: "nữ", voices: [
    ["Bích Tịnh", "bich-tinh"], ["Anh Trầm", "anh-tram"], ["Bình Ngọc", "binh-ngoc"],
    ["Bích Dung", "bich-dung"], ["Bảo Cúc", "bao-cuc"]
  ]},
  { region: "Bắc", gender: "nam", voices: [
    ["An Hoàng", "an-hoang"], ["Bách Công", "bach-cong"], ["An Đạt", "an-dat"],
    ["Anh Hiển", "anh-hien"], ["Bảo Xuân", "bao-xuan"]
  ]},
  { region: "Trung", gender: "nữ", voices: [
    ["Hạ Lý", "ha-ly"], ["Mi Mây", "mi-may"]
  ]},
  { region: "Trung", gender: "nam", voices: [
    ["Chí Uy", "chi-uy"], ["Dân Nhuận", "dan-nhuan"], ["Khôi Vĩ", "khoi-vi"]
  ]},
  { region: "Nam", gender: "nữ", voices: [
    ["An Duyên", "an-duyen"], ["An Nhàn", "an-nhan"], ["An Vân", "an-van"],
    ["Bình Khuê", "binh-khue"], ["Cát Hạ", "cat-ha"]
  ]},
  { region: "Nam", gender: "nam", voices: [
    ["Anh Trung", "anh-trung"], ["Bách Dũng", "bach-dung"], ["Bình Hậu", "binh-hau"],
    ["Bình Nhật", "binh-nhat"], ["Bảo Chiến", "bao-chien"]
  ]}
];

var SAMPLES = {
  tinDai:
    "Chào buổi sáng, đây là bản tin giao thông của Đường Việt. " +
    "Sáng nay, nhiều tuyến đường vào trung tâm thành phố đông xe hơn thường lệ, đặc biệt là các đoạn gần trường học và chợ. " +
    "Tài xế nên giữ khoảng cách an toàn, giảm tốc độ khi qua khu dân cư và chú ý người đi bộ sang đường. " +
    "Ở các tỉnh miền Trung, mưa rải rác có thể làm mặt đường trơn, tầm nhìn giảm khi trời còn tối. " +
    "Nếu cảm thấy mệt, hãy dừng xe ở nơi an toàn để nghỉ một lát rồi mới đi tiếp. " +
    "Chúc mọi người có một chuyến đi an toàn và đến nơi đúng giờ.",
  soLieu:
    "Hôm nay là ngày 20/12/2026. Gói PLUS có giá 39.000đ, giảm thêm 2,5% cho người dùng mới. " +
    "Giới hạn tốc độ ở đoạn này là 60 km/h, quãng đường còn lại dài 128 km. " +
    "Xe sẽ đi qua QL1A, rẽ vào ĐT724, vượt đèo Khánh Lê rồi hướng về Cầu Rồng. " +
    "Đoạn đường Hoàng Văn Bổn đang đông xe, phía trước có camera phạt nguội. " +
    "GPS đang hoạt động tốt, AI sẽ nhắc khi có biển báo quan trọng.",
  cauNgan: "Chào bạn, chúc bạn lái xe an toàn.",
  danDuong:
    "Đi thẳng ba trăm mét. " +
    "Đến ngã tư, rẽ phải. " +
    "Đi tiếp một cây số rồi rẽ trái vào đường nhỏ. " +
    "Điểm đến nằm bên phải, cách bạn năm mươi mét."
};


function el(id) { return document.getElementById(id); }
function setStatus(text) { el("statusText").textContent = text; }
function setProgress(percent, text) {
  var p = Math.max(0, Math.min(100, percent || 0));
  el("progressBar").style.width = p + "%";
  el("progressText").textContent = text || "";
}
function fmtMb(bytes) {
  if (!bytes && bytes !== 0) return "—";
  return (bytes / 1048576).toFixed(1).replace(".", ",") + " MB";
}
function fmtRam(mb) {
  if (mb === null || mb === undefined || isNaN(mb)) return "—";
  return Number(mb).toFixed(1).replace(".", ",") + " MB";
}
function fmtMs(ms) {
  if (ms === null || ms === undefined || isNaN(ms)) return "—";
  return Math.round(ms) + " ms (" + (ms / 1000).toFixed(2).replace(".", ",") + " giây)";
}

/* ---------- Đọc số tiếng Việt (số nguyên tới hàng nghìn) ---------- */
function docSoTiengViet(n) {
  n = parseInt(n, 10);
  if (isNaN(n)) return String(n);
  if (n === 0) return "không";
  if (n < 0) return "âm " + docSoTiengViet(-n);
  var donVi = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

  function docHaiSo(so, dayDu) {
    var chuc = Math.floor(so / 10), le = so % 10, out = [];
    if (chuc === 0) {
      if (dayDu && le !== 0) out.push("lẻ");
      if (le !== 0 || !dayDu) out.push(donVi[le]);
    } else if (chuc === 1) {
      out.push("mười");
      if (le === 5) out.push("lăm");
      else if (le !== 0) out.push(donVi[le]);
    } else {
      out.push(donVi[chuc], "mươi");
      if (le === 1) out.push("mốt");
      else if (le === 4) out.push("tư");
      else if (le === 5) out.push("lăm");
      else if (le !== 0) out.push(donVi[le]);
    }
    return out.join(" ");
  }

  function docBaSo(so, dayDu) {
    var tram = Math.floor(so / 100), con = so % 100, out = [];
    if (tram !== 0) out.push(donVi[tram], "trăm");
    else if (dayDu && con !== 0) out.push("không", "trăm");
    if (con !== 0) out.push(docHaiSo(con, tram !== 0 || dayDu));
    return out.join(" ");
  }

  if (n < 100) return docHaiSo(n, false);
  if (n < 1000) return docBaSo(n, false);
  var nghin = Math.floor(n / 1000), conLai = n % 1000;
  var ketQua = docBaSo(nghin, false) + " nghìn";
  if (conLai !== 0) ketQua += " " + docBaSo(conLai, true);
  return ketQua;
}

/* ---------- Mở rộng mã đường trước khi gửi ---------- */
function moRongMaDuong(text) {
  var s = String(text);
  // QL1A -> quốc lộ một A ; QL51 -> quốc lộ năm mươi mốt
  s = s.replace(/\bQL\s*(\d+)\s*([A-Za-z])?\b/g, function (m, so, chu) {
    return "quốc lộ " + docSoTiengViet(so) + (chu ? " " + chu.toUpperCase() : "");
  });
  // ĐT724 -> đường tỉnh bảy trăm hai mươi tư
  s = s.replace(/ĐT\s*(\d+)([A-Za-z])?/g, function (m, so, chu) {
    return "đường tỉnh " + docSoTiengViet(so) + (chu ? " " + chu.toUpperCase() : "");
  });
  // CT01 / CT 1 -> cao tốc một
  s = s.replace(/\bCT\s*(\d+)([A-Za-z])?\b/g, function (m, so, chu) {
    return "cao tốc " + docSoTiengViet(so) + (chu ? " " + chu.toUpperCase() : "");
  });
  // Km12 / Km 12 -> ki lô mét mười hai (phân biệt với "128 km" viết thường)
  s = s.replace(/\bKm\s*(\d+)\b/g, function (m, so) {
    return "ki lô mét " + docSoTiengViet(so);
  });
  return s;
}

/* ---------- Chia câu ---------- */
function catCauDai(cau) {
  if (cau.length <= 220) return [cau];
  var phan = cau.split(/,\s*/), ketQua = [], hienTai = "";
  for (var i = 0; i < phan.length; i++) {
    var doan = phan[i].trim();
    if (!doan) continue;
    // Một đoạn vẫn quá dài thì cắt cứng theo khoảng trắng gần mốc 220.
    while (doan.length > 220) {
      var cat = doan.lastIndexOf(" ", 220);
      if (cat < 80) cat = 220;
      if (hienTai) { ketQua.push(hienTai); hienTai = ""; }
      ketQua.push(doan.slice(0, cat).trim());
      doan = doan.slice(cat).trim();
    }
    if (!hienTai) hienTai = doan;
    else if ((hienTai + ", " + doan).length <= 220) hienTai += ", " + doan;
    else { ketQua.push(hienTai); hienTai = doan; }
  }
  if (hienTai) ketQua.push(hienTai);
  return ketQua;
}

function chiaCau(text) {
  // Giữ dấu chấm trong số như 39.000đ, không coi là hết câu.
  var protectedText = String(text || "").replace(/(\d)\.(\d)/g, "$1\u0001$2");
  var tho = protectedText.split(/(?<=[.!?…])\s+|\n+/);
  var ketQua = [];
  tho.forEach(function (cau) {
    cau = cau.replace(/\u0001/g, ".").trim();
    if (!cau) return;
    catCauDai(cau).forEach(function (doan) {
      doan = doan.trim();
      if (doan) ketQua.push(moRongMaDuong(doan));
    });
  });
  return ketQua;
}

function capNhatXemTruoc() {
  var sentences = chiaCau(el("inputText").value);
  el("previewTitle").textContent = "Sẽ đọc " + sentences.length + " câu";
  var list = el("previewList");
  list.innerHTML = "";
  sentences.forEach(function (cau) {
    var li = document.createElement("li");
    li.textContent = cau;
    list.appendChild(li);
  });
  return sentences;
}


/* ---------- Web/PWA: WASM worker + WebAudio ---------- */
var MODEL_URL = "https://huggingface.co/DongLao/DongLao-TTS-v1-q8_0-gguf/resolve/main/student-q8_0.gguf";
var MODEL_BYTES = 63340864;
var MODEL_SHA256 = "dc22ff332fc3a5dee5b451eb4a55c0fc7b074bd1cea3549dae7c210d86c32497";
var DICT_URL = "https://huggingface.co/duyquangnvx/vieneu-tts-web-models/resolve/c3fe98565640296486283321628a0da3b27b5cc5/sea_g2p.bin";
var DICT_BYTES = 50090973;
var DICT_SHA256 = "707c1d8952c41ac6e1d89d2d246a4cf4de8cf7649d74aecb1493c52a5168a498";
var PACK_CACHE = "donglao-pack-v1";
/* voices.bin: 25 giọng .f32 nối tiếp theo đúng thứ tự VOICE_GROUPS, dim 64 */
var VOICE_FRAMES = {
  "bich-tinh":39,"anh-tram":60,"binh-ngoc":62,"bich-dung":53,"bao-cuc":62,
  "an-hoang":55,"bach-cong":58,"an-dat":61,"anh-hien":45,"bao-xuan":54,
  "ha-ly":57,"mi-may":58,"chi-uy":60,"dan-nhuan":47,"khoi-vi":60,
  "an-duyen":60,"an-nhan":44,"an-van":53,"binh-khue":41,"cat-ha":61,
  "anh-trung":62,"bach-dung":62,"binh-hau":41,"binh-nhat":58,"bao-chien":62
};

var selectedVoiceId = "an-duyen";
var selectedVoiceLabel = "An Duyên — Nam, nữ";
var isPlaying = false;
var worker = null, workerReady = false, sampleRate = 24000;
var audioCtx = null, sources = [], nextStartTime = 0;
var sentenceStart = [], sentenceEnd = [], playToken = 0;
var idleTimer = null, statsTimer = null;
var playClickedAt = 0, firstAudioShown = false;
var totalGenMs = 0, totalAudioSec = 0, heapBytes = 0;
var voicesBinPromise = null;
var pendingSynth = {}; /* id -> {resolve, reject} */
var waiters = {};      /* type -> resolve */

function el(id) { return document.getElementById(id); }
function setStatus(t) { el("statusText").textContent = t; }
function setProgress(pct, text) {
  el("progressBar").style.width = Math.max(0, Math.min(100, pct || 0)) + "%";
  el("progressText").textContent = text || "";
}
function fmtMb(bytes) {
  if (bytes === null || bytes === undefined || isNaN(bytes)) return "—";
  return (bytes / 1048576).toFixed(1).replace(".", ",") + " MB";
}
function fmtMs(ms) {
  if (ms === null || ms === undefined || isNaN(ms)) return "—";
  return Math.round(ms) + " ms (" + (ms / 1000).toFixed(2).replace(".", ",") + " giây)";
}
function capNhatXemTruoc() {
  var sentences = chiaCau(el("inputText").value);
  el("previewTitle").textContent = "Sẽ đọc " + sentences.length + " câu";
  var list = el("previewList");
  list.innerHTML = "";
  sentences.forEach(function (cau) {
    var li = document.createElement("li");
    li.textContent = cau;
    list.appendChild(li);
  });
  return sentences;
}
function dungDanhSachGiong() {
  var wrap = el("voiceGroups");
  VOICE_GROUPS.forEach(function (group) {
    var h = document.createElement("h3");
    h.textContent = group.region + " — " + group.gender;
    wrap.appendChild(h);
    var grid = document.createElement("div");
    grid.className = "voices";
    group.voices.forEach(function (v) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "voice" + (v[1] === selectedVoiceId ? " selected" : "");
      btn.dataset.voiceId = v[1];
      btn.appendChild(document.createTextNode(v[0]));
      var small = document.createElement("small");
      small.textContent = group.region + " · " + group.gender;
      btn.appendChild(small);
      btn.addEventListener("click", function () {
        selectedVoiceId = v[1];
        selectedVoiceLabel = v[0] + " — " + group.region + ", " + group.gender;
        el("selectedVoiceName").textContent = selectedVoiceLabel;
        var all = wrap.querySelectorAll(".voice");
        for (var i = 0; i < all.length; i++)
          all[i].classList.toggle("selected", all[i].dataset.voiceId === selectedVoiceId);
      });
      grid.appendChild(btn);
    });
    wrap.appendChild(grid);
  });
}
function voiceSlice(bin, voiceId) {
  var offset = 0, order = [];
  VOICE_GROUPS.forEach(function (g) { g.voices.forEach(function (v) { order.push(v[1]); }); });
  for (var i = 0; i < order.length; i++) {
    var bytes = VOICE_FRAMES[order[i]] * 64 * 4;
    if (order[i] === voiceId)
      return { buffer: bin.slice(offset, offset + bytes), nv: VOICE_FRAMES[order[i]] };
    offset += bytes;
  }
  throw new Error("không thấy giọng " + voiceId);
}
function loadVoicesBin() {
  if (!voicesBinPromise)
    voicesBinPromise = fetch("voices.bin.b64").then(function (r) {
      if (!r.ok) throw new Error("tải voices.bin lỗi HTTP " + r.status);
      return r.text();
    }).then(function (b64) {
      var bin = atob(b64.trim()), out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out.buffer;
    });
  return voicesBinPromise;
}

/* ---------- Tải gói giọng: Cache Storage, tiến trình, kiểm SHA-256 ---------- */
function sha256Hex(buffer) {
  if (!crypto.subtle) return Promise.resolve(null);
  return crypto.subtle.digest("SHA-256", buffer).then(function (h) {
    return Array.from(new Uint8Array(h)).map(function (b) {
      return b.toString(16).padStart(2, "0");
    }).join("");
  });
}
function getPackPart(url, expectedBytes, expectedSha, label, basePct, spanPct) {
  var t0 = performance.now();
  function done(buffer, fromCache) {
    return sha256Hex(buffer).then(function (sha) {
      if (sha && sha !== expectedSha)
        throw new Error(label + " sai SHA-256 (tải hỏng), hãy bấm Đọc lại");
      return { buffer: buffer, fromCache: fromCache, ms: performance.now() - t0 };
    });
  }
  return caches.open(PACK_CACHE).then(function (cache) {
    return cache.match(url).then(function (hit) {
      if (hit) {
        setStatus("Lấy " + label + " từ bộ nhớ máy (không tải lại)…");
        setProgress(basePct + spanPct, label + ": đã lưu trên máy");
        return hit.arrayBuffer().then(function (buf) {
          if (buf.byteLength === expectedBytes) return done(buf, true);
          return cache.delete(url).then(function () { return download(cache); });
        });
      }
      return download(cache);
    });
    function download(cache) {
      setStatus("Đang tải " + label + "…");
      return fetch(url).then(function (res) {
        if (!res.ok) throw new Error("tải " + label + " lỗi HTTP " + res.status);
        var out = new Uint8Array(expectedBytes), got = 0;
        var reader = res.body.getReader();
        function pump() {
          return reader.read().then(function (r) {
            if (r.done) return null;
            out.set(r.value, got);
            got += r.value.byteLength;
            var pct = basePct + spanPct * Math.min(1, got / expectedBytes);
            setProgress(pct, label + ": " + fmtMb(got) + " / " + fmtMb(expectedBytes) +
              " (" + Math.floor(got / expectedBytes * 100) + "%)");
            return pump();
          });
        }
        return pump().then(function () {
          if (got !== expectedBytes)
            throw new Error(label + " tải thiếu: " + got + "/" + expectedBytes + " byte");
          return cache.put(url, new Response(new Blob([out]))).catch(function () {})
            .then(function () { return done(out.buffer, false); });
        });
      });
    }
  });
}
function refreshPackStatus() {
  if (!window.caches) { el("mOffline").textContent = "trình duyệt không có Cache Storage"; return; }
  caches.open(PACK_CACHE).then(function (cache) {
    return Promise.all([cache.match(MODEL_URL), cache.match(DICT_URL)]);
  }).then(function (hits) {
    var have = !!(hits[0] && hits[1]);
    el("mPack").textContent = have ? "Đã tải đủ 113,4 MB (lưu trên máy)" : "Chưa tải đủ (113,4 MB)";
    el("downloadNote").classList.toggle("hidden", have);
    var sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    el("mOffline").textContent =
      "trang/WASM: " + (sw ? "đã lưu" : "chưa (mở lại lần 2)") +
      " · gói giọng: " + (have ? "đã lưu, đọc offline được" : "chưa tải");
  }).catch(function () {});
}

/* ---------- Worker ---------- */
function waitFor(type) {
  return new Promise(function (resolve) { waiters[type] = resolve; });
}
function createWorker() {
  var variant = (window.crossOriginIsolated && typeof SharedArrayBuffer !== "undefined")
    ? "mt" : "st";
  el("mVariant").textContent = variant === "mt"
    ? "đa luồng (2 luồng)" : "một luồng (trang chưa cross-origin isolated)";
  worker = new Worker("worker.js?v=" + variant + "&r=3");
  workerReady = false;
  worker.onmessage = function (ev) {
    var msg = ev.data || {};
    if (msg.heapBytes) { heapBytes = msg.heapBytes; showRam(); }
    if (msg.type === "pcm") schedulePcm(msg.id, msg.samples);
    else if (msg.type === "synth-done" || msg.type === "synth-error") {
      var p = pendingSynth[msg.id];
      if (p) {
        delete pendingSynth[msg.id];
        if (msg.type === "synth-done") p.resolve(msg);
        else p.reject(new Error(msg.message || "lỗi tạo tiếng"));
      }
    } else if (msg.type === "fatal") {
      var err = new Error(msg.message || "worker lỗi");
      Object.keys(waiters).forEach(function (k) { waiters[k]({ fatal: err }); delete waiters[k]; });
      Object.keys(pendingSynth).forEach(function (k) { pendingSynth[k].reject(err); delete pendingSynth[k]; });
      if (isPlaying) setStatus("Lỗi: " + err.message);
    } else if (waiters[msg.type]) {
      var w = waiters[msg.type]; delete waiters[msg.type]; w(msg);
    }
  };
  worker.onerror = function (e) {
    setStatus("Lỗi worker: " + (e.message || "không rõ") +
      " (nếu là lỗi SharedArrayBuffer/COOP-COEP, hãy báo lại nguyên văn dòng này)");
  };
  return variant;
}
function terminateWorker() {
  if (worker) { worker.terminate(); worker = null; }
  workerReady = false;
  heapBytes = 0;
  el("mEngine").textContent = "Chưa nạp / đã nhả";
  showRam();
}
function ensureEngine() {
  if (worker && workerReady) return Promise.resolve();
  if (worker) terminateWorker();
  createWorker();
  var dl = [];
  return waitFor("glue-ready").then(function (m) {
    if (m.fatal) throw m.fatal;
    return getPackPart(MODEL_URL, MODEL_BYTES, MODEL_SHA256, "model", 0, 56);
  }).then(function (model) {
    dl.push("model " + (model.fromCache ? "từ máy" : "tải " + fmtMb(MODEL_BYTES)) +
      " " + fmtMs(model.ms));
    var stored = waitFor("model-stored");
    worker.postMessage({ type: "model", buffer: model.buffer }, [model.buffer]);
    return stored;
  }).then(function (m) {
    if (m.fatal) throw m.fatal;
    return getPackPart(DICT_URL, DICT_BYTES, DICT_SHA256, "từ điển", 56, 40);
  }).then(function (dict) {
    dl.push("từ điển " + (dict.fromCache ? "từ máy" : "tải " + fmtMb(DICT_BYTES)) +
      " " + fmtMs(dict.ms));
    el("mDownload").textContent = dl.join(" · ");
    setStatus("Đã có đủ gói giọng. Đang nạp vào RAM…");
    setProgress(97, "");
    var ready = waitFor("ready");
    worker.postMessage({ type: "dict", buffer: dict.buffer }, [dict.buffer]);
    return ready;
  }).then(function (m) {
    if (m.fatal) throw m.fatal;
    sampleRate = m.sampleRate;
    workerReady = true;
    el("mEngine").textContent = "Đang giữ trong RAM (nạp " + fmtMs(m.openMs) + ")";
    el("mVariant").textContent = (m.variant === "mt" ? "đa luồng" : "một luồng") +
      " · " + m.threads + " luồng · " + sampleRate + " Hz";
    setProgress(100, "");
    refreshPackStatus();
  });
}

/* ---------- Phát tiếng ---------- */
function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") return audioCtx.resume();
  return Promise.resolve();
}
function schedulePcm(sentenceId, samples) {
  if (!audioCtx || !samples.length) return;
  var buf = audioCtx.createBuffer(1, samples.length, sampleRate);
  buf.copyToChannel(samples, 0);
  var src = audioCtx.createBufferSource();
  src.buffer = buf;
  src.connect(audioCtx.destination);
  var start = Math.max(audioCtx.currentTime + 0.03, nextStartTime);
  src.start(start);
  if (sentenceStart[sentenceId] === undefined) sentenceStart[sentenceId] = start;
  sentenceEnd[sentenceId] = start + buf.duration;
  nextStartTime = start + buf.duration;
  sources.push(src);
  src.onended = function () {
    var i = sources.indexOf(src);
    if (i >= 0) sources.splice(i, 1);
  };
  if (!firstAudioShown) {
    firstAudioShown = true;
    el("mFirstAudio").textContent = fmtMs(performance.now() - playClickedAt) +
      " (từ lúc bấm Đọc, gồm tải/nạp nếu lần đầu)";
  }
}
function stopAudio() {
  sources.slice().forEach(function (s) { try { s.stop(); } catch (e) {} });
  sources = [];
  nextStartTime = 0;
}
function showRam() {
  el("mRam").textContent = heapBytes ? fmtMb(heapBytes) + " (heap WASM, chưa gồm JS)" : "—";
  if (performance.memory)
    el("mJsRam").textContent = fmtMb(performance.memory.usedJSHeapSize) +
      " (chỉ heap JS của trang, không gồm WASM/worker)";
  else
    el("mJsRam").textContent = "trình duyệt không cho đo";
}
function synthSentence(id, text, voice) {
  return new Promise(function (resolve, reject) {
    pendingSynth[id] = { resolve: resolve, reject: reject };
    var buf = voice.buffer.slice(0);
    worker.postMessage(
      { type: "synth", id: id, text: text, voice: buf, nv: voice.nv, seed: 1000 + id },
      [buf]);
  });
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function setPlayingUI(playing) {
  isPlaying = playing;
  el("playBtn").disabled = playing;
  el("stopBtn").disabled = !playing;
}
function armIdleRelease() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(function () {
    if (!isPlaying && worker) {
      terminateWorker();
      setStatus("Đã nhả RAM sau 90 giây không dùng. Bấm Đọc để nạp lại (không tải lại gói).");
    }
  }, 90000);
}

function docVanBan() {
  if (isPlaying) return;
  var sentences = capNhatXemTruoc();
  if (!sentences.length) { setStatus("Chưa có chữ để đọc."); return; }
  clearTimeout(idleTimer);
  var token = ++playToken;
  playClickedAt = performance.now();
  firstAudioShown = false;
  totalGenMs = 0; totalAudioSec = 0;
  sentenceStart = []; sentenceEnd = []; nextStartTime = 0;
  el("mFirstAudio").textContent = "—";
  el("mTotalGen").textContent = "—";
  el("mTotalAudio").textContent = "—";
  setProgress(0, "");
  setPlayingUI(true);
  setStatus("Đang chuẩn bị giọng " + selectedVoiceLabel + "…");
  statsTimer = setInterval(showRam, 2000);

  Promise.all([ensureAudio(), loadVoicesBin()])
    .then(function (r) { return ensureEngine().then(function () { return r[1]; }); })
    .then(function (bin) {
      var voice = voiceSlice(bin, selectedVoiceId);
      var chain = Promise.resolve();
      sentences.forEach(function (text, i) {
        chain = chain.then(function () {
          if (token !== playToken) throw { stopped: true };
          /* Tối đa một câu chờ: chỉ tạo câu i khi câu i-1 đã bắt đầu phát. */
          function gate() {
            if (token !== playToken) throw { stopped: true };
            if (i === 0 || sentenceStart[i - 1] === undefined ||
                audioCtx.currentTime >= sentenceStart[i - 1]) return null;
            return sleep(120).then(gate);
          }
          return gate();
        }).then(function () {
          if (token !== playToken) throw { stopped: true };
          setStatus("Đang tạo tiếng câu " + (i + 1) + "/" + sentences.length + "…");
          setProgress((i / sentences.length) * 100, "Câu " + (i + 1) + "/" + sentences.length);
          return synthSentence(i, text, voice);
        }).then(function (st) {
          totalGenMs += st.wallMs;
          totalAudioSec += st.audioSec;
          el("mTotalGen").textContent = fmtMs(totalGenMs) +
            " · RTF câu cuối " + st.rtf.toFixed(2).replace(".", ",");
          el("mTotalAudio").textContent =
            totalAudioSec.toFixed(1).replace(".", ",") + " giây";
          setStatus("Đang đọc câu " + (i + 1) + "/" + sentences.length +
            (st.dropped ? " (bỏ " + st.dropped + " âm lạ)" : "") + "…");
        });
      });
      return chain.then(function () {
        /* Chờ phát hết câu cuối */
        function waitEnd() {
          if (token !== playToken) throw { stopped: true };
          var end = sentenceEnd[sentences.length - 1] || 0;
          if (audioCtx.currentTime >= end - 0.05) return null;
          return sleep(150).then(waitEnd);
        }
        return waitEnd();
      });
    })
    .then(function () {
      setStatus("Đọc xong.");
      setProgress(100, "");
    })
    .catch(function (err) {
      if (err && err.stopped) setStatus("Đã dừng. Bộ đọc đã tắt để nhả RAM.");
      else {
        setStatus("Lỗi: " + (err && err.message ? err.message : err));
        terminateWorker();
      }
    })
    .then(function () {
      clearInterval(statsTimer);
      setPlayingUI(false);
      showRam();
      refreshPackStatus();
      if (worker && workerReady) armIdleRelease();
    });
}
function dungDoc() {
  if (!isPlaying) return;
  playToken++;
  stopAudio();
  terminateWorker(); /* dừng cứng: nhả RAM ngay, lần sau nạp lại từ gói đã lưu */
  setStatus("Đang dừng…");
}
function nhaRam() {
  playToken++;
  stopAudio();
  terminateWorker();
  setPlayingUI(false);
  setStatus("Đã nhả RAM. Lần đọc sau bộ đọc sẽ nạp lại từ gói đã lưu trên máy.");
}

/* ---------- Khởi tạo ---------- */
dungDanhSachGiong();
el("inputText").value = SAMPLES.cauNgan;
capNhatXemTruoc();
el("inputText").addEventListener("input", capNhatXemTruoc);
var sampleBtns = document.querySelectorAll("[data-sample]");
for (var i = 0; i < sampleBtns.length; i++) {
  sampleBtns[i].addEventListener("click", function () {
    el("inputText").value = SAMPLES[this.dataset.sample] || "";
    capNhatXemTruoc();
  });
}
el("playBtn").addEventListener("click", docVanBan);
el("stopBtn").addEventListener("click", dungDoc);
el("releaseBtn").addEventListener("click", nhaRam);
el("mVariant").textContent = (window.crossOriginIsolated &&
  typeof SharedArrayBuffer !== "undefined")
  ? "đa luồng (2 luồng) khi bấm Đọc" : "một luồng (trang chưa cross-origin isolated)";
el("mEngine").textContent = "Chưa nạp / đã nhả";
showRam();
refreshPackStatus();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").then(function () {
    refreshPackStatus();
  }).catch(function (err) {
    el("mOffline").textContent = "service worker lỗi: " + err.message;
  });
}
