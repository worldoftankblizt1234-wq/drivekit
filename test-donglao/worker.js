"use strict";
/* DongLao-TTS WASM worker. The page only creates this worker after Play is
 * pressed (Play-to-load); stopping or releasing terminates the worker, which
 * returns all WASM RAM to the browser. */
var variant = new URLSearchParams(self.location.search).get("v") === "st" ? "st" : "mt";
var threads = variant === "mt" ? 2 : 1;
var Module = null;
var sampleRate = 0;
var currentSynthId = -1;

function heapBytes() {
  try { return Module && Module.HEAPU8 ? Module.HEAPU8.byteLength : 0; }
  catch (e) { return 0; }
}
function post(msg, transfer) { self.postMessage(msg, transfer || []); }

globalThis.__dwPcm = function (ptr, n) {
  if (!Module || n <= 0) return;
  // HEAPF32 view is replaced when memory grows: read it fresh every chunk.
  var samples = Module.HEAPF32.slice(ptr / 4, ptr / 4 + n);
  post({ type: "pcm", id: currentSynthId, samples: samples }, [samples.buffer]);
};

function loadGlue() {
  importScripts("donglao-" + variant + ".js");
  return Promise.all([0,1,2,3,4,5,6].map(function (i) {
    return fetch("donglao-" + variant + ".wasm.b64." + i + "?r=3", { cache: "reload" }).then(function (r) {
      if (!r.ok) throw new Error("tải WASM mảnh " + i + " lỗi HTTP " + r.status);
      return r.text();
    }).then(function (t) {
      t = t.trim();
      if (!/^[A-Za-z0-9+/=]+$/.test(t)) throw new Error("mảnh WASM " + i + " không phải base64, đầu file: " + t.slice(0, 40));
      return t;
    });
  })).then(function (parts) { var b64 = parts.join("");
    var bin = atob(b64.trim()), wasm = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) wasm[i] = bin.charCodeAt(i);
    var wasmUrl = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));
    return DongLaoModule({
    locateFile: function (path) { return path.endsWith(".wasm") ? wasmUrl : path; },
    print: function (t) { console.log("[donglao]", t); },
    printErr: function (t) { console.warn("[donglao]", t); }
    });
  });
}

var gluePromise = loadGlue().then(function (m) {
  Module = m;
  post({ type: "glue-ready", variant: variant, threads: threads, heapBytes: heapBytes() });
}).catch(function (err) {
  post({ type: "fatal", stage: "glue", message: String(err && err.message || err) });
});

function writeFile(path, buffer) {
  Module.FS.writeFile(path, new Uint8Array(buffer));
}

self.onmessage = function (ev) {
  var msg = ev.data || {};
  gluePromise.then(function () {
    if (!Module) return;
    try {
      if (msg.type === "model") {
        writeFile("/model.gguf", msg.buffer);
        post({ type: "model-stored", heapBytes: heapBytes() });
      } else if (msg.type === "dict") {
        writeFile("/dict.bin", msg.buffer);
        var t0 = performance.now();
        var sr = Module.ccall("dw_open", "number",
          ["string", "string", "number"], ["/model.gguf", "/dict.bin", threads]);
        // mmap copied both files into the heap; drop the MEMFS copies so the
        // 113 MB pack is not held twice.
        try { Module.FS.unlink("/model.gguf"); } catch (e) {}
        try { Module.FS.unlink("/dict.bin"); } catch (e) {}
        if (sr <= 0) {
          post({ type: "fatal", stage: "open",
                 message: Module.ccall("dw_error", "string", [], []) || "dw_open failed" });
          return;
        }
        sampleRate = sr;
        post({ type: "ready", sampleRate: sr, variant: variant, threads: threads,
               openMs: performance.now() - t0, heapBytes: heapBytes() });
      } else if (msg.type === "synth") {
        currentSynthId = msg.id;
        var voice = new Float32Array(msg.voice);
        var ptr = Module._malloc(voice.byteLength);
        Module.HEAPF32.set(voice, ptr / 4);
        var t1 = performance.now();
        var rc = Module.ccall("dw_synth", "number",
          ["string", "number", "number", "number"], [msg.text, ptr, msg.nv, msg.seed | 0]);
        var wallMs = performance.now() - t1;
        Module._free(ptr);
        currentSynthId = -1;
        if (rc !== 0) {
          post({ type: "synth-error", id: msg.id,
                 message: Module.ccall("dw_error", "string", [], []) || "dw_synth failed" });
          return;
        }
        post({
          type: "synth-done", id: msg.id, wallMs: wallMs,
          frames: Module.ccall("dw_stat", "number", ["number"], [0]),
          totalMs: Module.ccall("dw_stat", "number", ["number"], [1]),
          firstAudioMs: Module.ccall("dw_stat", "number", ["number"], [2]),
          audioSec: Module.ccall("dw_stat", "number", ["number"], [3]),
          rtf: Module.ccall("dw_stat", "number", ["number"], [4]),
          genMs: Module.ccall("dw_stat", "number", ["number"], [5]),
          dropped: Module.ccall("dw_dropped", "number", [], []),
          nIds: Module.ccall("dw_n_ids", "number", [], []),
          phonemes: Module.ccall("dw_phonemes", "string", [], []),
          heapBytes: heapBytes()
        });
      } else if (msg.type === "close") {
        Module.ccall("dw_close", null, [], []);
        post({ type: "closed", heapBytes: heapBytes() });
      }
    } catch (err) {
      post({ type: "fatal", stage: msg.type, message: String(err && err.message || err) });
    }
  });
};
