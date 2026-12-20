/* voice-worker.js - Sherpa-onnx + Piper VAIS-1000 chay trong Web Worker.
   Nhan wasm/model/lexicon/tokens tu trang chinh (da tai + luu cache o do),
   tao tieng tung doan cau, tra mau am thanh ve trang chinh phat. */
'use strict';
var dkTts = null;
var dkInitPromise = null;

function dkInit(msg) {
  if (dkInitPromise) return dkInitPromise;
  dkInitPromise = new Promise(function (resolve, reject) {
    var timer = setTimeout(function () { reject(new Error('voice-init-timeout')); }, 90000);
    self.Module = {
      wasmBinary: msg.wasm,
      print: function () {},
      printErr: function () {},
      onRuntimeInitialized: function () {
        try {
          var M = self.Module;
          try { M.FS.mkdir('/voice'); } catch (e) {}
          M.FS.writeFile('/voice/model.onnx', new Uint8Array(msg.model));
          M.FS.writeFile('/voice/tokens.txt', new Uint8Array(msg.tokens));
          M.FS.writeFile('/voice/lexicon.txt', new Uint8Array(msg.lexicon));
          dkTts = self.SherpaOnnx.TTS.createOfflineTts(
            { type: 'vits', files: { model: '/voice/model.onnx', tokens: '/voice/tokens.txt', lexicon: '/voice/lexicon.txt' } },
            { numThreads: 1, debug: false });
          clearTimeout(timer);
          resolve(dkTts.sampleRate || 22050);
        } catch (e) { clearTimeout(timer); reject(e); }
      }
    };
    try {
      /* Thu tu bat buoc: combined (wasm glue) -> core -> tts */
      (0, eval)(msg.glueCombined);
      (0, eval)(msg.glueCore);
      (0, eval)(msg.glueTts);
    } catch (e) { clearTimeout(timer); reject(e); }
  });
  return dkInitPromise;
}

self.onmessage = function (ev) {
  var msg = ev.data || {};
  if (msg.type === 'init') {
    dkInit(msg).then(function (sampleRate) {
      self.postMessage({ type: 'ready', sampleRate: sampleRate });
    }).catch(function (e) {
      dkInitPromise = null;
      self.postMessage({ type: 'init-error', error: String(e && e.message || e) });
    });
    return;
  }
  if (msg.type === 'speak') {
    if (!dkTts) { self.postMessage({ type: 'speak-error', id: msg.id, error: 'not-ready' }); return; }
    try {
      var out = dkTts.generate({ text: msg.text, sid: 0, speed: msg.speed || 1 });
      var samples = out.samples;
      self.postMessage(
        { type: 'audio', id: msg.id, samples: samples, sampleRate: out.sampleRate },
        [samples.buffer]);
    } catch (e) {
      self.postMessage({ type: 'speak-error', id: msg.id, error: String(e && e.message || e) });
    }
  }
};
