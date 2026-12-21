# Duong Viet sign model server: one ONNX package for Cloady and Render.
# POST /predict multipart file -> {ok, detections:[{sign,conf,x,y,w,h}]}
# coordinates normalized 0-1, center based. GET /health.
# Optional env: PORT, MODEL_PATH, SHARED_KEY (bearer), ORT_THREADS.
import os, json, io, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import numpy as np
from PIL import Image
import onnxruntime as ort

CLASSES = ["B.8a", "Camera", "DenDo", "DenXanh", "HF10-chuong-ngai-vat", "HF31-cam-xe-may-re", "HF44-cam-xe-buyt", "HF71-cam-oto-quay-dau-re-trai", "I.407a", "I.409", "I.420", "I.421", "I.423a", "I.434a", "I.437", "I.438", "I.442", "I.443", "P.102", "P.103a", "P.103b", "P.103c", "P.104", "P.106a", "P.107", "P.111", "P.117", "P.122", "P.123a", "P.123b", "P.124a", "P.124b", "P.124b1", "P.124c", "P.124d", "P.125", "P.127*10", "P.127*100", "P.127*110", "P.127*120", "P.127*20", "P.127*30", "P.127*40", "P.127*50", "P.127*60", "P.127*70", "P.127*80", "P.127*90", "P.128", "P.129", "P.130", "P.131a", "P.131b", "P.131c", "P.133", "P.134", "P.134*50", "P.135", "P.136", "P.137", "P.139", "R.301a", "R.301b", "R.301c", "R.301d", "R.301e", "R.302a", "R.303", "R.306*60", "R.415a", "S.505a*Xe m\u00e1y", "S.505a*Xe t\u1ea3i", "S.505a*Xe t\u1ea3i v\u00e0 c\u00f4ng", "W.201", "W.201a", "W.201b", "W.202", "W.202b", "W.203", "W.203a", "W.203b", "W.203c", "W.205", "W.205a", "W.205b", "W.205c", "W.207", "W.208", "W.209", "W.210", "W.212", "W.220", "W.221a", "W.221b", "W.222a", "W.224", "W.225", "W.227", "W.228a", "W.233", "W.235", "W.239b", "W.244", "W.245a", "W.246a", "W.246c", "I.408"]
SIZE = 640
MODEL = os.environ.get("MODEL_PATH", "model.onnx")
SHARED = os.environ.get("SHARED_KEY", "")
opts = ort.SessionOptions()
opts.intra_op_num_threads = int(os.environ.get("ORT_THREADS", "1"))
opts.inter_op_num_threads = 1
sess = ort.InferenceSession(MODEL, sess_options=opts, providers=["CPUExecutionProvider"])
INAME = sess.get_inputs()[0].name

def letterbox(img):
    w, h = img.size
    scale = min(SIZE / w, SIZE / h)
    nw, nh = round(w * scale), round(h * scale)
    canvas = Image.new("RGB", (SIZE, SIZE), (114, 114, 114))
    canvas.paste(img.resize((nw, nh), Image.BILINEAR), ((SIZE - nw) // 2, (SIZE - nh) // 2))
    arr = np.asarray(canvas, dtype=np.float32) / 255.0
    return arr.transpose(2, 0, 1)[None], scale, (SIZE - nw) / 2, (SIZE - nh) / 2, w, h

def predict(data, conf):
    img = Image.open(io.BytesIO(data)).convert("RGB")
    x, scale, pad_x, pad_y, w, h = letterbox(img)
    out = sess.run(None, {INAME: x})[0][0]  # [4+107, anchors]
    boxes = out[:4].T
    scores = out[4:].T
    cls = scores.argmax(axis=1)
    best = scores.max(axis=1)
    keep = best >= conf
    dets = []
    for i in np.where(keep)[0]:
        cx, cy, bw, bh = boxes[i]
        dets.append({"sign": CLASSES[int(cls[i])], "conf": round(float(best[i]), 3),
                     "x": float((cx - pad_x) / scale / w), "y": float((cy - pad_y) / scale / h),
                     "w": float(bw / scale / w), "h": float(bh / scale / h)})
    dets.sort(key=lambda d: -d["conf"])
    kept = []
    for d in dets:
        dup = False
        for k in kept:
            if k["sign"] != d["sign"]:
                continue
            x1 = max(k["x"] - k["w"] / 2, d["x"] - d["w"] / 2); y1 = max(k["y"] - k["h"] / 2, d["y"] - d["h"] / 2)
            x2 = min(k["x"] + k["w"] / 2, d["x"] + d["w"] / 2); y2 = min(k["y"] + k["h"] / 2, d["y"] + d["h"] / 2)
            inter = max(0, x2 - x1) * max(0, y2 - y1)
            if inter / (k["w"] * k["h"] + d["w"] * d["h"] - inter + 1e-9) > 0.45:
                dup = True; break
        if not dup:
            kept.append(d)
    return kept[:20]

class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass
    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.path == "/health":
            self._json(200, {"ok": True, "classes": len(CLASSES)})
        else:
            self._json(404, {"ok": False})
    def do_POST(self):
        if self.path != "/predict":
            return self._json(404, {"ok": False})
        if SHARED and self.headers.get("Authorization") != "Bearer " + SHARED:
            return self._json(401, {"ok": False, "error": "unauthorized"})
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > 8 * 1024 * 1024:
            return self._json(413, {"ok": False, "error": "size"})
        raw = self.rfile.read(n)
        ct = self.headers.get("Content-Type") or ""
        conf = 0.25
        data = raw
        if "multipart/form-data" in ct:
            boundary = ct.split("boundary=")[-1].strip().encode()
            data = None
            for part in raw.split(b"--" + boundary):
                if b'name="file"' in part:
                    data = part.split(b"\r\n\r\n", 1)[1].rstrip(b"\r\n")
                elif b'name="conf"' in part:
                    try:
                        conf = float(part.split(b"\r\n\r\n", 1)[1].strip())
                    except Exception:
                        pass
            if data is None:
                return self._json(400, {"ok": False, "error": "no_file"})
        t0 = time.time()
        try:
            dets = predict(data, conf)
        except Exception as e:
            return self._json(500, {"ok": False, "error": str(e)[:120]})
        self._json(200, {"ok": True, "detections": dets, "ms": int((time.time() - t0) * 1000)})

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "7860"))
    print("sign server on", port, flush=True)
    ThreadingHTTPServer(("0.0.0.0", port), H).serve_forever()
